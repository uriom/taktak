/**
 * Тонкий слой над Capacitor. Плагины берутся из window.Capacitor.Plugins в рантайме,
 * поэтому веб-сборка не тянет нативные пакеты, а в приложении из стора всё работает.
 */
type AnyPlugin = Record<string, (...a: any[]) => any>;

interface Cap {
  getPlatform?: () => string;
  isNativePlatform?: () => boolean;
  Plugins?: Record<string, AnyPlugin | undefined>;
}
const cap = (): Cap | null => (typeof window !== 'undefined' ? ((window as any).Capacitor as Cap | undefined) ?? null : null);

export const isNative = () => {
  const c = cap();
  if (!c) return false;
  const p = c.getPlatform?.() ?? 'web';
  return p === 'android' || p === 'ios';
};
export const platform = () => cap()?.getPlatform?.() ?? 'web';
const plugin = (name: string): AnyPlugin | null => cap()?.Plugins?.[name] ?? null;

// ── Хранилище ──────────────────────────────────────────────────────
let memory: Record<string, string> = {};
export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      const p = isNative() ? plugin('Preferences') : null;
      if (p) return (await p.get({ key }))?.value ?? null;
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
    } catch { /* ignore */ }
    return memory[key] ?? null;
  },
  async set(key: string, value: string) {
    memory[key] = value;
    try {
      const p = isNative() ? plugin('Preferences') : null;
      if (p) { await p.set({ key, value }); return; }
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch { /* ignore */ }
  },
  async remove(key: string) {
    delete memory[key];
    try {
      const p = isNative() ? plugin('Preferences') : null;
      if (p) { await p.remove({ key }); return; }
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch { /* ignore */ }
  },
};

// ── Вибрация ───────────────────────────────────────────────────────
export function haptic(style: 'light' | 'medium' | 'heavy' = 'light') {
  try {
    const h = plugin('Haptics');
    if (h && isNative()) {
      const map = { light: 'LIGHT', medium: 'MEDIUM', heavy: 'HEAVY' } as const;
      const r = h.impact({ style: map[style] });
      if (r && typeof r.catch === 'function') r.catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(style === 'heavy' ? 24 : style === 'medium' ? 14 : 8);
  } catch { /* ignore */ }
}

// ── Реклама (AdMob rewarded) ───────────────────────────────────────
const TEST_IDS = { android: 'ca-app-pub-3940256099942544/5224354917', ios: 'ca-app-pub-3940256099942544/1712485313' };
let adsReady = false;
export async function initAds() {
  const a = plugin('AdMob');
  if (!a || !isNative()) return;
  try { await a.initialize({ initializeForTesting: true }); adsReady = true; } catch { adsReady = false; }
}
/** В вебе рекламы нет — награда выдаётся сразу (режим тестирования). */
export const adsAreMocked = () => !adsReady;
export async function showRewarded(): Promise<boolean> {
  if (adsAreMocked()) return true;
  const a = plugin('AdMob');
  if (!a) return false;
  let rewarded = false;
  try {
    const l = await a.addListener('onRewardedVideoAdReward', () => { rewarded = true; });
    await a.prepareRewardVideoAd({ adId: platform() === 'ios' ? TEST_IDS.ios : TEST_IDS.android });
    await a.showRewardVideoAd();
    if (l && typeof l.remove === 'function') await l.remove();
  } catch { return false; }
  return rewarded;
}

// ── Покупки (RevenueCat / Purchases) ───────────────────────────────
export async function purchase(productId: string): Promise<{ ok: true; txId: string } | { ok: false; reason: 'native-only' | 'not-configured' | 'cancelled' | 'failed' }> {
  if (!isNative()) return { ok: false, reason: 'native-only' };
  const p = plugin('Purchases');
  if (!p) return { ok: false, reason: 'not-configured' };
  try {
    const r = await p.purchaseProduct({ product: productId });
    return { ok: true, txId: r?.data?.transactionIdentifier ?? `${productId}-${Date.now()}` };
  } catch (e) {
    return { ok: false, reason: String(e instanceof Error ? e.message : e).toLowerCase().includes('cancel') ? 'cancelled' : 'failed' };
  }
}
export async function restorePurchasesNative(): Promise<{ productId: string; txId: string }[]> {
  const p = isNative() ? plugin('Purchases') : null;
  if (!p) return [];
  try {
    const info = await p.getCustomerInfo();
    const list = info?.data?.nonSubscriptionTransactions ?? [];
    return list.filter((t: any) => t?.productIdentifier && t?.transactionIdentifier).map((t: any) => ({ productId: t.productIdentifier, txId: t.transactionIdentifier }));
  } catch { return []; }
}

export function resetMemoryStorage() { memory = {}; }
