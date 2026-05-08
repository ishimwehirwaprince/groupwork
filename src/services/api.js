const BACKEND = 'https://group-work-ihyk.onrender.com';
const BASE    = `${BACKEND}/api`;

function getToken() {
  try {
    const user = localStorage.getItem('dh_user');
    return user ? JSON.parse(user).backendToken : null;
  } catch { return null; }
}

async function request(method, path, body) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      // Do NOT use credentials:'include' — causes CORS preflight to fail
    });

    let data = {};
    try { data = await res.json(); } catch (_) {}

    // Always attach HTTP status so AppContext can handle 401, 409, etc.
    return { ok: res.ok, status: res.status, ...data };

  } catch (err) {
    // Network error or CORS block
    console.warn(`[API] ${method} ${path} failed:`, err.message);
    return { ok: false, success: false, status: 0, message: err.message };
  }
}

export const api = {
  login:    (email, password) =>
    request('POST', '/auth/login', { email, password }),

  register: (name, email, password, type, location) =>
    request('POST', '/auth/register', { name, email, password, type, location }),

  get:    (path)       => request('GET',    path),
  post:   (path, body) => request('POST',   path, body),
  put:    (path, body) => request('PUT',    path, body),
  patch:  (path, body) => request('PATCH',  path, body),
  del:    (path)       => request('DELETE', path),
};
