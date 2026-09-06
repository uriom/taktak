/**
 * Единственная точка настройки экономики.
 * Комментарии «было → стало» отмечают изменения относительно v1.0.
 */

// ── Петля / сохранение ─────────────────────────────────────────────
export const TICK_MS = 100;
export const AUTOSAVE_MS = 5000;

// ── События ────────────────────────────────────────────────────────
export const FIRST_EVENT_DELAY_MS = 60_000; // было 45 с: даём освоиться
export const EVENT_MIN_MS = 90_000; // было 60 с
export const EVENT_MAX_MS = 240_000; // было 180 с
export const EVENT_LOG_MAX = 30;

// ── Тап и коммит ───────────────────────────────────────────────────
export const BASE_LOC_PER_TAP = 1;
export const TOKENS_PER_LOC = 2.5;
export const COMMIT_MIN_LOC = 10;
export const TAP_ENERGY_COST = 0.9;
export const TAP_FOCUS_COST = 0.3;
export const TAP_MOOD_COST = 0.05; // было 0.06
export const MOOD_PENALTY_EVERY_TAPS = 25; // было 20
export const MOOD_PENALTY_PER_BATCH = 0.5; // было 0.75
export const COMMIT_MOOD_COST = 1.5; // было 2.5 — коммит слишком быстро выжигал настроение
export const COMMIT_REP = 0.12; // было 0.4 — репутация должна идти в основном с заказов и уровней
export const TAP_XP = 0.1; // было 0.05
export const COMMIT_XP_PER_LOC = 0.08;
export const BASE_CRIT_CHANCE = 0.04;
export const CRIT_MULT = 2;
export const MIN_ENERGY_TO_TAP = 1;

// Комбо: быстрые тапы подряд → бонус к строкам (новое)
export const COMBO_WINDOW_MS = 650;
export const COMBO_MAX = 30;
export const COMBO_MAX_BONUS = 0.5; // до +50 % строк на 30-м тапе подряд

// ── Статы ──────────────────────────────────────────────────────────
export const STAT_MAX = 100;
export const LOW_STAT = 20;
export const LOW_STAT_MULT = 0.75;
export const LOW_FOCUS_LOC_MULT = 0.5;
export const BURNOUT_THRESHOLD = 10;
export const BASE_ENERGY_REGEN = 0.25;
export const BASE_FOCUS_REGEN = 0.2; // было 0.16
export const BASE_MOOD_REGEN = 0.02; // было 0 — теперь настроение чуть-чуть восстанавливается само
export const BASE_MOOD_DECAY = 0.005;
export const ORDER_MOOD_PER_SEC = 0.018;
export const REST_BONUS_AFTER_MS = 20_000; // без тапов 20 с → регенерация ×1.5 (новое)
export const REST_BONUS_MULT = 1.5;

// ── Заказы ─────────────────────────────────────────────────────────
export const ORDER_COOLDOWN_MS = 8000;
export const ORDER_MIN_DUR = 5;
export const ORDER_FOCUS_COST = 4;
export const ORDER_FAIL_REFUND_ENERGY = 0.25;
export const ORDER_FAIL_MOOD = 5; // было 6
export const ORDER_FAIL_TOKENS = 0.15;
export const ORDER_FAIL_XP = 0.25; // было 0.2
export const ORDER_DONE_MOOD_BASE = 6;
export const ORDER_DONE_MOOD_PER_DUR = 1.5;
export const FAILED_RESCUE_WINDOW_MS = 30_000;

// ── Продукты и пассив ──────────────────────────────────────────────
export const PRODUCT_MIN_INCOME = 0.02;
export const PRODUCT_BUY_STAT_TAX_SEC = 15;
export const PASSIVE_LOW_FOCUS_MULT = 0.7;
export const PASSIVE_LOW_MOOD_MULT = 0.65;
export const OFFLINE_HOURS_CAP = 8;
export const OFFLINE_EFFICIENCY = 0.6;
export const OFFLINE_MIN_SECONDS = 60;
/** Аренда растёт с уровнем жилья мягче эффектов: 1, 1.5, 2, … (было линейно ×n) */
export const HOUSING_UPKEEP_LEVEL_STEP = 0.5;

// ── Покупки и настроение ───────────────────────────────────────────
export const BUY_MOOD_BONUS: Record<string, number> = { housing: 8, style: 5, skill: 4, hardware: 2 };

// ── Уровни ─────────────────────────────────────────────────────────
export const MAX_LEVEL = 20;
export const XP_BASE = 24; // было 32: первый уровень должен прийти за пару минут
export const XP_GROWTH = 1.45; // было 1.32: макс. уровень брался за час активной игры
export const XP_LATE_GROWTH = 1.03;
export const XP_LATE_FROM = 5;
export const LEVEL_REP_BONUS = 4;

// ── Реклама ────────────────────────────────────────────────────────
export const AD_COOLDOWN_MS = { energy: 5 * 60_000, boost: 15 * 60_000, mood: 30 * 60_000 };
export const AD_ENERGY = 40;
export const AD_MOOD = 20;
export const AD_BOOST_MS = 10 * 60_000;
export const AD_BOOST_MULT = 2;

// ── Ежедневная награда (новое) ─────────────────────────────────────
export const DAILY_BASE_TOKENS = 150;
export const DAILY_STREAK_CAP = 7;
export const DAILY_GPU_ON_STREAK = 7;

// ── Престиж «Пивот» (новое) ────────────────────────────────────────
export const PIVOT_MIN_LEVEL = 12;
export const PIVOT_TOKENS_PER_POINT = 250_000; // очки = sqrt(total / 250k)
export const PIVOT_BONUS_PER_POINT = 0.05; // +5 % к строкам и токенам за очко

// ── UI ─────────────────────────────────────────────────────────────
export const TOAST_MS = 3400;
export const FX_POOL = 12;
