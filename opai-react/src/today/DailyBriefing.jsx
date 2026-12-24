import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import './briefing.css';

export default function DailyBriefing({ day }) {
  const [available, setAvailable] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const owner = useRef(localStorage.getItem('opai_uid'));
  useEffect(() => {
    let live = true;
    api('/briefing/status').then(r => { if (live) setAvailable(r.available); })
      .catch(e => { if (live) setError(e.message); });
    return () => { live = false; request.current += 1; };
  }, []);
  const refresh = async () => {
    const seq = ++request.current;
    setBusy(true); setError(''); setSnapshot(null);
    try {
      const status = await api('/briefing/status');
      if (seq !== request.current) return;
      setAvailable(status.available);
      if (!status.available) return;
      const data = await api(`/briefing/today?local_date=${encodeURIComponent(day)}`);
      if (seq === request.current && owner.current === localStorage.getItem('opai_uid')) setSnapshot(data);
    } catch (e) { if (seq === request.current) setError(e.message); }
    finally { if (seq === request.current) setBusy(false); }
  };
  const data = snapshot?.date === day && owner.current === localStorage.getItem('opai_uid') ? snapshot : null;
  return (
    <section className="pg-card db-card" aria-labelledby="db-title">
      <div className="db-head">
        <img src="/assets/opai-logo-96.png" alt="" width="38" height="38" />
        <div className="db-heading"><span className="db-eyebrow">KARNA · SECOND BRAIN</span><h2 id="db-title">Daily Intelligence Briefing</h2></div>
        {available !== false && <button className="pg-btn ghost" disabled={busy} onClick={refresh} type="button">{busy ? 'Loading…' : data ? 'Refresh briefing' : 'Generate briefing'}</button>}
      </div>
      <p className="pg-sub">Your day, organized from your saved workspace. No external AI calls.</p>
      {error && <p className="db-notice" role="alert">{error} <button type="button" className="pg-btn ghost" disabled={busy} onClick={refresh}>Retry</button></p>}
      {available === false && <p className="db-notice">Briefing is currently unavailable. It is a Pro / Pro+ feature when membership enforcement is enabled.</p>}
      {!data && available !== false && !error && <p className="db-notice">{busy ? 'Reading your saved exams, projects and career goals…' : 'Generate a private snapshot of your priorities. Recently edited records may need a moment to sync before refreshing.'}</p>}
      {data && <div className="db-body" aria-live="polite">
        <div className="db-stats">
          <div><b>{data.exams.filter(x => x.days_until <= 7).length}{data.exams.filter(x => x.days_until <= 7).length === 5 ? '+' : ''}</b><span>Upcoming exams shown within 7 days</span></div>
          <div><b>{data.coding.completed == null ? '—' : `${data.coding.completed}/${data.coding.total}`}</b><span>Recorded coding blocks</span></div>
          <div><b>{data.opportunities.saved_programs + data.opportunities.saved_hackathons}</b><span>Saved opportunity bookmarks</span></div>
        </div>
        <h3>Recommended priorities</h3>
        {data.priorities.length === 0 ? <p className="db-notice">No actionable saved records yet. Add an exam, subject, project or career target to personalize your briefing.</p> : <ol className="db-priorities">{data.priorities.map((p, i) => <li key={`${p.source}-${i}`}><div className="db-number">{String(i + 1).padStart(2, '0')}</div><div><span className="db-source">{p.source}{p.suggested_minutes ? ` · Suggested ${p.suggested_minutes} min` : ''}</span><strong>{p.title}</strong><p>{p.reason}</p></div><a href={p.href}>Open <span aria-hidden="true">↗</span></a></li>)}</ol>}
        <div className="db-detail-grid">
          <div><h3>Upcoming calendar</h3>{!data.exams.length && !data.events.length && <p>No upcoming saved events.</p>}<ul>{[...data.exams.map(x => ({...x, kind:'Exam'})), ...data.events.map(x => ({...x, kind:'Event'}))].sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).map((x,i) => <li key={i}><strong>{x.name}</strong><span>{x.kind} · {x.date}{x.time ? ` · ${x.time}` : ''}</span></li>)}</ul></div>
          <div><h3>Project progress</h3>{!data.projects.length && <p>No saved projects.</p>}<ul>{data.projects.map((p,i) => <li key={i}><strong>{p.name}</strong><span>{p.completed}/{p.total} enabled steps marked complete{p.next_step ? ` · Next: ${p.next_step}` : ''}</span></li>)}</ul></div>
          <div><h3>Academic focus</h3><p>{data.academic.active_subject || 'No active subject saved.'}</p>{data.academic.units.length > 0 && <p>{data.academic.units.join(' · ')}</p>}</div>
          <div><h3>Career focus</h3><p>{data.career.target_role || 'No target role saved.'}</p>{data.career.skills.length > 0 && <p>{data.career.skills.join(' · ')}</p>}</div>
        </div>
        <div className="db-foot"><span>Saved workspace snapshot · {new Date(data.generated_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}. Suggestions are not deadlines; bookmarks are not applications.</span><a href="/karna">Discuss with KARNA ↗</a></div>
      </div>}
    </section>
  );
}
