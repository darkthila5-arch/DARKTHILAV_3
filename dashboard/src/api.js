import { io } from 'socket.io-client';

const KEY = 'dtx_token';
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && getToken()) { setToken(null); location.reload(); }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const connectSocket = () =>
  io({ path: '/api/socket.io', auth: { token: getToken() } });
