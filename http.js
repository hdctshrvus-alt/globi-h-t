export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, message) => {
  throw new HttpError(status, message);
};

export const str = (value, max = 4000) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
export const int = (value) => (Number.isSafeInteger(Number(value)) ? Number(value) : 0);

const UPLOAD_URL = /^\/uploads\/[a-f0-9]{32}\.[a-z0-9]{2,5}$/;
export const isUpload = (url, exts) =>
  typeof url === 'string' && UPLOAD_URL.test(url) && (!exts || exts.includes(url.split('.').pop()));

/** Простое ограничение частоты в памяти: не больше max действий за windowMs. */
export function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => hits.clear(), windowMs).unref();
  return (key) => {
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    if (n > max) fail(429, 'Слишком часто. Подождите немного и попробуйте снова.');
  };
}
