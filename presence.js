import { run } from '../db/index.js';
import { broadcast } from './bus.js';

const online = new Map(); // userId -> число открытых вкладок

export const isOnline = (userId) => online.has(userId);

export function connect(userId) {
  const n = (online.get(userId) || 0) + 1;
  online.set(userId, n);
  if (n === 1) broadcast('presence', { userId, online: true, lastSeen: Date.now() });
}

export function disconnect(userId) {
  const n = (online.get(userId) || 1) - 1;
  if (n > 0) return online.set(userId, n);
  online.delete(userId);
  const now = Date.now();
  run('UPDATE users SET last_seen = ? WHERE id = ?', now, userId);
  broadcast('presence', { userId, online: false, lastSeen: now });
}
