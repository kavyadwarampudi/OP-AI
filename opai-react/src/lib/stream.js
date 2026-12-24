import { BASE } from './api.js';
import { supabase } from './supabase.js';

/* POST SSE with the current account's token; never accept an unfinished stream as success. */
export async function stream(path, body, onDelta, signal) {
  const { data } = supabase ? await supabase.auth.getSession() : { data: null };
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sign in to use KARNA.');
  if (data.session.user.id !== localStorage.getItem('opai_uid')) throw new Error('Account changed. Reload and sign in again.');
  const deadline = AbortSignal.timeout(180000);
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body), signal: signal && AbortSignal.any ? AbortSignal.any([signal, deadline]) : signal || deadline,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(typeof error.detail === 'string' ? error.detail : `Request failed (${res.status})`);
  }
  if (!res.body || !res.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Unexpected server response.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let match;
      while ((match = /\r?\n\r?\n/.exec(buffer))) {
        const event = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        const data = event.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
        if (!data) continue;
        const msg = JSON.parse(data);
        if (msg.type === 'delta' && typeof msg.text === 'string') onDelta(msg.text);
        if (msg.type === 'error') throw new Error(msg.message || 'AI unavailable.');
        if (msg.type === 'done') return msg;
      }
    }
    throw new Error('Connection interrupted. Please try again.');
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
