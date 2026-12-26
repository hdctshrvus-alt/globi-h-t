import { get, all, run, insert } from '../db/index.js';
import { fail } from '../lib/http.js';
import { publicUser } from './users.js';
import { serializeMessage } from './messages.js';

export const memberIds = (chatId) =>
  all('SELECT user_id FROM members WHERE chat_id = ?', chatId).map((r) => r.user_id);

export function requireMember(chatId, userId) {
  const chat = get(
    `SELECT c.* FROM chats c JOIN members m ON m.chat_id = c.id
     WHERE c.id = ? AND m.user_id = ?`,
    chatId,
    userId,
  );
  if (!chat) fail(404, 'Чат не найден');
  return chat;
}

export function serializeChat(chat, userId) {
  const members = all(
    `SELECT u.*, m.last_read_id FROM members m JOIN users u ON u.id = m.user_id WHERE m.chat_id = ?`,
    chat.id,
  );
  const mine = members.find((m) => m.id === userId);
  const last = get('SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 1', chat.id);
  const unread = get(
    'SELECT COUNT(*) AS n FROM messages WHERE chat_id = ? AND id > ? AND user_id != ? AND deleted = 0',
    chat.id,
    mine?.last_read_id || 0,
    userId,
  ).n;
  return {
    id: chat.id,
    type: chat.type,
    title: chat.title,
    theme: chat.theme,
    updatedAt: chat.updated_at,
    members: members.map((m) => ({ ...publicUser(m), lastReadId: m.last_read_id })),
    lastMessage: last ? serializeMessage(last) : null,
    unread,
  };
}

export function findOrCreateDirect(a, b) {
  const key = [a, b].sort((x, y) => x - y).join(':');
  const found = get('SELECT * FROM chats WHERE direct_key = ?', key);
  if (found) return found;
  const now = Date.now();
  const id = insert(
    `INSERT INTO chats (type, direct_key, created_by, created_at, updated_at) VALUES ('direct', ?, ?, ?, ?)`,
    key,
    a,
    now,
    now,
  );
  for (const uid of new Set([a, b])) run('INSERT INTO members (chat_id, user_id) VALUES (?, ?)', id, uid);
  return get('SELECT * FROM chats WHERE id = ?', id);
}
