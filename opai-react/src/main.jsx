import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { registerServiceWorker } from './lib/serviceWorker.js';
import { supabase } from './lib/supabase.js';
import { adoptUser, watchSession } from './lib/session.js';
import { startCloudSync } from './lib/cloudSync.js';
import ShaderBackground from './components/ShaderBackground.jsx';

/* ONE html file (index.html) for the whole app. Every page is a .jsx component.
   To add a page: create src/<name>/Page.jsx, then add one line to ROUTES below.
   Pages are lazy-loaded, so each one only ships its own CSS. Links between pages are
   normal <a href="/menu"> links (full load), so styles never leak from one page to another. */
/* After a deploy, an old tab or cached index.html can point at chunk files that no longer exist.
   Reload once to pick up the new build (guarded so it can never loop). */
function reloadOnceForNewBuild() {
  try {
    const k = 'opai-chunk-reload';
    const last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 15000) return;
    sessionStorage.setItem(k, String(Date.now()));
  } catch { /* storage blocked: still try once */ }
  window.location.reload();
}
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); reloadOnceForNewBuild(); });
window.addEventListener('unhandledrejection', (e) => {
  const msg = String(e?.reason?.message || e?.reason || '');
  if (/dynamically imported module|Importing a module script failed|Failed to fetch dynamically/i.test(msg)) reloadOnceForNewBuild();
});

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./login/LoginPage.jsx'));
const Menu = lazy(() => import('./menu/MenuPage.jsx'));
const Hackathons = lazy(() => import('./hackathons/HackathonsPage.jsx'));
const Academics = lazy(() => import('./academics/AcademicsPage.jsx'));
const Attendance = lazy(() => import('./attendance/AttendancePage.jsx'));
const IitMail = lazy(() => import('./iitmail/IitMailPage.jsx'));
const Projects = lazy(() => import('./projects/ProjectsPage.jsx'));
const Resume = lazy(() => import('./resume/ResumePage.jsx'));
const Programs = lazy(() => import('./programs/ProgramsPage.jsx'));
const Today = lazy(() => import('./today/TodayPage.jsx'));
const Karna = lazy(() => import('./karna/KarnaPage.jsx'));
const GmailCallback = lazy(() => import('./gmail/GmailCallback.jsx'));
const Privacy = lazy(() => import('./legal/PrivacyPage.jsx'));
const Terms = lazy(() => import('./legal/TermsPage.jsx'));
const Feedback = lazy(() => import('./feedback/FeedbackPage.jsx'));
const Pricing = lazy(() => import('./pricing/PricingPage.jsx'));
const Membership = lazy(() => import('./pricing/MembershipPage.jsx'));

const Passport = lazy(() => import('./passport/PassportPage.jsx'));
const PublicPassport = lazy(() => import('./passport/PublicPassportPage.jsx'));
const Admin = lazy(() => import('./admin/AdminPage.jsx'));

const ROUTES = {
  '/passport': { Page: Passport, title: 'Student Passport · OPAI' },
  '/admin': { Page: Admin, title: 'Admin · OPAI' },
  '/': { Page: Landing, title: 'OPAI \u2014 Your personal operating agent' },
  '/login': { Page: Login, title: 'Log in \u2014 OPAI' },
  '/signup': { Page: Login, title: 'Sign up \u2014 OPAI' },
  '/menu': { Page: Menu, title: 'Menu \u2014 OPAI' },
  '/hackathons': { Page: Hackathons, title: 'Hackathons \u2014 OPAI' },
  '/iit-mail': { Page: IitMail, title: 'IIT Internship Mail \u2014 OPAI' },
  '/academics': { Page: Academics, title: 'Academics \u2014 OPAI' },
  '/attendance': { Page: Attendance, title: 'CGPA & Attendance \u2014 OPAI' },
  '/projects': { Page: Projects, title: 'Projects \u2014 OPAI' },
  '/resume': { Page: Resume, title: 'Resume Lab \u2014 OPAI' },
  '/programs': { Page: Programs, title: 'Programs \u2014 OPAI' },
  '/today': { Page: Today, title: 'Today \u2014 OPAI' },
  '/karna': { Page: Karna, title: 'KARNA \u2014 OPAI' },
  '/gmail/callback': { Page: GmailCallback, title: 'Connecting Gmail \u2014 OPAI' },
  '/terms': { Page: Terms, title: 'Terms of Service \u2014 OPAI' },
  '/privacy': { Page: Privacy, title: 'Privacy Policy \u2014 OPAI' },
  '/pricing': { Page: Pricing, title: 'Pricing · OPAI' },
  '/membership': { Page: Membership, title: 'Membership · OPAI' },
  '/feedback': { Page: Feedback, title: 'Review & feedback \u2014 OPAI' },
  '/review': { Page: Feedback, title: 'Review & feedback \u2014 OPAI' },
};

const path = window.location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
const publicPassport = /^\/u\/[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(path);
/* Pages that no longer exist: send old bookmarks to the menu instead of showing the landing page. */
if (['/knowledge-graph', '/research', '/radar'].includes(path)) { window.location.replace('/menu'); }
const { Page, title } = publicPassport ? { Page: PublicPassport, title: 'Student Passport · OPAI' } : ROUTES[path] || ROUTES['/'];
if (publicPassport) { const tag = document.createElement('meta'); tag.name = 'robots'; tag.content = 'noindex, nofollow'; document.head.appendChild(tag); }
document.title = title;

/* Only the landing page and the auth pages are public. Everything else needs a session; the backend re-checks the
   token on every request, so this guard is for experience, not security. */
const PUBLIC = new Set(['/', '/login', '/signup', '/privacy', '/terms', '/pricing']);

/* Mounts only once the lazy page has loaded and rendered (it sits inside <Suspense>), then tells the loading screen it may leave. */
function Ready() {
  useEffect(() => { requestAnimationFrame(() => requestAnimationFrame(() => window.__opaiReady?.())); }, []);
  return null;
}

async function boot() {
  if (window.__opaiRedirecting) return; // being sent to the official address; do not start auth here
  if (!PUBLIC.has(path) && !publicPassport) {
    const { data, error } = supabase ? await supabase.auth.getSession() : { data: null };
    if (error) throw error;
    if (!data?.session) {
      window.location.replace(`/login?next=${encodeURIComponent(path.slice(1) || 'menu')}`);
      return;
    }
    adoptUser(data.session.user); // different account than last time on this browser? wipe the old local copy first
    const leaving = watchSession(data.session.user.id, () => {
      window.location.replace(`/login?next=${encodeURIComponent(path.slice(1) || 'menu')}`);
    });
    await startCloudSync(data.session).catch(() => false); // backend outage must not invalidate login
    if (leaving()) return;
  }
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ShaderBackground style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />
      <Suspense fallback={null}>
        <Page />
        <Ready />
      </Suspense>
    </StrictMode>
  );
}
boot().catch(() => {
  // A session-read failure is not proof that the user signed out.
  createRoot(document.getElementById('root')).render(
    <main style={{ padding: 24, textAlign: 'center' }}>
      <p>Could not check your session. Please check your connection and try again.</p>
      <button onClick={() => window.location.reload()}>Retry</button>
    </main>
  );
  window.__opaiReady?.();
});

registerServiceWorker();