import * as B from '../balance';
import { ACHIEVEMENTS, EVENTS } from '../data/content';
import { ORDERS_BY_ID } from '../data/orders';
import type { Achievement, GameEvent, SaveData } from '../types';
import { addXp, clamp, computeMods, housingUpkeep, isResting, maxEnergy, maxFocus, maxMood, moodDecay, offlineIncome, orderMoodGain, passiveIncome, productsFocusDrain, regen } from './formulas';
import { mulberry32, randInt, weighted } from './rng';

export interface OrderResult {
  id: string; name: string; success: boolean; tokens: number; rep: number; gpu: number; xp: number;
}
export interface TickResult {
  tokensEarned: number;
  orderResult: OrderResult | null;
  event: GameEvent | null;
  achievements: Achievement[];
}

export function tick(s: SaveData, dt: number, now: number, lastTapAt: number): TickResult {
  s.counters.playSeconds += dt;
  s.lastSeenAt = now;
  const r = regen(s, isResting(s, lastTapAt, now));
  s.stats.energy = clamp(s.stats.energy + r.energy * dt, 0, maxEnergy(s));
  s.stats.focus = clamp(s.stats.focus + (r.focus - productsFocusDrain(s)) * dt, 0, maxFocus(s));
  s.stats.mood = clamp(s.stats.mood + (r.mood - moodDecay(s)) * dt, 0, maxMood(s));

  let earned = 0;
  const inc = passiveIncome(s, now) * dt;
  if (inc > 0) { s.tokens += inc; s.totalTokens += inc; earned = inc; }
  const up = housingUpkeep(s) * dt;
  if (up > 0) s.tokens = Math.max(0, s.tokens - up);

  const orderResult = settleOrder(s, now);
  const event = rollEvent(s, now);
  trackBurnout(s);
  if (s.tokens > s.counters.peakTokens) s.counters.peakTokens = s.tokens;
  const achievements = checkAchievements(s, now);
  if (s.boostUntil > 0 && s.boostUntil <= now) { s.boostUntil = 0; s.boostMult = 1; }
  return { tokensEarned: earned, orderResult, event, achievements };
}

function settleOrder(s: SaveData, now: number): OrderResult | null {
  const a = s.activeOrder;
  if (!a || now < a.endsAt) return null;
  const o = ORDERS_BY_ID[a.id];
  s.activeOrder = null;
  if (!o) return null;
  if (a.willSucceed) {
    const rep = o.rep * computeMods(s).repMult;
    s.stats.mood = clamp(s.stats.mood + orderMoodGain(s, o.durSec), 0, maxMood(s));
    s.tokens += a.reward; s.totalTokens += a.reward;
    s.stats.reputation += rep;
    s.gpu += o.gpu ?? 0;
    s.counters.ordersDone += 1;
    addXp(s, o.xp);
    return { id: o.id, name: o.name, success: true, tokens: a.reward, rep, gpu: o.gpu ?? 0, xp: o.xp };
  }
  const t = a.reward * B.ORDER_FAIL_TOKENS;
  s.tokens += t; s.totalTokens += t;
  s.stats.energy = clamp(s.stats.energy + a.energySpent * B.ORDER_FAIL_REFUND_ENERGY, 0, maxEnergy(s));
  s.stats.mood = clamp(s.stats.mood - B.ORDER_FAIL_MOOD, 0, maxMood(s));
  s.counters.ordersFailed += 1;
  const xp = Math.round(o.xp * B.ORDER_FAIL_XP);
  addXp(s, xp);
  return { id: o.id, name: o.name, success: false, tokens: t, rep: 0, gpu: 0, xp };
}

function rollEvent(s: SaveData, now: number): GameEvent | null {
  if (s.pendingEvent || now < s.nextEventAt) return null;
  const pool = EVENTS.filter((e) => e.minLevel <= s.level);
  if (!pool.length) return null;
  const rng = mulberry32((now ^ (s.counters.playSeconds * 1000)) >>> 0);
  // Не повторяем последнее событие подряд
  const last = s.eventLog[0]?.id;
  const ev = weighted(rng, pool, (e) => (e.id === last && pool.length > 1 ? 0 : e.weight));
  s.pendingEvent = { id: ev.id, seed: (rng() * 4294967295) >>> 0, createdAt: now };
  s.nextEventAt = now + randInt(rng, B.EVENT_MIN_MS, B.EVENT_MAX_MS);
  return ev;
}

function trackBurnout(s: SaveData) {
  const low = s.stats.energy < B.BURNOUT_THRESHOLD && s.stats.focus < B.BURNOUT_THRESHOLD && s.stats.mood < B.BURNOUT_THRESHOLD;
  if (low && !s.seen['burnout-active']) { s.seen['burnout-active'] = true; s.counters.burnouts += 1; }
  else if (!low) s.seen['burnout-active'] = false;
}

export function checkAchievements(s: SaveData, now: number): Achievement[] {
  const got: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id] !== undefined) continue;
    let ok = false;
    try { ok = a.check(s); } catch { ok = false; }
    if (!ok) continue;
    s.achievements[a.id] = now;
    if (a.reward.tokens) { s.tokens += a.reward.tokens; s.totalTokens += a.reward.tokens; }
    if (a.reward.gpu) s.gpu += a.reward.gpu;
    if (a.reward.rep) s.stats.reputation += a.reward.rep;
    if (a.reward.mood) s.stats.mood = clamp(s.stats.mood + a.reward.mood, 0, maxMood(s));
    got.push(a);
  }
  return got;
}

export function applyOffline(s: SaveData, now = Date.now()) {
  const sec = Math.max(0, Math.floor((now - s.lastSeenAt) / 1000));
  s.lastSeenAt = now;
  if (sec < 1) return { seconds: 0, tokens: 0 };
  const t = offlineIncome(s, sec);
  if (t > 0) { s.tokens += t; s.totalTokens += t; }
  // Пока тебя не было, статы восстанавливались (медленно, как в «отдыхе»)
  const r = regen(s, true);
  const restSec = Math.min(sec, 3600 * 3);
  s.stats.energy = clamp(s.stats.energy + r.energy * restSec * 0.5, 0, maxEnergy(s));
  s.stats.focus = clamp(s.stats.focus + r.focus * restSec * 0.5, 0, maxFocus(s));
  s.stats.mood = clamp(s.stats.mood + r.mood * restSec * 0.5, 0, maxMood(s));
  if (s.tokens > s.counters.peakTokens) s.counters.peakTokens = s.tokens;
  return { seconds: sec, tokens: t };
}
