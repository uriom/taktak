/**
 * Состояние клона. Всё, что на реальном Куфаре живёт на сервере,
 * здесь хранится в localStorage — это позволяет пройти все сценарии без бэкенда.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Ad, Dialog, User } from '../types';
import { DEMO_ADS } from '../data/demoAds';
import { generateAdId } from '../lib/id';

/* ---------------- Авторизация ---------------- */
interface AuthState {
  user: User | null;
  registeredEmail: string | null;
  pendingCode: string | null;
  register: (email: string, name: string, type: 'private' | 'business') => void;
  verifyEmail: (code: string) => boolean;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  update: (patch: Partial<User>) => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      registeredEmail: null,
      pendingCode: null,
      register: (email, name, type) => {
        const code = '1234';
        set({
          registeredEmail: email,
          pendingCode: code,
          user: {
            id: 'u-' + Date.now(),
            email,
            name: name || email.split('@')[0],
            phone: '',
            type,
            emailVerified: false,
            phoneVerified: false,
            twoFactor: false,
            since: new Date().toISOString(),
          },
        });
      },
      verifyEmail: (code) => {
        if (code !== get().pendingCode) return false;
        const user = get().user;
        if (!user) return false;
        set({ user: { ...user, emailVerified: true }, pendingCode: null });
        return true;
      },
      login: (email) => {
        const current = get().user;
        if (current && current.email === email && current.emailVerified) return true;
        if (!current || current.email !== email) {
          // Демо-вход: создаём подтверждённый профиль на лету.
          set({
            user: {
              id: 'u-' + Date.now(),
              email,
              name: email.split('@')[0],
              phone: '+375 (29) 000-00-00',
              type: 'private',
              emailVerified: true,
              phoneVerified: true,
              twoFactor: false,
              since: new Date().toISOString(),
            },
          });
        } else {
          set({ user: { ...current, emailVerified: true } });
        }
        return true;
      },
      logout: () => set({ user: null }),
      update: (patch) => {
        const user = get().user;
        if (user) set({ user: { ...user, ...patch } });
      },
    }),
    { name: 'kufar.auth' },
  ),
);

/* ---------------- Избранное ---------------- */
interface FavoritesState {
  ids: number[];
  toggle: (id: number) => void;
  has: (id: number) => boolean;
}

export const useFavorites = create<FavoritesState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set({ ids: get().ids.includes(id) ? get().ids.filter((x) => x !== id) : [id, ...get().ids] }),
      has: (id) => get().ids.includes(id),
    }),
    { name: 'kufar.favorites' },
  ),
);

/* ---------------- Мои объявления ---------------- */
interface MyAdsState {
  ads: Ad[];
  add: (draft: Omit<Ad, 'id' | 'publishedAt' | 'views' | 'status' | 'isMine'>) => number;
  setStatus: (id: number, status: Ad['status'], reason?: string) => void;
  update: (id: number, patch: Partial<Ad>) => void;
  remove: (id: number) => void;
}

export const useMyAds = create<MyAdsState>()(
  persist(
    (set, get) => ({
      ads: [],
      add: (draft) => {
        const id = generateAdId();
        const ad: Ad = {
          ...draft,
          id,
          publishedAt: new Date().toISOString(),
          views: 0,
          status: 'moderation',
          isMine: true,
        };
        set({ ads: [ad, ...get().ads] });
        return id;
      },
      setStatus: (id, status, reason) =>
        set({ ads: get().ads.map((a) => (a.id === id ? { ...a, status, rejectionReason: reason } : a)) }),
      update: (id, patch) =>
        set({ ads: get().ads.map((a) => (a.id === id ? { ...a, ...patch } : a)) }),
      remove: (id) => set({ ads: get().ads.filter((a) => a.id !== id) }),
    }),
    { name: 'kufar.myads' },
  ),
);

/* ---------------- Кошелёк (куфы) ---------------- */
interface WalletState {
  kufy: number;
  topUp: (n: number) => void;
  spend: (n: number) => boolean;
  history: { at: string; text: string; amount: number }[];
}

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      kufy: 0,
      history: [],
      topUp: (n) =>
        set({
          kufy: get().kufy + n,
          history: [{ at: new Date().toISOString(), text: 'Пополнение кошелька', amount: n }, ...get().history],
        }),
      spend: (n) => {
        if (get().kufy < n) return false;
        set({
          kufy: get().kufy - n,
          history: [{ at: new Date().toISOString(), text: 'Услуга продвижения', amount: -n }, ...get().history],
        });
        return true;
      },
    }),
    { name: 'kufar.wallet' },
  ),
);

/* ---------------- Сообщения ---------------- */
const firstDialogAd = DEMO_ADS[0];

interface MessagesState {
  dialogs: Dialog[];
  send: (dialogId: string, text: string) => void;
  markRead: (dialogId: string) => void;
  startDialog: (adId: number, name: string, text: string) => string;
}

export const useMessages = create<MessagesState>()(
  persist(
    (set, get) => ({
      dialogs: [
        {
          id: 'd-1',
          adId: firstDialogAd.id,
          name: 'Влад',
          unread: 1,
          messages: [
            { id: 'm-1', from: 'them', text: 'Здравствуйте! Товар ещё актуален?', at: new Date(Date.now() - 3_600_000).toISOString() },
            { id: 'm-2', from: 'me', text: 'Добрый день, да, актуален.', at: new Date(Date.now() - 3_400_000).toISOString() },
            { id: 'm-3', from: 'them', text: 'Подскажите, возможен торг?', at: new Date(Date.now() - 1_800_000).toISOString() },
          ],
        },
      ],
      send: (dialogId, text) =>
        set({
          dialogs: get().dialogs.map((d) =>
            d.id === dialogId
              ? {
                  ...d,
                  messages: [...d.messages, { id: 'm-' + Date.now(), from: 'me', text, at: new Date().toISOString() }],
                }
              : d,
          ),
        }),
      markRead: (dialogId) =>
        set({ dialogs: get().dialogs.map((d) => (d.id === dialogId ? { ...d, unread: 0 } : d)) }),
      startDialog: (adId, name, text) => {
        const id = 'd-' + Date.now();
        set({
          dialogs: [
            {
              id,
              adId,
              name,
              unread: 0,
              messages: [{ id: 'm-' + Date.now(), from: 'me', text, at: new Date().toISOString() }],
            },
            ...get().dialogs,
          ],
        });
        return id;
      },
    }),
    { name: 'kufar.messages' },
  ),
);

/* ---------------- Тосты ---------------- */
interface ToastState {
  items: { id: number; text: string; kind: 'success' | 'error' | 'info' }[];
  push: (text: string, kind?: 'success' | 'error' | 'info') => void;
}

export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  push: (text, kind = 'info') => {
    const id = Date.now() + Math.random();
    set({ items: [...get().items, { id, text, kind }] });
    setTimeout(() => set({ items: get().items.filter((t) => t.id !== id) }), 3200);
  },
}));
