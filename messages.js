import { get, all, run, insert } from '../db/index.js';
import { fail, str, isUpload } from '../lib/http.js';
import { emitToUsers } from '../realtime/bus.js';

const AUDIO = ['weba', 'ogg', 'm4a', 'mp3', 'wav', 'webm', 'mp4'];
const VIDEO = ['webm', 'mp4', 'mov'];
const IMAGE = ['jpg', 'png', 'webp', 'gif'];
const EFFECTS = ['confetti', 'hearts', 'slam'];

const clampNum = (v, min, max) => Math.min(max, Math.max(min, Number(v) || 0));
const peaks = (list) => (Array.isArray(list) ? list.slice(0, 64).map((n) => clampNum(n, 0, 1)) : []);

/** Проверяет содержимое сообщения по его типу и оставляет только разрешённые поля. */
function clean(type, text, data = {}) {
  switch (type) {
    case 'text':
      if (!text) fail(400, 'Пустое сообщение');
      return {};
    case 'voice':
      if (!isUpload(data.url, AUDIO)) fail(400, 'Нет записи голоса');
      return { url: data.url, duration: clampNum(data.duration, 0, 3600), peaks: peaks(data.peaks) };
    case 'circle':
      if (!isUpload(data.url, VIDEO)) fail(400, 'Нет видео');
      return { url: data.url, duration: clampNum(data.duration, 0, 120) };
    case 'image':
    case 'doodle':
      if (!isUpload(data.url, IMAGE)) fail(400, 'Нужна картинка');
      return { url: data.url };
    case 'video':
      if (!isUpload(data.url, VIDEO)) fail(400, 'Нужно видео');
      return { url: data.url };
    case 'file':
      if (!isUpload(data.url)) fail(400, 'Нет файла');
      return { url: data.url, name: str(data.name, 180) || 'файл', size: clampNum(data.size, 0, 1e9) };
    case 'sticker': {
      if (isUpload(data.url, IMAGE)) return { url: data.url };
      if (!/^[a-z]+:[a-z]+$/.test(data.sticker || '')) fail(400, 'Неизвестный стикер');
      return { sticker: data.sticker };
    }
    case 'poll': {
      const options = (Array.isArray(data.options) ? data.options : []).map((o) => str(o, 100)).filter(Boolean);
      if (!text || options.length < 2) fail(400, 'Нужен вопрос и минимум два варианта');
      return { options: options.slice(0, 8) };
    }
    case 'nudge':
      return {};
    default:
      fail(400, 'Неизвестный тип сообщения');
  }
}

export function serializeMessage(m) {
  const base = {
    id: m.id,
    chatId: m.chat_id,
    userId: m.user_id,
    type: m.type,
    createdAt: m.created_at,
    deleted: !!m.deleted,
    clientId: m.client_id,
  };
  if (m.deleted) return { ...base, text: '', data: {}, reactions: [] };
  const reactions = all('SELECT user_id AS userId, emoji FROM reactions WHERE message_id = ?', m.id);
  let reply = null;
  if (m.reply_to) {
    const r = get('SELECT id, user_id, type, text, deleted FROM messages WHERE id = ?', m.reply_to);
    if (r) reply = { id: r.id, userId: r.user_id, type: r.type, text: r.deleted ? '' : r.text.slice(0, 140), deleted: !!r.deleted };
  }
  const data = JSON.parse(m.data);
  if (m.type === 'poll') {
    data.votes = all('SELECT user_id AS userId, option FROM poll_votes WHERE message_id = ?', m.id);
  }
  return { ...base, text: m.text, data, reply, reactions, effect: m.effect, editedAt: m.edited_at };
}

/** Единая точка создания сообщений: и из API, и из журнала звонков. */
export function createMessage({ chatId, userId, type, text = '', data, replyTo, effect, clientId }) {
  const body = str(text);
  const safe = type === 'call' || type === 'system' ? data : clean(type, body, data);
  const reply = replyTo ? get('SELECT id FROM messages WHERE id = ? AND chat_id = ?', replyTo, chatId) : null;
  const now = Date.now();
  const id = insert(
    `INSERT INTO messages (chat_id, user_id, type, text, data, reply_to, effect, client_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    chatId,
    userId,
    type,
    body,
    JSON.stringify(safe || {}),
    reply?.id ?? null,
    EFFECTS.includes(effect) ? effect : null,
    str(clientId, 40) || null,
    now,
  );
  run('UPDATE chats SET updated_at = ? WHERE id = ?', now, chatId);
  run('UPDATE members SET last_read_id = ? WHERE chat_id = ? AND user_id = ?', id, chatId, userId);
  const message = serializeMessage(get('SELECT * FROM messages WHERE id = ?', id));
  const ids = all('SELECT user_id FROM members WHERE chat_id = ?', chatId).map((r) => r.user_id);
  emitToUsers(ids, 'message:new', message);
  return message;
}
