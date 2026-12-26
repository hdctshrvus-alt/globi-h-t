import { all, get } from '../db/index.js';
import { memberIds, requireMember } from '../services/chats.js';
import { createMessage } from '../services/messages.js';
import { emitToUsers } from './bus.js';
import { publicUser } from '../services/users.js';

const MAX_PEERS = 6; // mesh: каждый соединяется с каждым
const RING_MS = 45_000;
const calls = new Map(); // chatId -> { peers: Map<socketId, userId>, startedBy, video, answeredAt, timer }

const room = (chatId) => `call:${chatId}`;

function ringPayload(chatId, call) {
  const chat = get('SELECT type, title FROM chats WHERE id = ?', chatId);
  const from = publicUser(get('SELECT * FROM users WHERE id = ?', call.startedBy));
  return { chatId, video: call.video, from, title: chat.type === 'group' ? chat.title : from.name };
}

function finish(io, chatId) {
  const call = calls.get(chatId);
  if (!call) return;
  clearTimeout(call.timer);
  calls.delete(chatId);
  emitToUsers(memberIds(chatId), 'call:ended', { chatId });
  for (const id of call.peers.keys()) io.sockets.sockets.get(id)?.leave(room(chatId));
  const duration = call.answeredAt ? Math.round((Date.now() - call.answeredAt) / 1000) : 0;
  createMessage({
    chatId,
    userId: call.startedBy,
    type: 'call',
    data: { video: call.video, duration, missed: !call.answeredAt },
  });
}

function leave(io, socket, chatId) {
  const call = calls.get(chatId);
  if (!call || !call.peers.delete(socket.id)) return;
  socket.leave(room(chatId));
  socket.to(room(chatId)).emit('call:peer-left', { chatId, socketId: socket.id });
  const chat = get('SELECT type FROM chats WHERE id = ?', chatId);
  if (call.peers.size === 0 || (chat.type === 'direct' && call.peers.size < 2)) finish(io, chatId);
}

export function bindCalls(io, socket) {
  const userId = socket.data.userId;

  // Если пользователь открыл приложение во время звонка, показываем входящий.
  for (const { chat_id } of all('SELECT chat_id FROM members WHERE user_id = ?', userId)) {
    const call = calls.get(chat_id);
    if (call && ![...call.peers.values()].includes(userId)) socket.emit('call:ring', ringPayload(chat_id, call));
  }

  socket.on('call:join', ({ chatId, video, answer } = {}, ack) => {
    if (typeof ack !== 'function') return;
    try {
      requireMember(chatId, userId);
      let call = calls.get(chatId);
      const isNew = !call;
      if (isNew && answer) return ack({ error: 'Звонок уже завершён' });
      if (isNew) {
        call = { peers: new Map(), startedBy: userId, video: !!video, answeredAt: 0 };
        call.timer = setTimeout(() => {
          if (!call.answeredAt) finish(io, chatId);
        }, RING_MS);
        calls.set(chatId, call);
      }
      if (call.peers.size >= MAX_PEERS) return ack({ error: 'В звонке уже максимум участников' });

      const peers = [...call.peers].map(([socketId, uid]) => ({ socketId, userId: uid }));
      call.peers.set(socket.id, userId);
      socket.join(room(chatId));
      if (!call.answeredAt && new Set(call.peers.values()).size > 1) call.answeredAt = Date.now();

      if (isNew) emitToUsers(memberIds(chatId).filter((id) => id !== userId), 'call:ring', ringPayload(chatId, call));
      socket.to(`u:${userId}`).emit('call:answered', { chatId });
      socket.to(room(chatId)).emit('call:peer-joined', { chatId, socketId: socket.id, userId });
      ack({ peers, video: call.video });
    } catch (e) {
      ack({ error: e.message });
    }
  });

  socket.on('call:signal', ({ chatId, to, data } = {}) => {
    const call = calls.get(chatId);
    if (!call?.peers.has(socket.id) || !call.peers.has(to)) return;
    io.to(to).emit('call:signal', { chatId, from: socket.id, userId, data });
  });

  socket.on('call:media', ({ chatId, muted, camOff, sharing } = {}) => {
    if (!calls.get(chatId)?.peers.has(socket.id)) return;
    socket.to(room(chatId)).emit('call:media', { socketId: socket.id, muted: !!muted, camOff: !!camOff, sharing: !!sharing });
  });

  socket.on('call:leave', ({ chatId } = {}) => leave(io, socket, chatId));

  socket.on('call:decline', ({ chatId } = {}) => {
    const call = calls.get(chatId);
    if (!call) return;
    try {
      const chat = requireMember(chatId, userId);
      emitToUsers([userId], 'call:answered', { chatId }); // погасить звонок на других вкладках
      if (chat.type === 'direct') finish(io, chatId);
    } catch {
      /* чужой чат: игнорируем */
    }
  });

  socket.on('disconnect', () => {
    for (const [chatId, call] of calls) if (call.peers.has(socket.id)) leave(io, socket, chatId);
  });
}
