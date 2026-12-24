import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useRef, useState } from 'react';
import '../shared/page.css';
import './radar.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { workspaceApi as api } from '../lib/workspaceApi.js';

initTheme();
const KINDS = {all:'All categories',oss:'Open source',contest:'Contests',learning:'Learning',startup:'Startups',hackathon:'Hackathons',icpc:'ICPC'};
const STATUS = {deadline_today_check:'Listed deadline today · verify time',date_listed_check:'Listed date · verify registration',upcoming_listed:'Listed upcoming window · verify',estimated:'Estimated window · not announced',recurring_check:'Recurring · check next date',unknown:'No registration date',past:'Past listed deadline'};
const initial = {interests:'',use_resume:false,kind:'all',include_past:false,saved_only:false};

export default function RadarPage() {
  const [filters,setFilters] = useState(initial);
  const [data,setData] = useState(null);
  const [access,setAccess] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [saving,setSaving] = useState(false);
  const seq = useRef(0);
  const owner = useRef(localStorage.getItem('opai_uid'));
  const valid = () => owner.current === localStorage.getItem('opai_uid');
  async function load(query) {
    const n = ++seq.current;
    setBusy(true); setError(''); setData(null);
    try {
      const a = await api('/radar/status');
      if (n !== seq.current || !valid()) return;
      setAccess(a);
      if (!a.available) return;
      const r = await api('/radar/search',{method:'POST',body:query});
      if (n === seq.current && valid()) setData({...r, saved_only:query.saved_only});
    } catch(e) { if(n === seq.current && valid()) setError(e.message); }
    finally { if(n === seq.current && valid()) setBusy(false); }
  }
  useEffect(() => { load(initial); return () => { seq.current += 1; }; }, []);
  function set(key,value) { setFilters(f => ({...f,[key]:value})); }
  async function toggle(id) {
    if (!data || saving || busy || !valid()) return;
    const n = seq.current;
    setSaving(true); setError('');
    try {
      const saved = await api('/radar/shortlist',{method:'PUT',body:{id,saved:!data.saved_ids.includes(id)}});
      const next = saved.saved_ids;
      if (n !== seq.current || !valid()) return;
      setData(d => ({...d,saved_ids:next,saved_count:next.length,results:d.results.map(r => ({...r,saved:next.includes(r.id)})).filter(r=>!d.saved_only || r.saved || r.tracked_elsewhere)}));
    } catch(e) { if (n === seq.current && valid()) setError(e.message); }
    finally { if(valid()) setSaving(false); }
  }
  const visible = valid() ? data : null;
  return <div className="pg-page radar-page">
    <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
    <main className="pg-wrap">
      <header className="pg-top"><a className="pg-back" href="/menu">← Menu</a><div className="pg-title">Opportunity Radar<span>OPAI · Career intelligence</span></div><ThemeToggle/></header>
      <div className="pg-hero"><h1>Find your next opportunity.</h1><p className="pg-lede">Explore programs, competitions and hackathons from the OPAI catalog. Match interests and optionally use your saved resume to find relevant entries.</p></div>
      <div className="radar-links"><a href="/iit-mail">Research outreach directory ↗</a><a href="/programs">Programs ↗</a><a href="/hackathons">Hackathons ↗</a><a href="/resume">Update skills ↗</a></div>
      <form className="pg-card radar-controls" onSubmit={e=>{e.preventDefault();load(filters);}}>
        <h2>Discovery preferences</h2><p className="pg-sub">Ranking uses keyword overlap, not an eligibility decision. No external AI request.</p>
        <div className="radar-fields"><label>Interests or skills<input className="pg-input" maxLength={300} value={filters.interests} onChange={e=>set('interests',e.target.value)} placeholder="AI, Python, open source…"/></label><label>Category<select className="pg-input" value={filters.kind} onChange={e=>set('kind',e.target.value)}>{Object.entries(KINDS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
        <label className="radar-check"><input type="checkbox" checked={filters.use_resume} disabled={!access?.personalization || busy || saving} onChange={e=>set('use_resume',e.target.checked)}/> Use my saved resume skills and target role for this search</label>
        {access && !access.personalization && <p className="pg-sub">Resume matching is available with Pro or Pro+. <a href="/membership">View membership</a></p>}
        <div className="radar-options"><label className="radar-check"><input type="checkbox" checked={filters.saved_only} onChange={e=>set('saved_only',e.target.checked)}/> Saved / tracked only</label><label className="radar-check"><input type="checkbox" checked={filters.include_past} onChange={e=>set('include_past',e.target.checked)}/> Include past deadlines</label></div>
        <button className="pg-btn" disabled={busy || saving || access?.available===false}>{busy?'Searching…':'Find opportunities'}</button>
      </form>
      {error && <p className="radar-notice" role="alert">{error}</p>}
      {access?.available===false && <p className="radar-notice">Opportunity Radar is currently disabled.</p>}
      {busy && <p role="status" className="radar-notice">Reading the catalog…</p>}
      {visible && <section aria-live="polite">
        <div className="radar-notice"><strong>Connected to OPAI catalog · not a live feed.</strong> {visible.source}. Dates are compared to {visible.as_of} (IST). Always check the organizer or listing page for availability, deadline time, eligibility and fees. A bookmark is not an application.</div>
        <div className="radar-stats"><div><b>{visible.catalog_size}</b><span>Catalog entries</span></div><div><b>{visible.results.length}</b><span>Shown</span></div><div><b>{visible.saved_count}</b><span>Radar shortlist</span></div></div>
        {visible.profile_used && <p className="radar-notice">Resume context used: {visible.profile.target_role || 'No saved target role'}{visible.profile.skills.length ? ` · ${visible.profile.skills.join(', ')}` : ' · No saved skills'}</p>}
        {!visible.results.length && <p className="radar-notice">No entries in this view. Change the category or include past dates.</p>}
        <div className="radar-grid">{visible.results.map(r=><article className="pg-card radar-item" key={r.id}>
          <div className="radar-meta"><span>{KINDS[r.kind] || r.kind}</span><span>{STATUS[r.status]}</span></div><h2>{r.title}</h2><p className="pg-sub">{r.organizer}{r.mode ? ` · ${r.mode}` : ''}</p><p>{r.summary}</p>
          {r.deadline && <p className="radar-date">{r.window_label || 'Listed deadline'}: <b>{r.deadline}</b> · {r.date_confidence}</p>}
          <details><summary>Eligibility & source notes</summary><p>{r.eligibility || 'Check source.'}</p>{r.note && <p>{r.note}</p>}{r.fee && <p>Listed fee: {r.fee}</p>}</details>
          {r.match_terms.length > 0 && <div className="radar-tags" aria-label="Matching keywords">{r.match_terms.map(t=><span key={t}>{t}</span>)}</div>}
          {r.tracked_elsewhere && <p className="pg-sub">Already tracked in an existing OPAI module.</p>}
          <div className="radar-actions"><button className="pg-btn ghost" disabled={saving || busy} type="button" aria-pressed={r.saved} onClick={()=>toggle(r.id)}>{r.saved?'Remove from shortlist':'Save to shortlist'}</button>{r.url && <a href={r.url} target="_blank" rel="noopener noreferrer">Source ↗</a>}<a href={r.path}>OPAI details ↗</a></div>
        </article>)}</div>
      </section>}
    </main>
  </div>;
}
