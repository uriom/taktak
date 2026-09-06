import { useEffect } from 'react';
import * as B from './balance';
import { cloneSave, serialize, SAVE_KEY } from './engine/save';
import { applyOffline } from './engine/tick';
import { storage } from './platform';
import { useGame } from './store';

/** Симуляция 10 Гц через rAF с накоплением, пауза в фоне, досчёт офлайна при возврате. */
export function useGameLoop() {
  useEffect(() => {
    let raf = 0, last = 0, acc = 0, lastSave = 0, stopped = false;
    const persist = () => { const st = useGame.getState(); if (st.ready) void storage.set(SAVE_KEY, serialize(st.save)); };

    const frame = (t: number) => {
      if (stopped) return;
      const prev = last || t;
      let dt = t - prev;
      last = t;
      if (dt > 2000) dt = B.TICK_MS;
      if (dt < 0) dt = 0;
      acc += dt;
      let n = 0;
      while (acc >= B.TICK_MS && n < 8) { acc -= B.TICK_MS; n += 1; useGame.getState().step(B.TICK_MS / 1000); }
      if (n >= 8) acc = 0;
      if (t - lastSave >= B.AUTOSAVE_MS) { lastSave = t; persist(); }
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!raf && !stopped) { last = 0; acc = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; persist(); };
    const onVis = () => {
      if (document.hidden) { stop(); return; }
      const st = useGame.getState();
      if (st.ready) {
        const s = cloneSave(st.save);
        const off = applyOffline(s, Date.now());
        useGame.setState(off.tokens > 1 && off.seconds >= B.OFFLINE_MIN_SECONDS ? { save: s, offlineReport: off } : { save: s });
      }
      start();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', stop);
    const unsub = useGame.subscribe((st) => { if (st.ready && !raf && !document.hidden) start(); });
    if (useGame.getState().ready && !document.hidden) start();
    return () => {
      stopped = true; stop(); unsub();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', stop);
    };
  }, []);
}
