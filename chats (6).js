import { Router } from 'express';
import { all, get, run, insert } from '../db/index.js';
import { fail, str, int, limiter } from '../lib/http.js';
import { requireMember, serializeChat, findOrCreateDirect, memberIds } from '../services/chats.js';
import { createMessage, serializeMessage } from '../services/messages.js';
import { emitToUsers } from '../realtime/bus.js';

export const chats = Router();
const limit = limiter(120, 60_000);
const THEMES = ['blue', 'coral', 'mint', 'lemon', 'grape', 'night'];

const userExists = (id) => !!get('SELECT 1 FROM users WHERE id = ?', id);
const announce = (chatId) => emitToUsers(memberIds(chatId), 'chat:update', { chatId });

chats.get('/', (req, res) => {
  const rows = all(
    `SELECT c.* FROM chats c JOIN members m ON m.chat_id = c.id WHERE m.user_id = ? ORDER BY c.updated_at DESC`,
    req.user.id,
  );
  res.json({ chats: rows.map((c) => serializeChat(c, req.user.id)) });
});

chats.post('/', (req, res) => {
  const me = req.user.id;
  if (req.body.type === 'direct') {
    const other = int(req.body.userId);
    if (!userExists(other)) fail(404, 'Пользователь не найден');
    const chat = findOrCreateDirect(me, other);
    announce(chat.id);
    return res.json({ chat: serializeChat(chat, me) });
  }
  const title = str(req.body.title, 60);
  const ids = [...new Set((Array.isArray(req.body.memberIds) ? req.body.memberIds : []).map(int))]
    .filter((id) => id !== me && userExists(id))
    .slice(0, 100);
  if (!title || !ids.length) fail(400, 'Назовите группу и выберите участников');
  const now = Date.now();
  const id = insert(
    `INSERT INTO chats (type, title, created_by, created_at, updated_at) VALUES ('group', ?, ?, ?, ?)`,
    title, me, now, now,
  );
  for (const uid of [me, ...ids]) run('INSERT INTO members (chat_id, user_id) VALUES (?, ?)', id, uid);
  createMessage({ chatId: id, userId: me, type: 'system', data: { event: 'created' } });
  announce(id);
  res.status(201).json({ chat: serializeChat(get('SELECT * FROM chats WHERE id = ?', id), me) });
});

chats.patch('/:id', (req, res) => {
  const chat = requireMember(int(req.params.id), req.user.id);
  const theme = THEMES.includes(req.body.theme) ? req.body.theme : chat.theme;
  const title = chat.type === 'group' ? str(req.body.title, 60) || chat.title : chat.title;
  run('UPDATE chats SET theme = ?, title = ? WHERE id = ?', theme, title, chat.id);
  announce(chat.id);
  res.json({ ok: true });
});

chats.post('/:id/members', (req, res) => {
  const chat = requireMember(int(req.params.id), req.user.id);
  if (chat.type !== 'group') fail(400, 'Добавлять людей можно только в группу');
  for (const uid of (req.body.userIds || []).map(int).filter(userExists).slice(0, 50)) {
    if (run('INSERT OR IGNORE INTO members (chat_id, user_id) VALUES (?, ?)', chat.id, uid).changes) {
      createMessage({ chatId: chat.id, userId: uid, type: 'system', data: { event: 'joined' } });
    }
  }
  announce(chat.id);
  res.json({ ok: true });
});

chats.delete('/:id/members/me', (req, res) => {
  const chat = requireMember(int(req.params.id), req.user.id);
  if (chat.type !== 'group') fail(400, 'Выйти можно только из группы');
  createMessage({ chatId: chat.id, userId: req.user.id, type: 'system', data: { event: 'left' } });
  run('DELETE FROM members WHERE chat_id = ? AND user_id = ?', chat.id, req.user.id);
  announce(chat.id);
  emitToUsers([req.user.id], 'chat:update', { chatId: chat.id });
  res.json({ ok: true });
});

chats.get('/:id/messages', (req, res) => {
  const chat = requireMember(int(req.params.id), req.user.id);
  const before = int(req.query.before) || Number.MAX_SAFE_INTEGER;
  const rows = all('SELECT * FROM messages WHERE chat_id = ? AND id < ? ORDER BY id DESC LIMIT 50', chat.id, before);
  res.json({ messages: rows.reverse().map(serializeMessage), more: rows.length === 50 });
});

chats.post('/:id/messages', (req, res) => {
  limit(req.user.id);
  const chat = requireMember(int(req.params.id), req.user.id);
  const { type, text, data, replyTo, effect, clientId } = req.body;
  if (type === 'call' || type === 'system') fail(400, 'Неизвестный тип сообщения');
  const message = createMessage({
    chatId: chat.id, userId: req.user.id, type, text, data, replyTo: int(replyTo), effect, clientId,
  });
  res.status(201).json({ message });
});

chats.post('/:id/read', (req, res) => {
  const chat = requireMember(int(req.params.id), req.user.id);
  const messageId = int(req.body.messageId);
  const changed = run(
    'UPDATE members SET last_read_id = ? WHERE chat_id = ? AND user_id = ? AND last_read_id < ?',
    messageId, chat.id, req.user.id, messageId,
  ).changes;
  if (changed) emitToUsers(memberIds(chat.id), 'read', { chatId: chat.id, userId: req.user.id, messageId });
  res.json({ ok: true });
});
