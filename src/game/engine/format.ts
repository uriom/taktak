const cache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number) {
  const k = `${min}:${max}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: min, maximumFractionDigits: max }); cache.set(k, f); }
  return f;
}
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function fmt(v: number) {
  const n = Number.isFinite(v) ? v : 0;
  const a = Math.abs(n);
  if (a < 1000) return a < 10 && !Number.isInteger(n) ? nf(1, 1).format(n) : nf(0, 0).format(n);
  let e = Math.floor(Math.log10(a) / 3);
  if (e >= SUFFIX.length) e = SUFFIX.length - 1;
  const m = n / Math.pow(1000, e);
  const d = Math.abs(m) < 10 ? 2 : Math.abs(m) < 100 ? 1 : 0;
  return `${nf(d, d).format(m)}${SUFFIX[e] ?? ''}`;
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(Math.round(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export function fmtDur(sec: number) {
  const t = Math.max(0, Math.ceil(sec));
  if (t < 60) return `${t} с`;
  const m = Math.floor(t / 60), s = t % 60;
  if (m < 60) return s === 0 ? `${m} мин` : `${m} мин ${s} с`;
  const h = Math.floor(m / 60), mm = m % 60;
  return mm === 0 ? `${h} ч` : `${h} ч ${mm} мин`;
}

export const fmtPct = (v: number, d = 0) => `${nf(d, d).format((Number.isFinite(v) ? v : 0) * 100)}%`;
export const fmtFixed = (v: number, d = 2) => nf(d, d).format(v);

export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 60) return 'только что';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} ${plural(m, 'минуту', 'минуты', 'минут')} назад`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${plural(h, 'час', 'часа', 'часов')} назад`;
  const d = Math.floor(h / 24);
  return `${d} ${plural(d, 'день', 'дня', 'дней')} назад`;
}

export function fmtDateTime(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
