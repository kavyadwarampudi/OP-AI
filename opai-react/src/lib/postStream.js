export async function postStream(url, body, token, owner, onDelta, signal) {
  const checkActive = () => {
    if (signal?.aborted) throw new DOMException('Reply stopped.', 'AbortError');
    if (owner !== localStorage.getItem('opai_uid')) throw new Error('Account changed. Reload and sign in again.');
  };
  checkActive();
  // Some browsers support AbortController but lack AbortSignal.any.
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, 180000);
  try {
    const res = await fetch(url, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body), signal: controller.signal,
    });
    return await readStream(res, onDelta, checkActive);
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw new Error('Reply timed out. Please retry.');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

async function readStream(res, onDelta, checkActive) {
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
      checkActive();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let match;
      while ((match = /\r?\n\r?\n/.exec(buffer))) {
        const event = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        const data = event.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
        if (!data) continue;
        checkActive();
        const msg = JSON.parse(data);
        if (msg.type === 'delta' && typeof msg.text === 'string') onDelta(msg.text);
        if (msg.type === 'error') throw new Error(msg.message || 'AI unavailable.');
        if (msg.type === 'done') return msg;
      }
    }
    throw new Error('Connection interrupted. Please try again.');
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
