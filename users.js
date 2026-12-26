import { get } from '../db/index.js';
import { isOnline } from '../realtime/presence.js';

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    bio: u.bio,
    status: u.status,
    color: u.color,
    avatar: u.avatar,
    online: isOnline(u.id),
    lastSeen: u.last_seen,
  };
}

export const userById = (id) => publicUser(get('SELECT * FROM users WHERE id = ?', id));
