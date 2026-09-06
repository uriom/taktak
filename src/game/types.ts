export type ItemCategory = 'skill' | 'hardware' | 'housing' | 'style';
export type TabId = 'code' | 'orders' | 'upgrades' | 'bank' | 'profile';

export interface Effects {
  locPerTap?: number;
  locMult?: number;
  tokenMult?: number;
  critChance?: number;
  critMult?: number;
  tapEnergyDiscount?: number;
  energyCostMult?: number;
  energyRegen?: number;
  focusRegen?: number;
  moodRegen?: number;
  maxEnergy?: number;
  maxFocus?: number;
  maxMood?: number;
  passiveMult?: number;
  orderSpeedMult?: number;
  orderRewardMult?: number;
  orderRiskDelta?: number;
  repMult?: number;
  upkeepMult?: number;
  moodDecayMult?: number;
}

export interface Item {
  id: string;
  category: ItemCategory;
  name: string;
  desc: string;
  fact: string;
  cost: number;
  costGpu?: number;
  levelReq: number;
  repReq: number;
  effects: Effects;
  upkeepPerSec?: number;
  icon: string;
  maxLevel?: number;
  costGrowth?: number;
}

export interface Order {
  id: string;
  name: string;
  client: string;
  desc: string;
  fact: string;
  durSec: number;
  energy: number;
  tokens: number;
  rep: number;
  xp: number;
  gpu?: number;
  levelReq: number;
  repReq: number;
  risk: number;
  icon: string;
  stack: string[];
}

export interface Product {
  id: string;
  name: string;
  desc: string;
  fact: string;
  cost: number;
  incomePerSec: number;
  focusPerSec: number;
  moodPerSec: number;
  levelReq: number;
  repReq: number;
  maxCount: number;
  costGrowth: number;
  icon: string;
}

export interface EventEffect {
  tokens?: number;
  gpu?: number;
  energy?: number;
  focus?: number;
  mood?: number;
  rep?: number;
  loc?: number;
  boost60?: number;
}

export interface EventChoice {
  label: string;
  hint: string;
  effect: EventEffect;
}

export interface GameEvent {
  id: string;
  title: string;
  text: string;
  fact: string;
  weight: number;
  minLevel: number;
  icon: string;
  choices: EventChoice[];
}

export interface AchievementReward {
  tokens?: number;
  gpu?: number;
  rep?: number;
  mood?: number;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  fact: string;
  icon: string;
  reward: AchievementReward;
  hidden?: boolean;
  check: (s: SaveData) => boolean;
}

export interface ActiveOrder {
  id: string;
  startedAt: number;
  endsAt: number;
  energySpent: number;
  willSucceed: boolean;
  reward: number;
  seed: number;
  accelerated?: boolean;
}

export interface PendingEvent {
  id: string;
  seed: number;
  createdAt: number;
}

export interface EventLogEntry {
  id: string;
  at: number;
  title: string;
  choice: string;
}

export interface Counters {
  taps: number;
  crits: number;
  commits: number;
  ordersDone: number;
  ordersFailed: number;
  events: number;
  spent: number;
  peakTokens: number;
  playSeconds: number;
  burnouts: number;
  maxCombo: number;
}

export interface Stats {
  energy: number;
  focus: number;
  mood: number;
  reputation: number;
}

export interface Daily {
  lastClaimDay: string; // YYYY-MM-DD
  streak: number;
}

export interface Prestige {
  pivots: number;
  points: number;
}

export interface SaveData {
  v: number;
  createdAt: number;
  lastSeenAt: number;
  tokens: number;
  gpu: number;
  loc: number;
  totalLoc: number;
  totalTokens: number;
  level: number;
  xp: number;
  stats: Stats;
  owned: Record<string, number>;
  activeHousing: string | null;
  products: Record<string, number>;
  activeOrder: ActiveOrder | null;
  orderCooldownUntil: number;
  achievements: Record<string, number>;
  pendingEvent: PendingEvent | null;
  nextEventAt: number;
  eventLog: EventLogEntry[];
  boostUntil: number;
  boostMult: number;
  counters: Counters;
  seen: Record<string, boolean>;
  adCooldowns: Record<string, number>;
  iapOwned: Record<string, number>;
  iapTx: Record<string, string[]>;
  daily: Daily;
  prestige: Prestige;
}

export type ToastKind = 'good' | 'bad' | 'info' | 'event' | 'achievement';
export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  text?: string;
  icon?: string;
}

export type FxKind = 'loc' | 'crit' | 'token' | 'gpu' | 'rep' | 'bad' | 'xp';
