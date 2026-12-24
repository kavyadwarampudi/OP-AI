import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useState } from 'react';
import ProfileDetails from './ProfileDetails.jsx';
import { api } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { logout } from '../lib/session.js';
import { getTheme, initTheme, setTheme } from '../lib/theme.js';
import '../shared/page.css';
import './account.css';

initTheme();
const message = e => typeof e?.message === 'string' ? e.message : 'Something went wrong. Please retry.';
function Panel({ title, description, children }) { return <section className="ac-panel"><h2>{title}</h2>{description && <p>{description}</p>}{children}</section>; }
function Notice({ notice }) { return notice && <p className={`ac-notice ${notice.ok ? 'ac-success' : 'ac-error'}`} role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>; }

export default function AccountPage() {
  const profilePage = /^\/profile\/?$/.test(window.location.pathname);
  const [user, setUser] = useState(null), [profile, setProfile] = useState(null), [name, setName] = useState('');
  const [loading, setLoading] = useState(true), [profileError, setProfileError] = useState('');
  const [gmail, setGmail] = useState(null), [gmailError, setGmailError] = useState('');
  const [theme, updateTheme] = useState(getTheme), [notice, setNotice] = useState(null), [busy, setBusy] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setProfileError(''); setGmailError('');
    (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session) throw error || new Error('Session is unavailable. Reload to retry.');
        if (!active) return;
        setUser(data.session.user);
        const result = await api('/me');
        if (active) { setProfile(result); setName(result.display_name || ''); }
      } catch (e) { if (active) setProfileError(message(e)); }
      finally { if (active) setLoading(false); }
    })();
    if (!profilePage) api('/gmail/status').then(result => { if (active) setGmail(result); }).catch(e => { if (active) setGmailError(message(e)); });
    return () => { active = false; };
  }, [profilePage, reload]);
  async function run(key, task) {
    if (busy) return;
    setBusy(key); setNotice(null);
    try { const text = await task(); if (text) setNotice({ ok: true, text }); }
    catch (e) { setNotice({ ok: false, text: message(e) }); }
    finally { setBusy(''); }
  }
  const save = e => {
    e.preventDefault();
    const clean = name.trim();
    if (!profile || !clean || clean.length > 120) return setNotice({ ok: false, text: 'Enter a name between 1 and 120 characters.' });
    void run('save', async () => { const result = await api('/me', { method: 'PATCH', body: { display_name: clean } }); setProfile(result); setName(result.display_name || ''); return 'Profile saved to your OPAI account.'; });
  };
  const exportData = () => run('export', async () => {
    const data = await api('/me/export');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'opai-my-data.json'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'Your data export is ready.';
  });
  const resetPassword = () => run('reset', async () => {
    if (!user?.email) throw new Error('No email is available for this account.');
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/login` });
    if (error) throw error;
    return 'Password reset requested. Check your email for the link.';
  });
  const disconnect = () => {
    if (!window.confirm('Disconnect Gmail? OPAI will also remove its stored email send history. Your Gmail messages will not be deleted.')) return;
    void run('gmail', async () => { await api('/gmail/disconnect', { method: 'DELETE' }); setGmail({ ...gmail, connected: false, email: null }); return 'Gmail disconnected from OPAI.'; });
  };
  const email = user?.email || profile?.email || '';
  const display = profile?.display_name || user?.user_metadata?.full_name || email || 'Your account';
  return <div className="pg-page ac-page"><div className="pg-bg" aria-hidden="true"><ShaderBg /></div><main className="pg-wrap ac-wrap">
    <header className="pg-top"><a className="pg-back" href="/menu">← OPAI Space</a><div className="pg-title">OPAI <span>Personal workspace</span></div><a className="pg-back" href={profilePage ? '/settings' : '/profile'}>{profilePage ? 'Settings' : 'Profile'}</a></header>
    <div className="pg-hero ac-hero"><div className="ac-kicker">YOUR ACCOUNT</div><h1>{profilePage ? 'My profile' : 'Account settings'}</h1><p>{profilePage ? 'Manage your identity across OPAI.' : 'Manage your preferences, connected services and personal data.'}</p></div>
    <nav className="ac-tabs" aria-label="Account pages"><a href="/profile" aria-current={profilePage ? 'page' : undefined}>Profile</a><a href="/settings" aria-current={!profilePage ? 'page' : undefined}>Settings</a></nav>
    <Notice notice={notice}/>
    {profilePage ? <>
      <Panel title="Personal information" description="Your display name is stored in your personal OPAI account.">
        <div className="ac-identity"><div className="ac-avatar" aria-hidden="true">{display[0].toUpperCase()}</div><div><strong>{display}</strong><p>{email || 'Email unavailable'}</p></div></div>
        {loading && <p role="status">Loading profile…</p>}
        {profileError && <><p className="ac-error" role="alert">{profileError}</p><button className="ac-button" disabled={!!busy} onClick={() => setReload(n => n+1)}>Retry</button></>}
        {profile && !profileError && <form className="ac-form" onSubmit={save}><label>Display name<input value={name} onChange={e => setName(e.target.value)} required maxLength={120} autoComplete="name" disabled={!!busy}/></label><label>Email address<input value={email} readOnly type="email"/></label><small>Email is managed by your authentication provider.</small><button className="ac-button ac-primary" disabled={!!busy || !name.trim() || name.trim() === (profile.display_name || '')}>{busy === 'save' ? 'Saving…' : 'Save profile'}</button></form>}
      </Panel>
      {user && <ProfileDetails key={user.id} userId={user.id}/> }
      <Panel title="Account identity" description="Your account ID identifies your private workspace."><code className="ac-id">{user?.id || 'Unavailable'}</code></Panel>
    </> : <>
      <Panel title="Appearance" description="Choose a theme for this browser."><div className="ac-choice" role="group" aria-label="Theme">{['light','dark'].map(t => <button key={t} className="ac-button" aria-pressed={theme === t} onClick={() => { setTheme(t); updateTheme(t); }}>{t === 'light' ? 'Light mode' : 'Dark mode'}</button>)}</div></Panel>
      <Panel title="Security" description="Manage your current sign-in session and password."><div className="ac-row"><div><strong>Password reset</strong><p>Send a reset link to {email || 'your account email'}.</p></div><button className="ac-button" disabled={!!busy || !email} onClick={resetPassword}>{busy === 'reset' ? 'Sending…' : 'Send reset link'}</button></div><div className="ac-row"><div><strong>Sign out</strong><p>End this browser session.</p></div><button className="ac-button" disabled={!!busy} onClick={() => run('logout', async () => { await logout(); })}>Sign out</button></div></Panel>
      <Panel title="Connected services" description="Control the Gmail connection used by IIT Internship Mail."><div className="ac-row"><div><strong>Gmail</strong><p>{gmailError ? 'Connection status unavailable' : gmail ? gmail.connected ? `Connected as ${gmail.email}` : gmail.configured ? 'Not connected' : 'Not configured on server' : 'Checking connection…'}</p></div>{gmail?.connected ? <button className="ac-button ac-danger" disabled={!!busy} onClick={disconnect}>{busy === 'gmail' ? 'Disconnecting…' : 'Disconnect'}</button> : <a className="ac-button" href="/iit-mail">Open IIT Mail</a>}</div>{gmailError && <><p className="ac-error" role="alert">{gmailError}</p><button className="ac-button" disabled={!!busy} onClick={() => setReload(n => n+1)}>Retry</button></>}</Panel>
      <Panel title="Privacy & data" description="Manage your information and review OPAI policies."><div className="ac-row"><div><strong>Export your data</strong><p>Download account data as JSON, including file metadata, not file contents.</p></div><button className="ac-button" disabled={!!busy} onClick={exportData}>{busy === 'export' ? 'Preparing…' : 'Export JSON'}</button></div><div className="ac-links"><a href="/privacy">Privacy policy ↗</a><a href="/terms">Terms of service ↗</a><a href="/feedback">Feedback & support ↗</a></div></Panel>
    </>}
  </main></div>;
}
