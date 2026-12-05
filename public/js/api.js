const listeners = new Set();

export const session = {
  token: localStorage.getItem('co.token'),
  user: JSON.parse(localStorage.getItem('co.user') || 'null'),

  set({ token, user }) {
    this.token = token;
    this.user = user;
    localStorage.setItem('co.token', token);
    localStorage.setItem('co.user', JSON.stringify(user));
  },

  clear() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('co.token');
    localStorage.removeItem('co.user');
    listeners.forEach((fn) => fn());
  },

  onLogout(fn) {
    listeners.add(fn);
  },
};

async function send(path, { method = 'GET', body, raw = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session.token) headers.Authorization = `Bearer ${session.token}`;

  const res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 401 && session.token) {
    session.clear();
    throw new Error('Your session has expired. Please log in again.');
  }
  if (raw && res.ok) return res;

  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `Request failed (${res.status})`);
  return json;
}

export const api = {
  get: (path) => send(path).then((r) => r.data),
  post: (path, body = {}) => send(path, { method: 'POST', body }),
  put: (path, body = {}) => send(path, { method: 'PUT', body }),
  patch: (path, body = {}) => send(path, { method: 'PATCH', body }),
  del: (path) => send(path, { method: 'DELETE' }),
  blob: (path) => send(path, { raw: true }).then((r) => r.blob()),
};

export const qs = (params) => {
  const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return clean.length ? `?${new URLSearchParams(clean)}` : '';
};
