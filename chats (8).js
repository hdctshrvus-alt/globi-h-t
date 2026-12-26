import { create } from 'zustand';
import { api } from '../lib/api.js';
import { socket } from '../lib/socket.js';
import { sfx } from '../lib/sound.js';
import { navigate } from '../lib/router.js';
import { preview } from '../lib/format.js';
import { useSession } from './session.js';
import { useUi, toastError } from './ui.js';

const typingTimers = new Map();
const me = () => useSession.getState().user?.id;

export const useChats = create((set, get) => ({
  chats: [],
  loaded: false,
  activeId: null,
  messages: {}, // chatId -> список
  more: {},
  typing: {}, // chatId -> { userId: kind }

  async load() {
    const { chats } = await api.get('/chats');
    set({ chats, loaded: true });
  },

  async open(chatId) {
    set({ activeId: chatId });
    if (!chatId) return;
    try {
      const { messages, more } = await api.get(`/chats/${chatId}/messages`);
      set((s) => ({ messages: { ...s.messages, [chatId]: messages }, more: { ...s.more, [chatId]: more } }));
      get().markRead(chatId);
    } catch (e) {
      toastError(e);
      navigate('/chats', { replace: true });
    }
  },

  async older(chatId) {
    const list = get().messages[chatId];
    if (!list?.length || !get().more[chatId]) return;
    set((s) => ({ more: { ...s.more, [chatId]: false } }));
    const { messages, more } = await api.get(`/chats/${chatId}/messages?before=${list[0].id}`);
    set((s) => ({
      messages: { ...s.messages, [chatId]: [...messages, ...s.messages[chatId]] },
      more: { ...s.more, [chatId]: more },
    }));
  },

  markRead(chatId) {
    const last = get().messages[chatId]?.at(-1);
    const chat = get().chats.find((c) => c.id === chatId);
    if (!last || document.hidden) return;
    if (chat && chat.members.find((m) => m.id === me())?.lastReadId >= last.id && !chat.unread) return;
    set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)) }));
    api.post(`/chats/${chatId}/read`, { messageId: last.id }).catch(() => {});
  },

  async send(chatId, payload) {
    try {
      const { message } = await api.post(`/chats/${chatId}/messages`, { clientId: crypto.randomUUID(), ...payload });
      sfx.send();
      get().receive(message);
      if (message.effect) useUi.getState().playEffect(message.effect);
      return true;
    } catch (e) {
      toastError(e);
      return false;
    }
  },

  receive(message) {
    const { activeId, chats, messages } = get();
    const list = messages[message.chatId];
    const fresh = !list?.some((m) => m.id === message.id);
    if (!chats.some((c) => c.id === message.chatId)) return get().load();
    const isMine = message.userId === me();
    const visible = activeId === message.chatId && !document.hidden;
    const alreadyCounted = chats.some((c) => c.lastMessage?.id >= message.id);

    set((s) => ({
      messages: list && fresh ? { ...s.messages, [message.chatId]: [...s.messages[message.chatId], message] } : s.messages,
      chats: s.chats
        .map((c) =>
          c.id === message.chatId && !alreadyCounted
            ? { ...c, lastMessage: message, updatedAt: message.createdAt, unread: isMine || visible ? 0 : c.unread + 1 }
            : c,
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    }));

    if (isMine || !fresh || alreadyCounted) return;
    get().setTyping(message.chatId, message.userId, null);
    if (message.type === 'nudge') {
      useUi.getState().doShake();
      sfx.nudge();
    } else if (message.type !== 'system' && message.type !== 'call') sfx.receive();
    if (visible) {
      if (message.effect) useUi.getState().playEffect(message.effect);
      get().markRead(message.chatId);
    } else {
      const chat = get().chats.find((c) => c.id === message.chatId);
      const from = chat?.members.find((m) => m.id === message.userId)?.name || 'Гам';
      useUi.getState().toast(`${from}: ${preview(message)}`);
      if (document.hidden && window.Notification?.permission === 'granted') {
        new Notification(from, { body: preview(message), icon: '/icon.svg' });
      }
    }
  },

  replace(message) {
    set((s) => ({
      messages: s.messages[message.chatId]
        ? { ...s.messages, [message.chatId]: s.messages[message.chatId].map((m) => (m.id === message.id ? message : m)) }
        : s.messages,
      chats: s.chats.map((c) => (c.lastMessage?.id === message.id ? { ...c, lastMessage: message } : c)),
    }));
  },

  setTyping(chatId, userId, kind) {
    const key = `${chatId}:${userId}`;
    clearTimeout(typingTimers.get(key));
    set((s) => {
      const chat = { ...s.typing[chatId] };
      if (kind) chat[userId] = kind;
      else delete chat[userId];
      return { typing: { ...s.typing, [chatId]: chat } };
    });
    if (kind) typingTimers.set(key, setTimeout(() => get().setTyping(chatId, userId, null), 3000));
  },

  patchUser(userId, patch) {
    set((s) => ({
      chats: s.chats.map((c) => ({ ...c, members: c.members.map((m) => (m.id === userId ? { ...m, ...patch } : m)) })),
    }));
  },

  async startDirect(userId) {
    try {
      const { chat } = await api.post('/chats', { type: 'direct', userId });
      await get().load();
      navigate(`/chats/${chat.id}`);
      return chat.id;
    } catch (e) {
      toastError(e);
    }
  },
}));

socket.on('message:new', (m) => useChats.getState().receive(m));
socket.on('message:update', (m) => useChats.getState().replace(m));
socket.on('typing', ({ chatId, userId, kind }) => useChats.getState().setTyping(chatId, userId, kind));
socket.on('presence', ({ userId, online, lastSeen }) => useChats.getState().patchUser(userId, { online, lastSeen }));
socket.on('user:update', (u) => useChats.getState().patchUser(u.id, u));
socket.on('chat:update', async () => {
  await useChats.getState().load();
  const { activeId, chats } = useChats.getState();
  if (activeId && !chats.some((c) => c.id === activeId)) navigate('/chats', { replace: true });
});
socket.on('read', ({ chatId, userId, messageId }) => {
  useChats.setState((s) => ({
    chats: s.chats.map((c) =>
      c.id === chatId
        ? { ...c, members: c.members.map((m) => (m.id === userId ? { ...m, lastReadId: messageId } : m)) }
        : c,
    ),
  }));
});
// После обрыва связи дочитываем пропущенное.
socket.io.on('reconnect', () => {
  const s = useChats.getState();
  s.load();
  if (s.activeId) s.open(s.activeId);
});
document.addEventListener('visibilitychange', () => {
  const { activeId, markRead } = useChats.getState();
  if (!document.hidden && activeId) markRead(activeId);
});

/** Название и собеседник чата с точки зрения текущего пользователя. */
export function chatFace(chat, userId) {
  if (chat.type === 'group') return { title: chat.title, peer: null };
  const peer = chat.members.find((m) => m.id !== userId) || chat.members[0];
  return { title: peer.id === userId ? 'Избранное' : peer.name, peer };
}
