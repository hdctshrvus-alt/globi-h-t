import crypto from 'node:crypto';
import { promisify } from 'node:util';
import * as cookie from 'cookie';
import { get, run } from '../db/index.js';
import { SESSION_DAYS } from '../config.js';
import { HttpError } from './http.js';

const scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const COOKIE = 'gam_session';

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const actual = await scrypt(password, Buffer.from(salt, 'hex'), 64);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

function cookieOptions(req, maxAge) {
  return { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/', maxAge };
}

export function startSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const maxAge = SESSION_DAYS * 86400;
  run('INSERT INTO sessions VALUES (?, ?, ?)', sha(token), userId, Date.now() + maxAge * 1000);
  res.setHeader('Set-Cookie', cookie.serialize(COOKIE, token, cookieOptions(req, maxAge)));
}

export function endSession(req, res) {
  const token = tokenFrom(req.headers.cookie);
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
  res.setHeader('Set-Cookie', cookie.serialize(COOKIE, '', cookieOptions(req, 0)));
}

function tokenFrom(header) {
  return header ? cookie.parse(header)[COOKIE] : null;
}

export function userFromCookie(header) {
  const token = tokenFrom(header);
  if (!token) return null;
  return (
    get(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
      sha(token),
      Date.now(),
    ) || null
  );
}

export function requireUser(req, _res, next) {
  const user = userFromCookie(req.headers.cookie);
  if (!user) return next(new HttpError(401, 'Войдите в аккаунт'));
  req.user = user;
  next();
}
