import * as B from '../balance';
import { ITEMS_BY_ID } from '../data/items';
import { PRODUCTS_BY_ID } from '../data/orders';
import type { Effects, Item, Order, Product, SaveData } from '../types';

export const clamp = (v: number, lo: number, hi: number) => (Number.isNaN(v) || v < lo ? lo : v > hi ? hi : v);

export interface Mods extends Required<Effects> {}

const MULT_KEYS: (keyof Effects)[] = ['locMult', 'tokenMult', 'critMult', 'energyCostMult', 'passiveMult', 'orderSpeedMult', 'orderRewardMult', 'repMult', 'upkeepMult', 'moodDecayMult'];
const ADD_KEYS: (keyof Effects)[] = ['locPerTap', 'critChance', 'tapEnergyDiscount', 'energyRegen', 'focusRegen', 'moodRegen', 'maxEnergy', 'maxFocus', 'maxMood', 'orderRiskDelta'];

export function computeMods(s: SaveData): Mods {
  const m: Mods = {
    locPerTap: 0, locMult: 1, tokenMult: 1, critChance: 0, critMult: B.CRIT_MULT, tapEnergyDiscount: 0, energyCostMult: 1,
    energyRegen: 0, focusRegen: 0, moodRegen: 0, maxEnergy: 0, maxFocus: 0, maxMood: 0, passiveMult: 1, orderSpeedMult: 1,
    orderRewardMult: 1, orderRiskDelta: 0, repMult: 1, upkeepMult: 1, moodDecayMult: 1,
  };
  for (const [id, n] of Object.entries(s.owned)) {
    const it = ITEMS_BY_ID[id];
    if (!it || n <= 0) continue;
    if (it.category === 'housing' && s.activeHousing !== id) continue;
    for (const k of ADD_KEYS) { const v = it.effects[k]; if (typeof v === 'number') (m as Record<string, number>)[k] += v * n; }
    for (const k of MULT_KEYS) { const v = it.effects[k]; if (typeof v === 'number') (m as Record<string, number>)[k] += (v - 1) * n; }
  }
  // Престиж: +5 % к строкам и токенам за очко
  const pb = 1 + s.prestige.points * B.PIVOT_BONUS_PER_POINT;
  m.locMult *= pb;
  m.tokenMult *= pb;
  m.orderSpeedMult = Math.max(0.3, m.orderSpeedMult);
  m.moodDecayMult = Math.max(0.35, Math.min(1, m.moodDecayMult));
  return m;
}

export const maxEnergy = (s: SaveData) => B.STAT_MAX + computeMods(s).maxEnergy;
export const maxFocus = (s: SaveData) => B.STAT_MAX + computeMods(s).maxFocus;
export const maxMood = (s: SaveData) => B.STAT_MAX + computeMods(s).maxMood;

/** 0.6 … 1.4 в зависимости от стата (0…100) */
export const statMult = (v: number) => 0.6 + 0.008 * clamp(v, 0, B.STAT_MAX);

export const lowStatMult = (s: SaveData) =>
  [s.stats.energy, s.stats.focus, s.stats.mood].some((v) => v < B.LOW_STAT) ? B.LOW_STAT_MULT : 1;

export const comboBonus = (combo: number) => 1 + B.COMBO_MAX_BONUS * Math.min(1, combo / B.COMBO_MAX);

export function locPerTap(s: SaveData, crit: boolean, combo = 0) {
  const m = computeMods(s);
  const base = (B.BASE_LOC_PER_TAP + m.locPerTap) * m.locMult;
  const focus = statMult(s.stats.focus);
  const lowFocus = s.stats.focus < B.LOW_STAT ? B.LOW_FOCUS_LOC_MULT : 1;
  return base * focus * (crit ? m.critMult : 1) * lowFocus * lowStatMult(s) * comboBonus(combo);
}

export function critChance(s: SaveData) {
  const m = computeMods(s);
  return clamp(B.BASE_CRIT_CHANCE + m.critChance + (s.stats.focus - 50) / 500, 0, 0.75);
}

export function tapEnergyCost(s: SaveData) {
  const m = computeMods(s);
  const lowFocus = s.stats.focus < B.LOW_STAT ? 1.15 : 1;
  return Math.max(0.08, (B.TAP_ENERGY_COST - m.tapEnergyDiscount) * m.energyCostMult * lowFocus);
}

export const orderFocusCost = (s: SaveData) => B.ORDER_FOCUS_COST * (s.stats.mood < B.LOW_STAT ? 1.2 : 1);

export function productsFocusDrain(s: SaveData) {
  let t = 0;
  for (const [id, n] of Object.entries(s.products)) { const p = PRODUCTS_BY_ID[id]; if (p && n > 0) t += p.focusPerSec * n; }
  return t;
}
export function productsMoodDrain(s: SaveData) {
  let t = 0;
  for (const [id, n] of Object.entries(s.products)) { const p = PRODUCTS_BY_ID[id]; if (p && n > 0) t += p.moodPerSec * n; }
  return t;
}

export function moodDecay(s: SaveData) {
  const m = computeMods(s);
  const order = s.activeOrder ? B.ORDER_MOOD_PER_SEC : 0;
  return (B.BASE_MOOD_DECAY + productsMoodDrain(s) + order) * m.moodDecayMult;
}

export const boostMult = (s: SaveData, now = Date.now()) => (s.boostUntil > now && s.boostMult > 1 ? s.boostMult : 1);

export function isResting(s: SaveData, lastTapAt: number, now = Date.now()) {
  return now - lastTapAt >= B.REST_BONUS_AFTER_MS && !s.activeOrder;
}

export function regen(s: SaveData, resting = false) {
  const m = computeMods(s);
  const mood = statMult(s.stats.mood);
  const r = resting ? B.REST_BONUS_MULT : 1;
  return {
    energy: (B.BASE_ENERGY_REGEN + m.energyRegen) * (0.5 + 0.5 * mood) * r,
    focus: (B.BASE_FOCUS_REGEN + m.focusRegen) * (0.5 + 0.5 * mood) * r,
    mood: (B.BASE_MOOD_REGEN + m.moodRegen) * r,
  };
}

export function commitTokens(s: SaveData, loc: number) {
  const m = computeMods(s);
  return loc * B.TOKENS_PER_LOC * m.tokenMult * statMult(s.stats.mood) * boostMult(s);
}

export function orderDuration(s: SaveData, o: Order) {
  return Math.max(B.ORDER_MIN_DUR, o.durSec * computeMods(s).orderSpeedMult);
}
export function orderRisk(s: SaveData, o: Order) {
  const m = computeMods(s);
  return clamp(o.risk + (50 - s.stats.focus) / 400 - m.orderRiskDelta, 0.01, 0.9);
}
export function orderReward(s: SaveData, o: Order) {
  return o.tokens * computeMods(s).orderRewardMult * statMult(s.stats.mood) * lowStatMult(s);
}
export function orderMoodGain(s: SaveData, durSec: number) {
  const deficit = 100 - clamp(s.stats.mood, 0, B.STAT_MAX);
  return Math.max(1, B.ORDER_DONE_MOOD_BASE * (0.35 + deficit / 100) + durSec * B.ORDER_MOOD_PER_SEC * B.ORDER_DONE_MOOD_PER_DUR);
}

export function passiveIncome(s: SaveData, now = Date.now()) {
  const m = computeMods(s);
  let t = 0;
  for (const [id, n] of Object.entries(s.products)) { const p = PRODUCTS_BY_ID[id]; if (p && n > 0) t += Math.max(B.PRODUCT_MIN_INCOME, p.incomePerSec) * n; }
  const f = s.stats.focus < B.LOW_STAT ? B.PASSIVE_LOW_FOCUS_MULT : 1;
  const md = s.stats.mood < B.LOW_STAT ? B.PASSIVE_LOW_MOOD_MULT : 1;
  return t * m.passiveMult * f * md * boostMult(s, now);
}

export function offlineIncome(s: SaveData, seconds: number) {
  const capped = Math.min(Math.max(0, seconds), B.OFFLINE_HOURS_CAP * 3600);
  return passiveIncome(s, 0) * capped * B.OFFLINE_EFFICIENCY;
}

export function housingUpkeep(s: SaveData) {
  const id = s.activeHousing;
  if (!id) return 0;
  const n = s.owned[id] ?? 0;
  const it = ITEMS_BY_ID[id];
  if (n <= 0 || !it?.upkeepPerSec) return 0;
  return it.upkeepPerSec * (1 + B.HOUSING_UPKEEP_LEVEL_STEP * (n - 1)) * computeMods(s).upkeepMult;
}

export const itemMaxLevel = (it: Item) => it.maxLevel ?? 1;
export const itemCost = (it: Item, owned: number) => Math.round(it.cost * Math.pow(it.costGrowth ?? 1.8, Math.max(0, owned)));
export const productCost = (p: Product, owned: number) => Math.round(p.cost * Math.pow(p.costGrowth, Math.max(0, owned)));

export function canBuyItem(s: SaveData, it: Item) {
  const n = s.owned[it.id] ?? 0;
  if (n >= itemMaxLevel(it) || s.level < it.levelReq || s.stats.reputation < it.repReq) return false;
  return it.costGpu ? s.gpu >= it.costGpu : s.tokens >= itemCost(it, n);
}
export function canBuyProduct(s: SaveData, p: Product) {
  const n = s.products[p.id] ?? 0;
  if (n >= p.maxCount || s.level < p.levelReq || s.stats.reputation < p.repReq) return false;
  return s.tokens >= productCost(p, n);
}

export function xpForLevel(level: number) {
  const l = Math.max(1, Math.floor(level));
  return Math.floor(B.XP_BASE * Math.pow(B.XP_GROWTH, l - 1) * Math.pow(B.XP_LATE_GROWTH, Math.max(0, l - B.XP_LATE_FROM)));
}

/** Начисляет XP, поднимает уровни. Возвращает количество новых уровней. */
export function addXp(s: SaveData, xp: number) {
  let ups = 0;
  s.xp += xp;
  while (s.level < B.MAX_LEVEL) {
    const need = xpForLevel(s.level);
    if (s.xp < need) break;
    s.xp -= need;
    s.level += 1;
    ups += 1;
    s.stats.reputation += B.LEVEL_REP_BONUS;
    s.stats.energy = maxEnergy(s);
    s.stats.focus = maxFocus(s);
    s.stats.mood = maxMood(s);
  }
  if (s.level >= B.MAX_LEVEL) s.xp = 0;
  return ups;
}

export const pivotPointsFor = (totalTokens: number) => Math.floor(Math.sqrt(totalTokens / B.PIVOT_TOKENS_PER_POINT));
export const canPivot = (s: SaveData) => s.level >= B.PIVOT_MIN_LEVEL && pivotPointsFor(s.totalTokens) > s.prestige.points;
