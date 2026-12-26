import { Router } from 'express';
import { all, get, run, insert } from '../db/index.js';
import { fail, str, int, isUpload, limiter } from '../lib/http.js';
import { publicUser } from '../services/users.js';
import { notify } from '../services/notify.js';
import { broadcast } from '../realtime/bus.js';

export const posts = Router();
const limit = limiter(20, 60_000);

const author = (id) => publicUser(get('SELECT * FROM users WHERE id = ?', id));

export function postsWhere(viewerId, where, args) {
  const rows = all(`SELECT p.* FROM posts p WHERE ${where} ORDER BY p.id DESC LIMIT 20`, ...args);
  return rows.map((p) => ({
    id: p.id,
    author: author(p.user_id),
    text: p.text,
    images: JSON.parse(p.images),
    createdAt: p.created_at,
    likes: get('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?', p.id).n,
    liked: !!get('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?', p.id, viewerId),
    comments: get('SELECT COUNT(*) AS n FROM comments WHERE post_id = ?', p.id).n,
  }));
}

function load(req) {
  const post = get('SELECT * FROM posts WHERE id = ?', int(req.params.id));
  if (!post) fail(404, 'Пост не найден');
  return post;
}

posts.get('/', (req, res) => {
  const before = int(req.query.before) || Number.MAX_SAFE_INTEGER;
  const me = req.user.id;
  const list =
    req.query.feed === 'following'
      ? postsWhere(me, 'p.id < ? AND (p.user_id = ? OR p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?))', [before, me, me])
      : postsWhere(me, 'p.id < ?', [before]);
  res.json({ posts: list, more: list.length === 20 });
});

posts.post('/', (req, res) => {
  limit(req.user.id);
  const text = str(req.body.text, 3000);
  const images = (Array.isArray(req.body.images) ? req.body.images : [])
    .filter((u) => isUpload(u, ['jpg', 'png', 'webp', 'gif']))
    .slice(0, 4);
  if (!text && !images.length) fail(400, 'Напишите что-нибудь или добавьте фото');
  const id = insert(
    'INSERT INTO posts (user_id, text, images, created_at) VALUES (?, ?, ?, ?)',
    req.user.id, text, JSON.stringify(images), Date.now(),
  );
  broadcast('post:new', { id, userId: req.user.id });
  res.status(201).json({ post: postsWhere(req.user.id, 'p.id = ?', [id])[0] });
});

posts.delete('/:id', (req, res) => {
  const post = load(req);
  if (post.user_id !== req.user.id) fail(403, 'Удалить можно только свой пост');
  run('DELETE FROM posts WHERE id = ?', post.id);
  res.json({ ok: true });
});

posts.post('/:id/like', (req, res) => {
  const post = load(req);
  const removed = run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', post.id, req.user.id).changes;
  if (!removed) {
    run('INSERT INTO likes VALUES (?, ?)', post.id, req.user.id);
    notify(post.user_id, req.user.id, 'like', post.id);
  }
  res.json({ liked: !removed, likes: get('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?', post.id).n });
});

const commentsOf = (postId) =>
  all('SELECT * FROM comments WHERE post_id = ? ORDER BY id LIMIT 200', postId).map((c) => ({
    id: c.id, text: c.text, createdAt: c.created_at, author: author(c.user_id),
  }));

posts.get('/:id/comments', (req, res) => res.json({ comments: commentsOf(load(req).id) }));

posts.post('/:id/comments', (req, res) => {
  limit(req.user.id);
  const post = load(req);
  const text = str(req.body.text, 1000);
  if (!text) fail(400, 'Пустой комментарий');
  insert('INSERT INTO comments (post_id, user_id, text, created_at) VALUES (?, ?, ?, ?)', post.id, req.user.id, text, Date.now());
  notify(post.user_id, req.user.id, 'comment', post.id);
  res.status(201).json({ comments: commentsOf(post.id) });
});
