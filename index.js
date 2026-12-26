import { Server } from 'socket.io';
import { userFromCookie } from '../lib/auth.js';
import { memberIds, requireMember } from '../services/chats.js';
import { emitToUsers, setIo } from './bus.js';
import * as presence from './presence.js';
import { bindCalls } from './calls.js';

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export function attachRealtime(httpServer) {
  const io = new Server(httpServer, {
    maxHttpBufferSize: 256 * 1024,
    allowRequest: (req, cb) => cb(null, sameOrigin(req)),
  });
  setIo(io);

  io.use((socket, next) => {
    const user = userFromCookie(socket.handshake.headers.cookie);
    if (!user) return next(new Error('unauthorized'));
    socket.data.userId = user.id;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    socket.join(`u:${userId}`);
    presence.connect(userId);

    socket.on('typing', ({ chatId, kind } = {}) => {
      try {
        requireMember(chatId, userId);
      } catch {
        return;
      }
      const others = memberIds(chatId).filter((id) => id !== userId);
      emitToUsers(others, 'typing', { chatId, userId, kind: ['voice', 'circle'].includes(kind) ? kind : 'text' });
    });

    bindCalls(io, socket);
    socket.on('disconnect', () => presence.disconnect(userId));
  });

  return io;
}
