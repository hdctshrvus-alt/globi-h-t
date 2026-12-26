import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// На Railway путь тома приходит в RAILWAY_VOLUME_MOUNT_PATH автоматически.
export const DATA_DIR = path.resolve(
  process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(ROOT, 'data'),
);
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const PORT = Number(process.env.PORT) || 3000;
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 25;
export const SESSION_DAYS = 30;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/** STUN бесплатный; TURN нужен, чтобы звонки проходили через строгие NAT и мобильные сети. */
export function iceServers() {
  const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  if (process.env.TURN_URL) {
    list.push({
      urls: process.env.TURN_URL.split(',').map((s) => s.trim()),
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL,
    });
  }
  return list;
}
