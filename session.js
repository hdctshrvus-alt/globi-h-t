import { create } from 'zustand';
import { api } from '../lib/api.js';
import { socket } from '../lib/socket.js';

export const useSession = create((set) => ({
  user: undefined, // undefined — ещё проверяем, null — не вошли
  async load() {
    try {
      const { user } = await api.get('/auth/me');
      set({ user });
      socket.connect();
    } catch {
      set({ user: null });
    }
  },
  async enter(mode, form) {
    const { user } = await api.post(`/auth/${mode}`, form);
    set({ user });
    socket.connect();
  },
  async update(patch) {
    const { user } = await api.patch('/users/me', patch);
    set({ user });
  },
  async logout() {
    await api.post('/auth/logout');
    socket.disconnect();
    location.href = '/';
  },
}));
