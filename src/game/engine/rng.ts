export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const freshSeed = () => (Date.now() ^ Math.floor(Math.random() * 4294967295)) >>> 0;
export const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
export const chance = (rng: Rng, p: number) => rng() < p;

export function weighted<T>(rng: Rng, arr: T[], w: (x: T) => number): T {
  if (arr.length === 0) throw new Error('weighted: пустой массив');
  let total = 0;
  for (const x of arr) total += Math.max(0, w(x));
  if (total <= 0) return arr[0];
  let r = rng() * total;
  for (const x of arr) { r -= Math.max(0, w(x)); if (r <= 0) return x; }
  return arr[arr.length - 1];
}
