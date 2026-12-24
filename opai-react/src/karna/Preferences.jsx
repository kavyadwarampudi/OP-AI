import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';

export default function Preferences({ close }) {
  const ref = useRef(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    let active = true;
    api('/karna/profile').then(data => { if (active) setProfile(data); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; dialog.close(); };
  }, []);

  const field = key => ({
    value: profile[key],
    onChange: e => setProfile({ ...profile, [key]: e.target.value }),
  });
  async function save(body) {
    setSaving(true);
    try {
      await api('/karna/profile', { method: 'PUT', body });
      close();
    } catch (e) { setError(e.message); setSaving(false); }
  }

  return <dialog ref={ref} onCancel={close} className="kr-profile" aria-labelledby="kr-pref-title">
    <header><h2 id="kr-pref-title">Personalize KARNA</h2>
      <button type="button" onClick={close} aria-label="Close">×</button></header>
    <p>Saved to your account and shared with Groq on future turns. Leave personal details out.</p>
    {error && <p role="alert">{error}</p>}
    {!profile && !error && <p>Loading preferences…</p>}
    {profile && <form onSubmit={e => { e.preventDefault(); save(profile); }}>
      <label>Reply language<select {...field('language')}>
        <option value="auto">Match my message</option>
        <option value="tenglish">Telugu + English (Latin letters)</option>
        <option value="en">English</option><option value="te">Telugu</option><option value="hi">Hindi</option>
      </select></label>
      <label>Detail<select {...field('style')}>
        <option value="adaptive">Adapt to the question</option>
        <option value="brief">Brief</option><option value="step-by-step">Step by step</option>
      </select></label>
      <label>Course or year (optional)<input {...field('course')} maxLength={100} placeholder="Second-year computer science" /></label>
      <label>Study goal (optional)<textarea {...field('goal')} rows={3} maxLength={240} placeholder="Prepare for placement interviews" /></label>
      <footer><button type="button" disabled={saving} onClick={() => save({})}>Reset to defaults</button>
        <button disabled={saving}>{saving ? 'Saving…' : 'Save preferences'}</button></footer>
    </form>}
  </dialog>;
}
