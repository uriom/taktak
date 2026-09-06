import type { FxKind } from './types';

export interface FxPayload { text: string; kind: FxKind; x?: number; y?: number }
type Listener = (p: FxPayload) => void;
const listeners = new Set<Listener>();

export function onFx(l: Listener) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Плавающие числа идут мимо React: слушатель пишет прямо в DOM-пул. */
export function spawnFx(text: string, kind: FxKind, x?: number, y?: number) {
  const p = { text, kind, x, y };
  for (const l of listeners) l(p);
}
