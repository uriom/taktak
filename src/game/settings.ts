import { create } from 'zustand';
import { storage } from './platform';

const KEY = 'vibecoder.settings.v1';

interface SettingsState {
  loaded: boolean;
  sound: boolean;
  music: boolean;
  haptics: boolean;
  load: () => Promise<void>;
  update: (p: Partial<Pick<SettingsState, 'sound' | 'music' | 'haptics'>>) => void;
}

export const useSettings = create<SettingsState>((set, get) => ({
  loaded: false,
  sound: true,
  music: false,
  haptics: true,
  load: async () => {
    const raw = await storage.get(KEY);
    if (raw) {
      try {
        const r = JSON.parse(raw);
        set({ loaded: true, sound: r.sound !== false, music: r.music === true, haptics: r.haptics !== false });
        return;
      } catch { /* ignore */ }
    }
    set({ loaded: true });
  },
  update: (p) => {
    set(p);
    const { sound, music, haptics } = get();
    void storage.set(KEY, JSON.stringify({ sound, music, haptics }));
  },
}));
