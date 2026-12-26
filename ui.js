import { create } from 'zustand';

const read = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* приватный режим */
  }
};

const theme = read('gam:theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;

let toastId = 0;

export const useUi = create((set, get) => ({
  theme,
  sounds: read('gam:sounds', 'on') === 'on',
  toasts: [],
  shake: 0,
  effect: null,
  lightbox: null,
  story: null,
  toggleTheme() {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    save('gam:theme', next);
    set({ theme: next });
  },
  toggleSounds() {
    const sounds = !get().sounds;
    save('gam:sounds', sounds ? 'on' : 'off');
    set({ sounds });
  },
  toast(text) {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-2), { id, text }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3500);
  },
  playEffect(kind) {
    set({ effect: { kind, key: Date.now() } });
  },
  doShake() {
    set({ shake: Date.now() });
    navigator.vibrate?.([80, 40, 80, 40, 120]);
  },
}));

export const toastError = (e) => useUi.getState().toast(e.message || String(e));
