import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { initTheme } from '../lib/theme.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import '../shared/page.css';
import './admin.css';
import MembershipControls from './MembershipControls.jsx';

initTheme();
const number = new Intl.NumberFormat('en-IN');
const metrics = [
  ['profiles', 'App profiles', 'Accounts with an OPAI profile row'],
  ['new_profiles_7d', 'New profiles', 'Current UTC day and previous six days'],
  ['stored_file_bytes', 'Recorded file storage', 'Confirmed object metadata only'],
  ['stored_files', 'Stored files', 'Confirmed uploads'],
  ['pending_files', 'Pending uploads', 'Not yet confirmed'],
  ['conversations', 'KARNA conversations', 'Currently retained chats'],
  ['karna_messages_today', 'KARNA messages today', 'Saved user messages; not API billing usage'],
  ['emails_today', 'Emails logged today', 'Recorded successful sends'],
  ['emails_this_month', 'Emails logged this month', 'Current UTC calendar month'],
  ['gmail_connections', 'Gmail connections', 'Currently connected accounts'],
  ['resume_workspaces', 'Resume workspaces', 'Current private workspaces'],
  ['projects', 'Projects', 'Current saved projects'],
  ['knowledge_sources', 'Knowledge sources', 'Current KARNA knowledge entries'],
];
function display(key, value) {
  if (key !== 'stored_file_bytes') return number.format(value);
  return `${(value / 1048576).toLocaleString('en-IN', {maximumFractionDigits: 2})} MiB`;
}
export default function AdminPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null); setError(''); setLoading(true);
    api('/admin/overview').then(d => { if (active) setData(d); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);
  return <main className="op-admin pg-page">
    <nav className="op-admin-nav"><a className="pg-back" href="/menu">← Workspace</a><ThemeToggle /></nav>
    <header className="op-admin-header"><img src="/assets/opai-logo-96.png" alt="OPAI" width="44" height="44"/><p>OPAI / OPERATIONS</p><h1>Control Center</h1><p>Private operational overview and complimentary membership testing.</p></header>
    <div className="op-admin-nav"><h2>Live database metrics</h2><button type="button" className="pg-btn ghost" disabled={loading} onClick={() => setRefresh(n => n + 1)}>Refresh</button></div>
    {loading && <p role="status">Checking access and loading metrics…</p>}
    {error && <section className="pg-card" role="alert"><h2>Overview unavailable</h2><p>{error}</p><p>No administrative data was loaded.</p></section>}
    {data && <><p className="op-admin-muted">Snapshot: {new Date(data.as_of).toLocaleString()} · reporting periods in UTC</p>
      <section className="op-admin-grid" aria-label="Recorded usage metrics">{metrics.map(([key,label,note]) => <article className="pg-card op-admin-stat" key={key}><h3>{label}</h3><strong>{display(key,data.metrics[key])}</strong><p>{note}</p></article>)}</section>
      <MembershipControls key={refresh}/>
      <section className="pg-card op-admin-next"><h2>Not connected yet</h2><p>Automated checkout, revenue aggregates, provider API cost, feedback and error aggregates are not currently measured by this console. No estimated or fabricated values are displayed.</p><p>For backend errors, use your Render logs. For frontend deployments, use Vercel.</p></section>
      <p className="op-admin-muted">Counts reflect retained database records, not lifetime activity. No private messages, resumes, email addresses, tokens or file URLs are exposed.</p></>}
  </main>;
}
