import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ROOT, PORT, DATA_DIR, MAX_UPLOAD_MB } from './config.js';
import { requireUser } from './lib/auth.js';
import { serveUploads } from './lib/uploads.js';
import { attachRealtime } from './realtime/index.js';
import { auth } from './routes/auth.js';
import { users } from './routes/users.js';
import { chats } from './routes/chats.js';
import { messages } from './routes/messages.js';
import { posts } from './routes/posts.js';
import { stories } from './routes/stories.js';
import { extras } from './routes/extras.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Railway стоит за прокси: нужен для secure-cookie и IP

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use(express.json({ limit: '100kb' }));
app.use((req, _res, next) => {
  req.body ??= {};
  next();
});
app.use('/api/auth', auth);
app.use('/api/users', requireUser, users);
app.use('/api/chats', requireUser, chats);
app.use('/api/messages', requireUser, messages);
app.use('/api/posts', requireUser, posts);
app.use('/api/stories', requireUser, stories);
app.use('/api', requireUser, extras);
app.use('/uploads', requireUser, serveUploads, (_req, res) => res.sendStatus(404));

const dist = path.join(ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false }));
  app.get(/^(?!\/(api|uploads|socket\.io)\b).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `Файл больше ${MAX_UPLOAD_MB} МБ` });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Сервер не справился. Попробуйте ещё раз.' : err.message });
});

if (process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH && !process.env.DATA_DIR) {
  console.warn('ВНИМАНИЕ: том (Volume) не подключён. После следующего деплоя все данные пропадут.');
}

const server = http.createServer(app);
attachRealtime(server);
server.listen(PORT, '0.0.0.0', () => console.log(`Гам запущен: http://localhost:${PORT} (данные: ${DATA_DIR})`));
