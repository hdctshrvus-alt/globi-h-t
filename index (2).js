import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR } from '../config.js';
import { SCHEMA } from './schema.js';

export const db = new DatabaseSync(path.join(DATA_DIR, 'gam.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
db.exec(SCHEMA);
db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

const cache = new Map();
function prepare(sql) {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
}

export const get = (sql, ...args) => prepare(sql).get(...args);
export const all = (sql, ...args) => prepare(sql).all(...args);
export const run = (sql, ...args) => prepare(sql).run(...args);
export const insert = (sql, ...args) => Number(run(sql, ...args).lastInsertRowid);
