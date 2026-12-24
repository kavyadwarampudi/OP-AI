import './appNav.css';

const LINKS = [['/today', 'Today'], ['/karna', 'KARNA'], ['/hackathons', 'Hackathons'], ['/programs', 'Programs'], ['/projects', 'Projects'], ['/resume', 'Resume'], ['/academics', 'Academics'], ['/attendance', 'Attendance'], ['/iit-mail', 'IIT Mail']];

export default function AppNav({ path }) {
  return (
    <header className="appnav">
      <a className="appnav-brand" href="/menu"><img src="/assets/opai-emblem.png" alt="" width="32" height="29" />OPAI</a>
      <nav aria-label="Main">
        {LINKS.map(([href, label]) => <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
      <a className="appnav-all" href="/menu">All spaces</a>
    </header>
  );
}
