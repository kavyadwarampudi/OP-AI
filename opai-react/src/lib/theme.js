/* Light / dark mode. Stored in localStorage ('opai-theme'), default light.
   Pages that support it call initTheme() once; ThemeToggle flips it. */
const KEY = 'opai-theme';
export function getTheme() {
  try { const s = localStorage.getItem(KEY); if (s === 'light' || s === 'dark') return s; } catch { /* private mode */ }
  return 'light';
}
export function applyTheme(t) {
  const r = document.documentElement;
  r.dataset.theme = t;
  r.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F6F2EA' : '#1A1714');
}
export function setTheme(t) {
  try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
  applyTheme(t);
}
export function initTheme() { applyTheme(getTheme()); }
