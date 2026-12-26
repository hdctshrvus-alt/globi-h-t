async function request(method, url, body) {
  const form = body instanceof FormData;
  const res = await fetch(`/api${url}`, {
    method,
    headers: body && !form ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Нет связи с сервером. Проверьте интернет.');
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
  async upload(blob, name = 'file') {
    const form = new FormData();
    form.append('file', blob, name);
    return request('POST', '/uploads', form);
  },
};
