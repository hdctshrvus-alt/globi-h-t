import crypto from 'node:crypto';
import express from 'express';
import multer from 'multer';
import { UPLOAD_DIR, MAX_UPLOAD_MB } from '../config.js';

const EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/webm': 'weba',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'video/webm': 'webm',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => {
      const ext = EXT[file.mimetype.split(';')[0]] || 'bin';
      cb(null, `${crypto.randomBytes(16).toString('hex')}.${ext}`);
    },
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
});

/** Отдаёт файлы. Всё неизвестное скачивается, а не открывается в браузере. */
export const serveUploads = express.static(UPLOAD_DIR, {
  index: false,
  maxAge: '30d',
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=2592000');
    if (filePath.endsWith('.weba')) res.setHeader('Content-Type', 'audio/webm');
    if (filePath.endsWith('.bin')) res.setHeader('Content-Disposition', 'attachment');
  },
});
