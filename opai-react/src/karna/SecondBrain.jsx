import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import './second-brain.css';

const OPTIONS = [
  ['notes', 'Personal memory', 'Your own saved goals, preferences and notes.'],
  ['today', 'Today planner', 'Upcoming exams and calendar events.'],
  ['academics', 'Academics', 'Saved subjects, units, grades and attendance.'],
  ['projects', 'Projects', 'Recent project names, goals and progress.'],
  ['resume', 'Resume Lab', 'Skills, education and target role; no contact fields.'],
  ['tracking', 'Opportunity tracking', 'Counts of bookmarked programs and hackathons.'],
];
export function localDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export default function SecondBrain({ selected, onApply, onClose }) {
  const [draft, setDraft] = useState(selected);
  const [note, setNote] = useState('');
  const [available, setAvailable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    let live = true;
    api('/karna/second-brain').then(r => { if(live) {setNote(r.notes);setAvailable(r.available);setDraft(p=>p.filter(x=>OPTIONS.some(o=>o[0]===x)));setLoaded(true);} }).catch(e => {if(live)setError(e.message);});
    return () => {live=false;};
  }, []);
  async function run(action) {
    setBusy(true);setError('');setStatus('');
    try { await action(); } catch(e) {setError(e.message);} finally {setBusy(false);}
  }
  const toggle = k => {setDraft(p => p.includes(k)?p.filter(x=>x!==k):[...p,k]);setPreview(null);};
  return <div className="kr-modal-bg" onClick={onClose}><section className="kr-library sb-panel" role="dialog" aria-modal="true" aria-label="Second Brain" onClick={e=>e.stopPropagation()}>
    <header><div><small>KARNA · PRIVATE CONTEXT</small><h2>Second Brain</h2></div><button type="button" onClick={onClose} aria-label="Close Second Brain">×</button></header>
    <p>Connect selected parts of your OPAI workspace to your messages until you turn context off. No new workspace excerpts are retrieved unless you select them and send a message.</p>
    {!loaded && !error && <p role="status">Loading your workspace…</p>}
    {loaded && !available && <p>Context is currently unavailable in this deployment. You can still manage your saved notes.</p>}
    <h3>Personal memory</h3><label htmlFor="sb-note">Goals, preferences and useful facts (first 1,000 characters used in chat; do not enter secrets)</label>
    <textarea id="sb-note" rows={4} maxLength={4000} value={note} disabled={!loaded||busy} onChange={e=>{setNote(e.target.value);setPreview(null);}} placeholder="I am learning Java. I prefer short study sessions…"/>
    <div className="sb-actions"><button type="button" disabled={!loaded||busy} onClick={()=>run(async()=>{const r=await api('/karna/second-brain/notes',{method:'PUT',body:{notes:note}});setNote(r.notes);setPreview(null);setStatus('Memory saved.');})}>Save memory</button><button type="button" disabled={!loaded||busy} onClick={()=>run(async()=>{await api('/karna/second-brain/notes',{method:'DELETE'});setNote('');setPreview(null);setStatus('Memory cleared.');})}>Clear memory</button></div>
    <h3>Choose context</h3>
    <div className="sb-options">{OPTIONS.map(([k,t,d])=><label key={k}><input type="checkbox" checked={draft.includes(k)} disabled={!available||busy} onChange={()=>toggle(k)}/><span><strong>{t}</strong><small>{d}</small></span></label>)}</div>
    <p className="kr-fine">Selected excerpts may be sent to Groq and saved alongside replies. Preview reflects saved server records at preview time; records may change before sending and unsynced edits may not appear. Clear memory stops future note retrieval; prior chat history and responses can still contain previous context.</p>
    {error && <p role="alert" className="kr-error">{error}</p>}{status&&<p role="status">{status}</p>}
    <div className="sb-actions"><button type="button" disabled={!available||busy||!draft.length} onClick={()=>run(async()=>setPreview((await api('/karna/second-brain/preview',{method:'POST',body:{categories:draft,local_date:localDate()}})).sources))}>Preview context</button><button type="button" disabled={!available||busy||!draft.length} onClick={()=>{onApply(draft);onClose();}}>Use selected context</button><button type="button" onClick={()=>{onApply([]);onClose();}}>Turn off</button></div>
    {preview&&<div className="kr-sources"><span>Saved context preview</span>{preview.map(s=><details key={s.source_id}><summary>{s.title}</summary><p>{s.excerpt}</p></details>)}</div>}
  </section></div>;
}