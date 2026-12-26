import { Router } from 'express';
import { get, run } from '../db/index.js';
import { fail, str, int } from '../lib/http.js';
import { requireMember, memberIds } from '../services/chats.js';
import { serializeMessage } from '../services/messages.js';
import { emitToUsers } from '../realtime/bus.js';

export const messages = Router();

function load(req) {
  const m = get('SELECT * FROM messages WHERE id = ? AND deleted = 0', int(req.params.id));
  if (!m) fail(404, 'Сообщение не найдено');
  requireMember(m.chat_id, req.user.id);
  return m;
}

function publish(res, id) {
  const message = serializeMessage(get('SELECT * FROM messages WHERE id = ?', id));
  emitToUsers(memberIds(message.chatId), 'message:update', message);
  res.json({ message });
}

messages.patch('/:id', (req, res) => {
  const m = load(req);
  const text = str(req.body.text);
  if (m.user_id !== req.user.id || m.type !== 'text' || !text) fail(403, 'Это сообщение нельзя изменить');
  run('UPDATE messages SET text = ?, edited_at = ? WHERE id = ?', text, Date.now(), m.id);
  publish(res, m.id);
});

messages.delete('/:id', (req, res) => {
  const m = load(req);
  if (m.user_id !== req.user.id) fail(403, 'Удалить можно только своё сообщение');
  run("UPDATE messages SET deleted = 1, text = '', data = '{}' WHERE id = ?", m.id);
  publish(res, m.id);
});

messages.post('/:id/react', (req, res) => {
  const m = load(req);
  const emoji = str(req.body.emoji, 8);
  if (!emoji) fail(400, 'Нет реакции');
  const current = get('SELECT emoji FROM reactions WHERE message_id = ? AND user_id = ?', m.id, req.user.id);
  run('DELETE FROM reactions WHERE message_id = ? AND user_id = ?', m.id, req.user.id);
  if (current?.emoji !== emoji) run('INSERT INTO reactions VALUES (?, ?, ?)', m.id, req.user.id, emoji);
  publish(res, m.id);
});

messages.post('/:id/vote', (req, res) => {
  const m = load(req);
  const option = int(req.body.option);
  if (m.type !== 'poll' || option < 0 || option >= JSON.parse(m.data).options.length) fail(400, 'Нет такого варианта');
  run('INSERT OR REPLACE INTO poll_votes VALUES (?, ?, ?)', m.id, req.user.id, option);
  publish(res, m.id);
});
