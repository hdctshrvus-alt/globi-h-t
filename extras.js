import { Router } from 'express';
import { all, get, run, insert } from '../db/index.js';
import { fail, int, isUpload, limiter } from '../lib/http.js';
import { upload } from '../lib/uploads.js';
import { publicUser } from '../services/users.js';
import { iceServers } from '../config.js';

export const extras = Router();
const uploadLimit = limiter(40, 60_000);

extras.get('/config', (_req, res) => res.json({ iceServers: iceServers() }));

extras.post(
  '/uploads',
  (req, _res, next) => {
    uploadLimit(req.user.id);
    next();
  },
  upload.single('file'),
  (req, res) => {
    if (!req.file) fail(400, 'Файл не получен');
    res.status(201).json({ url: `/uploads/${req.file.filename}`, size: req.file.size });
  },
);

extras.get('/stickers', (req, res) => {
  res.json({ stickers: all('SELECT id, url FROM stickers WHERE user_id = ? ORDER BY id DESC', req.user.id) });
});

extras.post('/stickers', (req, res) => {
  if (!isUpload(req.body.url, ['jpg', 'png', 'webp', 'gif'])) fail(400, 'Стикер делается из картинки');
  insert('INSERT INTO stickers (user_id, url) VALUES (?, ?)', req.user.id, req.body.url);
  res.status(201).json({ ok: true });
});

extras.delete('/stickers/:id', (req, res) => {
  run('DELETE FROM stickers WHERE id = ? AND user_id = ?', int(req.params.id), req.user.id);
  res.json({ ok: true });
});

extras.get('/notifications', (req, res) => {
  const rows = all('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50', req.user.id);
  res.json({
    notifications: rows.map((n) => ({
      id: n.id,
      type: n.type,
      read: !!n.read,
      createdAt: n.created_at,
      actor: publicUser(get('SELECT * FROM users WHERE id = ?', n.actor_id)),
      preview: n.post_id ? get('SELECT text FROM posts WHERE id = ?', n.post_id)?.text.slice(0, 80) : '',
    })),
  });
});

extras.post('/notifications/read', (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user.id);
  res.json({ ok: true });
});
