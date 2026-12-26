import { Router } from 'express';
import { all, get, run } from '../db/index.js';
import { fail, str, int, isUpload } from '../lib/http.js';
import { publicUser, userById } from '../services/users.js';
import { notify } from '../services/notify.js';
import { postsWhere } from './posts.js';
import { broadcast } from '../realtime/bus.js';

export const users = Router();

users.get('/', (req, res) => {
  const q = `%${str(req.query.q, 40).replace(/[%_\\]/g, '\\$&')}%`;
  const rows = all(
    `SELECT * FROM users WHERE id != ? AND (username LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')
     ORDER BY last_seen DESC LIMIT 50`,
    req.user.id, q, q,
  );
  const following = new Set(all('SELECT followee_id AS id FROM follows WHERE follower_id = ?', req.user.id).map((r) => r.id));
  res.json({ users: rows.map((u) => ({ ...publicUser(u), following: following.has(u.id) })) });
});

users.patch('/me', (req, res) => {
  const me = req.user;
  const b = req.body;
  const name = b.name === undefined ? me.name : str(b.name, 40);
  if (!name) fail(400, 'Имя не может быть пустым');
  const color = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : me.color;
  const avatar = b.avatar === null ? null : isUpload(b.avatar, ['jpg', 'png', 'webp', 'gif']) ? b.avatar : me.avatar;
  run(
    'UPDATE users SET name = ?, bio = ?, status = ?, color = ?, avatar = ? WHERE id = ?',
    name,
    b.bio === undefined ? me.bio : str(b.bio, 200),
    b.status === undefined ? me.status : str(b.status, 8),
    color, avatar, me.id,
  );
  const user = userById(me.id);
  broadcast('user:update', user);
  res.json({ user });
});

users.get('/:username', (req, res) => {
  const row = get('SELECT * FROM users WHERE username = ?', str(req.params.username, 24));
  if (!row) fail(404, 'Такого пользователя нет');
  const count = (sql) => get(sql, row.id).n;
  res.json({
    user: publicUser(row),
    stats: {
      posts: count('SELECT COUNT(*) AS n FROM posts WHERE user_id = ?'),
      followers: count('SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?'),
      following: count('SELECT COUNT(*) AS n FROM follows WHERE follower_id = ?'),
    },
    following: !!get('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?', req.user.id, row.id),
    posts: postsWhere(req.user.id, 'p.user_id = ?', [row.id]),
  });
});

users.post('/:id/follow', (req, res) => {
  const id = int(req.params.id);
  if (id === req.user.id || !get('SELECT 1 FROM users WHERE id = ?', id)) fail(400, 'Нельзя подписаться');
  const removed = run('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?', req.user.id, id).changes;
  if (!removed) {
    run('INSERT INTO follows VALUES (?, ?)', req.user.id, id);
    notify(id, req.user.id, 'follow');
  }
  res.json({ following: !removed });
});
