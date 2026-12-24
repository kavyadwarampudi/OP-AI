import './menu.css';
import Wordmark from '../components/Wordmark.jsx';
import './menuTheme.css';
import MenuNav from './MenuNav.jsx';
import ShaderBg from './ShaderBg.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';

initTheme();

/* Pages that exist so far open for real; the rest stay in demo mode (pill only). */
const LIVE = new Set(['today', 'karna', 'feedback', 'hackathons', 'internship', 'academics', 'attendance', 'resume', 'projects', 'programs', 'passport']);

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function MenuPage() {
  return (
    <div className="menu-page">
      <div className="menu-bg" aria-hidden="true">
        <ShaderBg />
      </div>

      <ThemeToggle className="menu-theme" />

      <header className="menu-head">
        <span className="menu-brand" role="img" aria-label="OPAI"><img src="/assets/opai-emblem.png" alt="" width="40" height="36" decoding="async" /><Wordmark height={16} /></span>
        <h1>{greeting()}. <em>One step is enough.</em></h1>
        <p>Not sure what&rsquo;s next? Pick one space below. You don&rsquo;t have to figure it all out alone.</p>
      </header>

      <MenuNav
        initial="today"
        onSelect={(item) => { if (LIVE.has(item.id)) setTimeout(() => window.location.assign(item.href), 380); }}
      />
    </div>
  );
}
