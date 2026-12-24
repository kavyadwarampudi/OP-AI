import test from 'node:test';
import assert from 'node:assert/strict';
import { postStream } from '../src/lib/postStream.js';

function setup(t, chunks) {
  let owner = 'a';
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => owner } });
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
  });
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    signal.throwIfAborted();
    return new Response(new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    }), { headers: { 'Content-Type': 'text/event-stream' } });
  });
  return () => { owner = 'b'; };
}

const first = 'data: {"type":"delta","text":"hi"}\r\n\r\n';
const end = 'data: {"type":"done"}\n\n';
const send = (onDelta, signal) => postStream('/stream', {}, 'mock', 'a', onDelta, signal);

test('handles split events without AbortSignal.any', async t => {
  setup(t, [first.slice(0, -1), first.slice(-1) + end]);
  t.mock.method(AbortSignal, 'any', () => { throw Error('unsupported'); });
  const parts = [];
  assert.equal((await send(x => parts.push(x), new AbortController().signal)).type, 'done');
  assert.deepEqual(parts, ['hi']);
});

test('drops subsequent events after account change', async t => {
  const switchAccount = setup(t, [first + first + end]);
  await assert.rejects(send(switchAccount), /Account changed/);
});

test('rejects truncated stream', async t => {
  setup(t, [first]);
  await assert.rejects(send(() => {}), /interrupted/);
});

test('respects stop before the request begins', async t => {
  setup(t, []);
  await assert.rejects(send(() => {}, AbortSignal.abort()), { name: 'AbortError' });
});

test('stop discards already buffered deltas and completion', async t => {
  setup(t, [first + first + end]);
  const controller = new AbortController();
  const parts = [];
  await assert.rejects(send(text => {
    parts.push(text);
    controller.abort();
  }, controller.signal), { name: 'AbortError' });
  assert.deepEqual(parts, ['hi']);
});
