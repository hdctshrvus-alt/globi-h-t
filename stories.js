import { Router } from 'express';
import { all, get, run, insert } from '../db/index.js';
import { fail, str, int, isUpload } from '../lib/http.js';
import { publicUser } from '../services/users.js';
import { broadcast } from '../realtime/bus.js';

export const stories = Router();
const DAY = 86_400_000;
const BGS = ['blue', 'coral', 'mint', 'lemon', 'grape', 'night'];

stories.get('/', (req, res) => {
  const rows = all('SELECT * FROM stories WHERE created_at > ? ORDER BY id', Date.now() - DAY);
  const groups = new Map();
  for (const s of rows) {
    if (!groups.has(s.user_id)) {
      groups.set(s.user_id, { user: publicUser(get('SELECT * FROM users WHERE id = ?', s.user_id)), items: [] });
    }
    groups.get(s.user_id).items.push({
      id: s.id,
      media: s.media,
      text: s.text,
      bg: s.bg,
      createdAt: s.created_at,
      seen: s.user_id === req.user.id || !!get('SELECT 1 FROM story_views WHERE story_id = ? AND user_id = ?', s.id, req.user.id),
      views: s.user_id === req.user.id ? get('SELECT COUNT(*) AS n FROM story_views WHERE story_id = ?', s.id).n : undefined,
    });
  }
  res.json({ groups: [...groups.values()] });
});

stories.post('/', (req, res) => {
  const media = isUpload(req.body.media, ['jpg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mov']) ? req.body.media : null;
  const text = str(req.body.text, 280);
  if (!media && !text) fail(400, 'Добавьте фото, видео или текст');
  const bg = BGS.includes(req.body.bg) ? req.body.bg : 'blue';
  insert('INSERT INTO stories (user_id, media, text, bg, created_at) VALUES (?, ?, ?, ?, ?)', req.user.id, media, text, bg, Date.now());
  broadcast('story:new', { userId: req.user.id });
  res.status(201).json({ ok: true });
});

stories.post('/:id/view', (req, res) => {
  const s = get('SELECT * FROM stories WHERE id = ?', int(req.params.id));
  if (s && s.user_id !== req.user.id) run('INSERT OR IGNORE INTO story_views VALUES (?, ?)', s.id, req.user.id);
  res.json({ ok: true });
});

stories.delete('/:id', (req, res) => {
  run('DELETE FROM stories WHERE id = ? AND user_id = ?', int(req.params.id), req.user.id);
  res.json({ ok: true });
});
