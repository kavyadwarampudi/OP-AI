import { postStream } from './postStream.js';
import { BASE } from './api.js';
import { supabase } from './supabase.js';

/* POST SSE with the current account's token; never accept an unfinished stream as success. */
export async function stream(path, body, onDelta, signal) {
  const { data } = supabase ? await supabase.auth.getSession() : { data: null };
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sign in to use KARNA.');
  return postStream(BASE + path, body, token, data.session.user.id, onDelta, signal);
}
