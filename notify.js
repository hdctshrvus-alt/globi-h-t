import { insert, get, run } from '../db/index.js';
import { emitToUsers } from '../realtime/bus.js';

export function notify(userId, actorId, type, postId = null) {
  if (userId === actorId) return;
  // Повторный лайк или подписка не плодят одинаковые уведомления.
  if (type !== 'comment') {
    run(
      'DELETE FROM notifications WHERE user_id = ? AND actor_id = ? AND type = ? AND post_id IS ?',
      userId, actorId, type, postId,
    );
  }
  insert(
    'INSERT INTO notifications (user_id, actor_id, type, post_id, created_at) VALUES (?, ?, ?, ?, ?)',
    userId, actorId, type, postId, Date.now(),
  );
  const actor = get('SELECT name FROM users WHERE id = ?', actorId);
  emitToUsers([userId], 'notification', { type, actorName: actor.name });
}
