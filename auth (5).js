import { Router } from 'express';
import { get, insert } from '../db/index.js';
import { hashPassword, checkPassword, startSession, endSession, requireUser } from '../lib/auth.js';
import { fail, str, limiter } from '../lib/http.js';
import { publicUser } from '../services/users.js';

export const auth = Router();
const limit = limiter(20, 10 * 60_000);
const COLORS = ['#2f37f5', '#ff5a36', '#0fae87', '#e0338a', '#7a3cf0', '#d98a00'];

auth.post('/register', async (req, res) => {
  limit(req.ip);
  const username = str(req.body.username, 24).toLowerCase();
  const name = str(req.body.name, 40);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!/^[a-z0-9_]{3,24}$/.test(username)) fail(400, 'Логин: 3–24 символа, латиница, цифры и _');
  if (!name) fail(400, 'Напишите, как вас зовут');
  if (password.length < 8 || password.length > 200) fail(400, 'Пароль: минимум 8 символов');
  const hash = await hashPassword(password);
  if (get('SELECT 1 FROM users WHERE username = ?', username)) fail(409, 'Этот логин уже занят');
  const now = Date.now();
  const id = insert(
    'INSERT INTO users (username, password_hash, name, color, last_seen, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    username, hash, name, COLORS[Math.floor(Math.random() * COLORS.length)], now, now,
  );
  startSession(req, res, id);
  res.status(201).json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', id)) });
});

auth.post('/login', async (req, res) => {
  limit(req.ip);
  const user = get('SELECT * FROM users WHERE username = ?', str(req.body.username, 24).toLowerCase());
  const ok = user && (await checkPassword(String(req.body.password || ''), user.password_hash));
  if (!ok) fail(401, 'Неверный логин или пароль');
  startSession(req, res, user.id);
  res.json({ user: publicUser(user) });
});

auth.post('/logout', (req, res) => {
  endSession(req, res);
  res.json({ ok: true });
});

auth.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));
