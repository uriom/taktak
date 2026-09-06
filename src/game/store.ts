import { create } from 'zustand';
import * as B from './balance';
import { play } from './audio';
import { ACHIEVEMENTS, EVENTS_BY_ID, IAP_BY_ID, type IapProduct } from './data/content';
import { ITEMS_BY_ID } from './data/items';
import { ORDERS_BY_ID, PRODUCTS_BY_ID } from './data/orders';
import { dayKey, fmt } from './engine/format';
import { addXp, canBuyItem, canBuyProduct, canPivot, clamp, computeMods, critChance, itemCost, locPerTap, maxEnergy, maxFocus, maxMood, orderDuration, orderFocusCost, orderReward, orderRisk, pivotPointsFor, productCost, tapEnergyCost } from './engine/formulas';
import { chance, freshSeed, mulberry32 } from './engine/rng';
import { LEGACY_SAVE_KEY, SAVE_KEY, cloneSave, deserialize, newSave, serialize } from './engine/save';
import { applyOffline, checkAchievements, tick } from './engine/tick';
import { spawnFx } from './fx';
import { haptic as rawHaptic, isNative, purchase, restorePurchasesNative, showRewarded, storage } from './platform';
import { useSettings } from './settings';
import type { SaveData, TabId, Toast, ToastKind } from './types';

let toastId = 0;
const toast = (kind: ToastKind, title: string, text?: string, icon?: string): Toast => ({ id: ++toastId, kind, title, text, icon });
const haptic = (s: 'light' | 'medium' | 'heavy') => { if (useSettings.getState().haptics) rawHaptic(s); };

export interface OfflineReport { seconds: number; tokens: number }
export interface FailedOrder { id: string; name: string; consolation: number; fullReward: number; rep: number; xp: number; gpu: number; until: number }
export interface DailyReward { day: number; tokens: number; gpu: number }

interface GameState {
  ready: boolean;
  save: SaveData;
  tab: TabId;
  toasts: Toast[];
  offlineReport: OfflineReport | null;
  dailyReward: DailyReward | null;
  lastFailed: FailedOrder | null;
  lastTapAt: number;
  combo: number;
  levelUpFlash: number;

  boot: () => Promise<void>;
  step: (dt: number) => void;
  tap: () => { ok: boolean; crit?: boolean };
  commit: () => boolean;
  buyItem: (id: string) => boolean;
  moveHousing: (id: string) => boolean;
  buyProduct: (id: string) => boolean;
  startOrder: (id: string) => boolean;
  resolveEvent: (choice: number) => void;
  setTab: (t: TabId) => void;
  dismissToast: (id: number) => void;
  dismissOffline: () => void;
  claimOfflineDouble: (tokens: number) => void;
  claimDaily: () => void;
  pivot: () => boolean;
  saveNow: () => void;
  resetGame: () => Promise<void>;
  watchEnergyAd: () => Promise<boolean>;
  watchBoostAd: () => Promise<boolean>;
  watchMoodAd: () => Promise<boolean>;
  accelerateOrderAd: () => Promise<boolean>;
  saveFailedOrderAd: () => Promise<boolean>;
  purchaseIap: (id: string) => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
}

const persist = (s: SaveData) => storage.set(SAVE_KEY, serialize(s));
const pushToast = (list: Toast[], t: Toast) => [...list, t].slice(-3);
export const adReady = (s: SaveData, k: string) => Date.now() >= (s.adCooldowns[k] ?? 0);

function dailyFor(s: SaveData, today: string): DailyReward | null {
  if (s.daily.lastClaimDay === today) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = s.daily.lastClaimDay === dayKey(y.getTime()) ? s.daily.streak + 1 : 1;
  const day = Math.min(streak, B.DAILY_STREAK_CAP);
  const scale = Math.max(1, Math.pow(1.6, s.level - 1));
  return { day: streak, tokens: Math.round(B.DAILY_BASE_TOKENS * day * scale), gpu: day >= B.DAILY_GPU_ON_STREAK ? 2 : day >= 3 ? 1 : 0 };
}

function grantIap(s: SaveData, p: IapProduct, txId: string) {
  const list = s.iapTx[p.id] ?? [];
  if (list.includes(txId)) return false;
  if (p.tokens) { s.tokens += p.tokens; s.totalTokens += p.tokens; }
  if (p.gpu) s.gpu += p.gpu;
  if (p.boostMinutes) { s.boostMult = 2; s.boostUntil = Date.now() + p.boostMinutes * 60_000; }
  if (p.kind === 'non_consumable') s.iapOwned[p.id] = Date.now();
  s.iapTx[p.id] = [...list, txId].slice(-20);
  return true;
}

export const useGame = create<GameState>((set, get) => ({
  ready: false,
  save: newSave(),
  tab: 'code',
  toasts: [],
  offlineReport: null,
  dailyReward: null,
  lastFailed: null,
  lastTapAt: 0,
  combo: 0,
  levelUpFlash: 0,

  boot: async () => {
    let raw = await storage.get(SAVE_KEY);
    if (!raw) raw = await storage.get(LEGACY_SAVE_KEY); // миграция с v1
    const s = cloneSave(deserialize(raw));
    const off = applyOffline(s, Date.now());
    const daily = dailyFor(s, dayKey());
    set({ ready: true, save: s, offlineReport: off.tokens > 1 && off.seconds >= B.OFFLINE_MIN_SECONDS ? off : null, dailyReward: daily });
    void persist(s);
  },

  step: (dt) => {
    const st = get();
    if (!st.ready) return;
    const s = cloneSave(st.save);
    const before = s.level;
    const r = tick(s, dt, Date.now(), st.lastTapAt);
    let toasts = st.toasts;
    let failed: FailedOrder | null = null;
    if (r.orderResult) {
      const o = r.orderResult;
      play(o.success ? 'orderOk' : 'orderFail');
      haptic(o.success ? 'medium' : 'heavy');
      toasts = pushToast(toasts, toast(o.success ? 'good' : 'bad',
        o.success ? `Заказ сдан: ${o.name}` : `Заказ провален: ${o.name}`,
        o.success ? `+${fmt(o.tokens)} ◈ · +${fmt(o.rep)} репутации · +${fmt(o.xp)} XP${o.gpu ? ` · +${o.gpu} ⚡` : ''}` : `Утешительные +${fmt(o.tokens)} ◈. Разбери, что пошло не так.`,
        o.success ? 'ui-check' : 'ui-cross'));
      spawnFx(o.success ? `+${fmt(o.tokens)} ◈` : 'провал', o.success ? 'token' : 'bad');
      if (!o.success) {
        const def = ORDERS_BY_ID[o.id];
        failed = { id: o.id, name: o.name, consolation: o.tokens, fullReward: def ? orderReward(s, def) : o.tokens, rep: def ? Math.round(def.rep * computeMods(s).repMult) : 0, xp: def?.xp ?? 0, gpu: def?.gpu ?? 0, until: Date.now() + B.FAILED_RESCUE_WINDOW_MS };
      }
    }
    if (r.event) {
      play('event'); haptic('light');
      toasts = pushToast(toasts, toast('event', r.event.title, 'Открой «Заказы» и прими решение', r.event.icon));
    }
    for (const a of r.achievements) { play('achievement'); toasts = pushToast(toasts, toast('achievement', `Ачивка: ${a.name}`, a.desc, a.icon)); }
    const prev = st.lastFailed;
    const lastFailed = failed ?? (prev && prev.until > Date.now() ? prev : null);
    const combo = Date.now() - st.lastTapAt > B.COMBO_WINDOW_MS ? 0 : st.combo;
    const patch: Partial<GameState> = { save: s, toasts, lastFailed, combo };
    if (s.level > before) { play('levelUp'); patch.levelUpFlash = Date.now(); }
    set(patch);
  },

  tap: () => {
    const st = get();
    if (!st.ready) return { ok: false };
    const s = cloneSave(st.save);
    const now = Date.now();
    if (s.stats.energy < B.MIN_ENERGY_TO_TAP) { play('energy'); haptic('light'); spawnFx('нет сил', 'bad'); return { ok: false }; }
    const combo = now - st.lastTapAt <= B.COMBO_WINDOW_MS ? Math.min(B.COMBO_MAX, st.combo + 1) : 1;
    const rng = mulberry32(freshSeed());
    const crit = chance(rng, critChance(s));
    const loc = locPerTap(s, crit, combo);
    s.loc += loc; s.totalLoc += loc;
    s.stats.energy = clamp(s.stats.energy - tapEnergyCost(s), 0, maxEnergy(s));
    s.stats.focus = clamp(s.stats.focus - B.TAP_FOCUS_COST, 0, maxFocus(s));
    s.stats.mood = clamp(s.stats.mood - B.TAP_MOOD_COST, 0, maxMood(s));
    s.counters.taps += 1;
    if (s.counters.taps % B.MOOD_PENALTY_EVERY_TAPS === 0) s.stats.mood = clamp(s.stats.mood - B.MOOD_PENALTY_PER_BATCH, 0, maxMood(s));
    if (crit) s.counters.crits += 1;
    if (combo > s.counters.maxCombo) s.counters.maxCombo = combo;
    const before = s.level;
    addXp(s, B.TAP_XP);
    set({ save: s, lastTapAt: now, combo, ...(s.level > before ? { levelUpFlash: now } : {}) });
    spawnFx(`${crit ? '×2 ' : ''}+${fmt(loc)}`, crit ? 'crit' : 'loc');
    play(crit ? 'crit' : 'tap');
    if (crit) haptic('medium');
    return { ok: true, crit };
  },

  commit: () => {
    const st = get();
    if (!st.ready) return false;
    const s = cloneSave(st.save);
    if (s.loc < B.COMMIT_MIN_LOC) return false;
    const loc = s.loc;
    const tokens = commitTokensFor(s, loc);
    s.tokens += tokens; s.totalTokens += tokens;
    s.stats.reputation += B.COMMIT_REP * computeMods(s).repMult;
    s.stats.mood = clamp(s.stats.mood - B.COMMIT_MOOD_COST, 0, maxMood(s));
    s.loc = 0; s.counters.commits += 1;
    const before = s.level;
    addXp(s, B.COMMIT_XP_PER_LOC * loc);
    set({ save: s, ...(s.level > before ? { levelUpFlash: Date.now() } : {}) });
    if (s.level > before) play('levelUp');
    spawnFx(`+${fmt(tokens)} ◈`, 'token');
    play('commit'); haptic('heavy');
    return true;
  },

  buyItem: (id) => {
    const st = get();
    const it = ITEMS_BY_ID[id];
    if (!st.ready || !it) return false;
    const s = cloneSave(st.save);
    if (!canBuyItem(s, it)) return false;
    const n = s.owned[id] ?? 0;
    let priceLabel: string;
    if (it.costGpu) { s.gpu -= it.costGpu; priceLabel = `−${fmt(it.costGpu)} ⚡`; }
    else { const c = itemCost(it, n); s.tokens -= c; s.counters.spent += c; priceLabel = `−${fmt(c)} ◈`; }
    s.owned[id] = n + 1;
    if (it.category === 'housing' && n === 0) s.activeHousing = id;
    s.stats.mood = clamp(s.stats.mood + (B.BUY_MOOD_BONUS[it.category] ?? 2), 0, maxMood(s));
    const got = checkAchievements(s, Date.now());
    let toasts = pushToast(st.toasts, toast('good', it.category === 'skill' ? `Изучено: ${it.name}` : n > 0 ? `Улучшено: ${it.name} (ур. ${n + 1})` : `Куплено: ${it.name}`, n === 0 ? it.fact : undefined, it.icon));
    for (const a of got) toasts = pushToast(toasts, toast('achievement', `Ачивка: ${a.name}`, a.desc, a.icon));
    set({ save: s, toasts });
    spawnFx(priceLabel, 'bad'); play('buy'); haptic('medium');
    return true;
  },

  moveHousing: (id) => {
    const st = get();
    const it = ITEMS_BY_ID[id];
    if (!st.ready || !it || it.category !== 'housing') return false;
    const s = cloneSave(st.save);
    if ((s.owned[id] ?? 0) <= 0 || s.activeHousing === id) return false;
    s.activeHousing = id;
    s.stats.energy = Math.min(s.stats.energy, maxEnergy(s));
    s.stats.focus = Math.min(s.stats.focus, maxFocus(s));
    s.stats.mood = Math.min(s.stats.mood, maxMood(s));
    set({ save: s, toasts: pushToast(st.toasts, toast('good', `Переезд: ${it.name}`, 'Бесплатно. Бонусы и аренда сменились.', it.icon)) });
    play('buy'); haptic('light');
    return true;
  },

  buyProduct: (id) => {
    const st = get();
    const p = PRODUCTS_BY_ID[id];
    if (!st.ready || !p) return false;
    const s = cloneSave(st.save);
    if (!canBuyProduct(s, p)) return false;
    const n = s.products[id] ?? 0;
    const c = productCost(p, n);
    s.tokens -= c; s.counters.spent += c; s.products[id] = n + 1;
    s.stats.focus = clamp(s.stats.focus - p.focusPerSec * B.PRODUCT_BUY_STAT_TAX_SEC, 0, maxFocus(s));
    const got = checkAchievements(s, Date.now());
    let toasts = pushToast(st.toasts, toast('good', n === 0 ? `Запущено: ${p.name}` : `${p.name} ×${n + 1}`, n === 0 ? p.fact : `+${fmt(p.incomePerSec)} ◈/с к пассивному доходу`, p.icon));
    for (const a of got) toasts = pushToast(toasts, toast('achievement', `Ачивка: ${a.name}`, a.desc, a.icon));
    set({ save: s, toasts });
    spawnFx(`−${fmt(c)} ◈`, 'bad'); play('buy'); haptic('medium');
    return true;
  },

  startOrder: (id) => {
    const st = get();
    const o = ORDERS_BY_ID[id];
    if (!st.ready || !o) return false;
    const s = cloneSave(st.save);
    const now = Date.now();
    if (s.activeOrder || now < s.orderCooldownUntil || s.stats.energy < o.energy || s.stats.focus < orderFocusCost(s) || s.level < o.levelReq || s.stats.reputation < o.repReq) return false;
    const rng = mulberry32(freshSeed());
    const ok = !chance(rng, orderRisk(s, o));
    const reward = orderReward(s, o);
    const dur = orderDuration(s, o);
    s.stats.energy = clamp(s.stats.energy - o.energy, 0, maxEnergy(s));
    s.stats.focus = clamp(s.stats.focus - orderFocusCost(s), 0, maxFocus(s));
    s.activeOrder = { id, startedAt: now, endsAt: now + dur * 1000, energySpent: o.energy, willSucceed: ok, reward, seed: freshSeed() };
    s.orderCooldownUntil = now + B.ORDER_COOLDOWN_MS;
    set({ save: s });
    haptic('medium');
    return true;
  },

  resolveEvent: (choice) => {
    const st = get();
    if (!st.ready) return;
    const s = cloneSave(st.save);
    const pe = s.pendingEvent;
    if (!pe) return;
    const ev = EVENTS_BY_ID[pe.id];
    const ch = ev?.choices[choice] ?? ev?.choices[0];
    if (!ev || !ch) { s.pendingEvent = null; set({ save: s }); return; }
    const e = ch.effect, parts: string[] = [];
    const sign = (v: number) => (v > 0 ? '+' : '−');
    if (e.tokens) { s.tokens = Math.max(0, s.tokens + e.tokens); if (e.tokens > 0) s.totalTokens += e.tokens; parts.push(`${sign(e.tokens)}${fmt(Math.abs(e.tokens))} ◈`); }
    if (e.gpu) { s.gpu = Math.max(0, s.gpu + e.gpu); parts.push(`${sign(e.gpu)}${fmt(Math.abs(e.gpu))} ⚡`); }
    if (e.energy) { s.stats.energy = clamp(s.stats.energy + e.energy, 0, maxEnergy(s)); parts.push(`${sign(e.energy)}${fmt(Math.abs(e.energy))} энергии`); }
    if (e.focus) { s.stats.focus = clamp(s.stats.focus + e.focus, 0, maxFocus(s)); parts.push(`${sign(e.focus)}${fmt(Math.abs(e.focus))} фокуса`); }
    if (e.mood) { s.stats.mood = clamp(s.stats.mood + e.mood, 0, maxMood(s)); parts.push(`${sign(e.mood)}${fmt(Math.abs(e.mood))} настроения`); }
    if (e.rep) { s.stats.reputation = Math.max(0, s.stats.reputation + e.rep); parts.push(`${sign(e.rep)}${fmt(Math.abs(e.rep))} репутации`); }
    if (e.loc) { const l = Math.max(0, e.loc); s.loc += l; s.totalLoc += l; parts.push(`+${fmt(l)} строк`); }
    if (e.boost60) { s.boostMult = e.boost60; s.boostUntil = Date.now() + 60_000; parts.push(`×${e.boost60} к доходу на минуту`); }
    s.pendingEvent = null;
    s.counters.events += 1;
    s.eventLog = [{ id: ev.id, at: Date.now(), title: ev.title, choice: ch.label }, ...s.eventLog].slice(0, B.EVENT_LOG_MAX);
    set({ save: s, toasts: pushToast(st.toasts, toast('info', `${ev.title}: ${ch.label}`, parts.join(' · ') || undefined, ev.icon)) });
    haptic('light');
  },

  setTab: (tab) => set({ tab }),
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  dismissOffline: () => set({ offlineReport: null }),

  claimOfflineDouble: (tokens) => {
    const st = get();
    if (!st.ready || tokens <= 0) return;
    const s = cloneSave(st.save);
    s.tokens += tokens; s.totalTokens += tokens;
    set({ save: s, offlineReport: null, toasts: pushToast(st.toasts, toast('good', 'Офлайн-доход ×2', `+${fmt(tokens)} ◈ дополнительно`, 'ui-token')) });
  },

  claimDaily: () => {
    const st = get();
    const d = st.dailyReward;
    if (!st.ready || !d) return;
    const s = cloneSave(st.save);
    s.tokens += d.tokens; s.totalTokens += d.tokens; s.gpu += d.gpu;
    s.daily = { lastClaimDay: dayKey(), streak: d.day };
    const got = checkAchievements(s, Date.now());
    let toasts = pushToast(st.toasts, toast('good', `День ${d.day}: награда получена`, `+${fmt(d.tokens)} ◈${d.gpu ? ` · +${d.gpu} ⚡` : ''}`, 'ui-star'));
    for (const a of got) toasts = pushToast(toasts, toast('achievement', `Ачивка: ${a.name}`, a.desc, a.icon));
    set({ save: s, dailyReward: null, toasts });
    play('achievement'); haptic('medium');
  },

  pivot: () => {
    const st = get();
    if (!st.ready || !canPivot(st.save)) return false;
    const old = st.save;
    const s = newSave();
    s.createdAt = old.createdAt;
    s.prestige = { pivots: old.prestige.pivots + 1, points: pivotPointsFor(old.totalTokens) };
    s.daily = { ...old.daily };
    s.iapOwned = { ...old.iapOwned }; s.iapTx = { ...old.iapTx };
    s.gpu = old.gpu; // GPU-часы — премиальная валюта, сохраняется
    s.achievements = { ...old.achievements };
    s.counters.burnouts = old.counters.burnouts;
    const got = checkAchievements(s, Date.now());
    let toasts = [toast('good', `Пивот №${s.prestige.pivots}`, `Постоянный бонус +${Math.round(s.prestige.points * B.PIVOT_BONUS_PER_POINT * 100)} % к строкам и токенам`, 'ac-spark')];
    for (const a of got) toasts = pushToast(toasts, toast('achievement', `Ачивка: ${a.name}`, a.desc, a.icon));
    set({ save: s, toasts, lastFailed: null, combo: 0, tab: 'code' });
    void persist(s);
    play('levelUp'); haptic('heavy');
    return true;
  },

  saveNow: () => { void persist(get().save); },

  resetGame: async () => {
    await storage.remove(SAVE_KEY);
    await storage.remove(LEGACY_SAVE_KEY);
    const s = newSave();
    set({ save: s, toasts: [toast('info', 'Новая карьера', 'Всё с начала. На этот раз точно без багов.', 'ui-reset')], offlineReport: null, lastFailed: null, combo: 0, dailyReward: null, tab: 'code' });
    void persist(s);
  },

  watchEnergyAd: async () => {
    const st = get();
    if (!st.ready || !adReady(st.save, 'energy') || !(await showRewarded())) return false;
    const s = cloneSave(get().save);
    s.stats.energy = clamp(s.stats.energy + B.AD_ENERGY, 0, maxEnergy(s));
    s.adCooldowns.energy = Date.now() + B.AD_COOLDOWN_MS.energy;
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'Энергетик выпит', `+${B.AD_ENERGY} энергии`, 'ui-energy')) });
    return true;
  },
  watchBoostAd: async () => {
    const st = get();
    if (!st.ready || !adReady(st.save, 'boost') || !(await showRewarded())) return false;
    const s = cloneSave(get().save);
    s.boostMult = B.AD_BOOST_MULT; s.boostUntil = Date.now() + B.AD_BOOST_MS;
    s.adCooldowns.boost = Date.now() + B.AD_COOLDOWN_MS.boost;
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'В потоке', `×${B.AD_BOOST_MULT} к доходу на ${Math.round(B.AD_BOOST_MS / 60_000)} минут`, 'ui-focus')) });
    return true;
  },
  watchMoodAd: async () => {
    const st = get();
    if (!st.ready || !adReady(st.save, 'mood') || st.save.stats.mood >= 30 || !(await showRewarded())) return false;
    const s = cloneSave(get().save);
    s.stats.mood = clamp(s.stats.mood + B.AD_MOOD, 0, maxMood(s));
    s.adCooldowns.mood = Date.now() + B.AD_COOLDOWN_MS.mood;
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'Перерыв на прогулку', `+${B.AD_MOOD} настроения`, 'ui-mood')) });
    return true;
  },
  accelerateOrderAd: async () => {
    const st = get();
    const a = st.save.activeOrder;
    if (!st.ready || !a || a.accelerated || !(await showRewarded())) return false;
    const s = cloneSave(get().save);
    if (!s.activeOrder || s.activeOrder.accelerated) return false;
    s.activeOrder = { ...s.activeOrder, endsAt: Date.now(), accelerated: true };
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'Заказ ускорен', 'Готово — награда уже начисляется', 'ui-clock')) });
    return true;
  },
  saveFailedOrderAd: async () => {
    const st = get();
    const f = st.lastFailed;
    if (!st.ready || !f || f.until <= Date.now() || !(await showRewarded())) return false;
    const cur = get().lastFailed;
    if (!cur || cur.until <= Date.now()) return false;
    const s = cloneSave(get().save);
    const extra = Math.max(0, cur.fullReward - cur.consolation);
    s.tokens += extra; s.totalTokens += extra;
    s.stats.reputation += cur.rep; s.gpu += cur.gpu;
    s.counters.ordersDone += 1; s.counters.ordersFailed = Math.max(0, s.counters.ordersFailed - 1);
    addXp(s, cur.xp);
    set({ save: s, lastFailed: null, toasts: pushToast(get().toasts, toast('good', `Заказ спасён: ${cur.name}`, `+${fmt(extra)} ◈ · +${fmt(cur.rep)} репутации`, 'ui-check')) });
    spawnFx(`+${fmt(extra)} ◈`, 'token');
    return true;
  },

  purchaseIap: async (id) => {
    const p = IAP_BY_ID[id];
    if (!get().ready || !p) return false;
    const r = await purchase(p.id);
    if (!r.ok) {
      if (r.reason !== 'cancelled') set({ toasts: pushToast(get().toasts, toast('bad', 'Покупка не состоялась', r.reason === 'native-only' ? 'Покупки доступны в приложении из магазина приложений.' : 'Магазин ещё не настроен.', 'ui-warning')) });
      return false;
    }
    const s = cloneSave(get().save);
    grantIap(s, p, r.txId);
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'Спасибо за поддержку!', p.name, p.icon)) });
    return true;
  },
  restorePurchases: async () => {
    if (!get().ready) return false;
    if (!isNative()) { set({ toasts: pushToast(get().toasts, toast('info', 'Восстановление недоступно', 'Покупки работают в приложении из магазина.', 'ui-info')) }); return false; }
    const list = await restorePurchasesNative();
    if (!list.length) { set({ toasts: pushToast(get().toasts, toast('info', 'Покупок не найдено', undefined, 'ui-info')) }); return false; }
    const s = cloneSave(get().save);
    let n = 0;
    for (const { productId, txId } of list) { const p = IAP_BY_ID[productId]; if (p && p.kind === 'non_consumable' && grantIap(s, p, txId)) n += 1; }
    set({ save: s, toasts: pushToast(get().toasts, toast('good', 'Покупки восстановлены', `${n} шт.`, 'ui-check')) });
    return true;
  },
}));

function commitTokensFor(s: SaveData, loc: number) {
  // вынесено, чтобы не тянуть boostMult в store напрямую
  return loc * B.TOKENS_PER_LOC * computeMods(s).tokenMult * (0.6 + 0.008 * clamp(s.stats.mood, 0, B.STAT_MAX)) * (s.boostUntil > Date.now() && s.boostMult > 1 ? s.boostMult : 1);
}

export const selectSave = (s: GameState) => s.save;
export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
