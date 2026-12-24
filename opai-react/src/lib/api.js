import { supabase } from './supabase.js';

const RT = (typeof window !== 'undefined' && window.OPAI_CONFIG) || {};
export const BASE = (RT.apiUrl || import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

/* Every call to the OPAI backend goes through here. It attaches the CURRENT user's access token
   (Supabase refreshes it automatically). The protected-page session watcher owns redirects. */
export async function api(path, { method = 'GET', body, timeout = 60000 } = {}) {
  const { data } = supabase ? await supabase.auth.getSession() : { data: {} };
  const token = data?.session?.access_token;
  const owner = localStorage.getItem('opai_uid');
  if (token && (!owner || data.session.user.id !== owner)) throw new Error('Account changed. Reload and sign in again.');
  if (!token) {
    throw new Error('Not signed in');
  }
  const res = await fetch(`${BASE}${path}`, {
    signal: AbortSignal.timeout(timeout),
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  // Ignore responses from the old account if another tab changed the active user mid-request.
  if (localStorage.getItem('opai_uid') !== owner) throw new Error('Account changed. Reload and sign in again.');
  if (res.status === 401) {
    /* We DO have a valid Supabase session (checked above), so a 401 means the BACKEND could not verify the token
       (usually SUPABASE_URL / JWT settings on the server). Redirecting to /login here made an endless
       login <-> menu loop, so we only report it. */
    throw new Error('The server could not verify your login (check backend SUPABASE_URL).');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))).detail;
    const message = Array.isArray(detail) ? detail.map(e => `${(e.loc || []).filter(x => x !== 'body').join('.')}: ${e.msg || 'Invalid value'}`).slice(0, 3).join('; ') : detail;
    throw new Error(typeof message === 'string' && message ? message : `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

/* Upload straight to private storage (Cloudflare R2): ask the backend for a one-time URL, PUT the file, confirm. */
export async function uploadFile(file, module = 'personal') {
  const up = await api('/storage/upload-url', {
    method: 'POST',
    body: { filename: file.name, content_type: file.type, size: file.size, module },
  });
  const put = await fetch(up.upload_url, { method: 'PUT', headers: up.headers, body: file });
  if (!put.ok) throw new Error('Upload failed');
  return api(`/storage/${up.document_id}/confirm`, { method: 'POST' });
}

export async function downloadUrl(docId) {
  return (await api(`/storage/${docId}/download-url`)).url;
}
