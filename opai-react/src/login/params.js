const query = new URLSearchParams(window.location.search);
const NEXT_KEY = 'opai-auth-next';
const PAGES = new Set(['menu', 'karna', 'academics', 'iit-mail', 'projects', 'resume', 'programs', 'today', 'hackathons', 'feedback', 'review', 'admin', 'passport']);

export function getInitialMode() {
  return query.get('mode') === 'signup' || /signup/i.test(window.location.pathname) ? 'up' : 'in';
}

export function safeNext(value) {
  const page = (value || '').replace(/^\//, '').replace(/\.html$/i, '');
  return PAGES.has(page) ? page : 'karna';
}

// Keep OAuth redirect URLs exact (no extra query parameters needed in Supabase).
export function rememberNext(next) {
  try { sessionStorage.setItem(NEXT_KEY, safeNext(next)); } catch { /* storage unavailable */ }
}

export function getNext() {
  let pending = '';
  try { pending = sessionStorage.getItem(NEXT_KEY) || ''; } catch { /* storage unavailable */ }
  return safeNext(query.get('next') || pending);
}

export function forgetNext() {
  try { sessionStorage.removeItem(NEXT_KEY); } catch { /* storage unavailable */ }
}
