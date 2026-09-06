import * as B from '../balance';
import { ITEMS_BY_ID } from '../data/items';
import type { ActiveOrder, Counters, PendingEvent, SaveData } from '../types';
import { clamp } from './formulas';

export const SAVE_KEY = 'vibecoder.save.v2';
export const LEGACY_SAVE_KEY = 'vibecoder.save.v1';
export const SAVE_VERSION = 2;

export const emptyCounters = (): Counters => ({
  taps: 0, crits: 0, commits: 0, ordersDone: 0, ordersFailed: 0, events: 0, spent: 0, peakTokens: 0, playSeconds: 0, burnouts: 0, maxCombo: 0,
});

export function newSave(now = Date.now()): SaveData {
  return {
    v: SAVE_VERSION, createdAt: now, lastSeenAt: now,
    tokens: 0, gpu: 0, loc: 0, totalLoc: 0, totalTokens: 0, level: 1, xp: 0,
    stats: { energy: 100, focus: 60, mood: 60, reputation: 0 },
    owned: {}, activeHousing: null, products: {}, activeOrder: null, orderCooldownUntil: 0,
    achievements: {}, pendingEvent: null, nextEventAt: now + B.FIRST_EVENT_DELAY_MS, eventLog: [],
    boostUntil: 0, boostMult: 1, counters: emptyCounters(), seen: {}, adCooldowns: {}, iapOwned: {}, iapTx: {},
    daily: { lastClaimDay: '', streak: 0 },
    prestige: { pivots: 0, points: 0 },
  };
}

export function cloneSave(s: SaveData): SaveData {
  return {
    ...s,
    stats: { ...s.stats }, owned: { ...s.owned }, products: { ...s.products }, achievements: { ...s.achievements },
    counters: { ...s.counters }, seen: { ...s.seen }, adCooldowns: { ...s.adCooldowns }, iapOwned: { ...s.iapOwned },
    iapTx: { ...s.iapTx }, eventLog: s.eventLog.slice(), activeOrder: s.activeOrder ? { ...s.activeOrder } : null,
    pendingEvent: s.pendingEvent ? { ...s.pendingEvent } : null, daily: { ...s.daily }, prestige: { ...s.prestige },
  };
}

const num = (v: unknown, def: number, lo = 0, hi = Number.MAX_SAFE_INTEGER) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : def;

function numMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
  return out;
}
function boolMap(v: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, b] of Object.entries(v as Record<string, unknown>)) if (typeof b === 'boolean') out[k] = b;
  return out;
}
function txMap(v: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, arr] of Object.entries(v as Record<string, unknown>)) if (Array.isArray(arr)) { const a = arr.filter((x) => typeof x === 'string').slice(0, 20); if (a.length) out[k] = a; }
  return out;
}
function order(v: unknown): ActiveOrder | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string') return null;
  const now = Date.now();
  return {
    id: o.id, startedAt: typeof o.startedAt === 'number' ? o.startedAt : now, endsAt: typeof o.endsAt === 'number' ? o.endsAt : now,
    energySpent: typeof o.energySpent === 'number' ? o.energySpent : 0, willSucceed: !!o.willSucceed,
    reward: typeof o.reward === 'number' ? o.reward : 0, seed: typeof o.seed === 'number' ? o.seed : now, accelerated: !!o.accelerated,
  };
}
function pending(v: unknown): PendingEvent | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string') return null;
  return { id: o.id, seed: typeof o.seed === 'number' ? o.seed : Date.now(), createdAt: typeof o.createdAt === 'number' ? o.createdAt : Date.now() };
}
function housing(v: unknown, owned: Record<string, number>): string | null {
  if (typeof v === 'string' && ITEMS_BY_ID[v]?.category === 'housing' && (owned[v] ?? 0) > 0) return v;
  let best: string | null = null, cost = -1;
  for (const [id, n] of Object.entries(owned)) { const it = ITEMS_BY_ID[id]; if (it && it.category === 'housing' && n > 0 && it.cost > cost) { best = id; cost = it.cost; } }
  return best;
}

export function sanitize(raw: unknown): SaveData {
  const d = newSave();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, any>;
  const st = r.stats ?? {}, c = r.counters ?? {}, owned = numMap(r.owned);
  const s: SaveData = {
    v: SAVE_VERSION,
    createdAt: num(r.createdAt, d.createdAt), lastSeenAt: num(r.lastSeenAt, d.lastSeenAt),
    tokens: num(r.tokens, 0), gpu: num(r.gpu, 0), loc: num(r.loc, 0), totalLoc: num(r.totalLoc, 0), totalTokens: num(r.totalTokens, 0),
    level: num(r.level, 1, 1, B.MAX_LEVEL), xp: num(r.xp, 0),
    stats: { energy: num(st.energy, 100), focus: num(st.focus, 60), mood: num(st.mood, 60), reputation: num(st.reputation, 0) },
    owned, activeHousing: housing(r.activeHousing, owned), products: numMap(r.products), activeOrder: order(r.activeOrder),
    orderCooldownUntil: num(r.orderCooldownUntil, 0), achievements: numMap(r.achievements), pendingEvent: pending(r.pendingEvent),
    nextEventAt: num(r.nextEventAt, Date.now() + B.FIRST_EVENT_DELAY_MS),
    eventLog: Array.isArray(r.eventLog) ? r.eventLog.slice(0, B.EVENT_LOG_MAX) : [],
    boostUntil: num(r.boostUntil, 0), boostMult: num(r.boostMult, 1, 1, 10),
    counters: {
      taps: num(c.taps, 0), crits: num(c.crits, 0), commits: num(c.commits, 0), ordersDone: num(c.ordersDone, 0), ordersFailed: num(c.ordersFailed, 0),
      events: num(c.events, 0), spent: num(c.spent, 0), peakTokens: num(c.peakTokens, 0), playSeconds: num(c.playSeconds, 0), burnouts: num(c.burnouts, 0), maxCombo: num(c.maxCombo, 0),
    },
    seen: boolMap(r.seen), adCooldowns: numMap(r.adCooldowns), iapOwned: numMap(r.iapOwned), iapTx: txMap(r.iapTx),
    daily: { lastClaimDay: typeof r.daily?.lastClaimDay === 'string' ? r.daily.lastClaimDay : '', streak: num(r.daily?.streak, 0, 0, 10_000) },
    prestige: { pivots: num(r.prestige?.pivots, 0, 0, 1000), points: num(r.prestige?.points, 0, 0, 10_000) },
  };
  // Максимумы статов зависят от предметов — считаем без импорта formulas (избегаем цикла)
  let me = B.STAT_MAX, mf = B.STAT_MAX, mm = B.STAT_MAX;
  for (const [id, n] of Object.entries(s.owned)) {
    const it = ITEMS_BY_ID[id];
    if (!it || n <= 0 || (it.category === 'housing' && s.activeHousing !== id)) continue;
    me += (it.effects.maxEnergy ?? 0) * n; mf += (it.effects.maxFocus ?? 0) * n; mm += (it.effects.maxMood ?? 0) * n;
  }
  s.stats.energy = clamp(s.stats.energy, 0, me);
  s.stats.focus = clamp(s.stats.focus, 0, mf);
  s.stats.mood = clamp(s.stats.mood, 0, mm);
  return s;
}

export const serialize = (s: SaveData) => JSON.stringify(s);
export function deserialize(json: string | null): SaveData {
  if (!json) return newSave();
  try { return sanitize(JSON.parse(json)); } catch { return newSave(); }
}
