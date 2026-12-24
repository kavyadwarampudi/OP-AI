import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './resume.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { resumeApi, extractResume, exportResume } from './backend.js';
import { DISCLAIMER, MODELS, ROLES } from './models.js';
import { EMPTY, analyse, bulletIssues, fixWeak, hasTerm, jdTerms, lines, suggestVerbs, swapVerb, toText, weakStart } from './analyse.js';

initTheme();

/* ---------- storage ---------- */
const KEY = 'opai-resume-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const clone = (o) => JSON.parse(JSON.stringify(o));

/* ---------- icons ---------- */
const P = {
  models: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></>,
  build: <><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
  analyse: <><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></>,
  improve: <path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9zM19 3v4M21 5h-4M19 17v4M21 19h-4" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>,
  download: <><path d="M12 4v12M7 11l5 5 5-5" /><path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1" /></>,
  print: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  warn: <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17.5v.01" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  wand: <><path d="m4 20 11-11" /><path d="m14 6 4 4M18 3v3M20 5h-3M7 3v2M8 4H6" /></>,
};
const I = ({ k }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>;

const TABS = [['models', 'Models', 'models'], ['build', 'Build', 'build'], ['analyse', 'Analyse', 'analyse'], ['improve', 'Improve', 'improve'], ['personalize', 'Personalize', 'target']];
const ACCENTS = ['#1F2937', '#2F6FEB', '#0E9F6E', '#C2410C', '#7C3AED', '#BE123C'];
const LAYOUTS = [['classic', 'Classic'], ['modern', 'Modern'], ['minimal', 'Minimal'], ['elegant', 'Elegant'], ['compact', 'Compact']];
const normTpl = (t) => ({
  layout: LAYOUTS.some(([k]) => k === t?.layout) ? t.layout : 'classic',
  font: t?.font === 'serif' ? 'serif' : 'sans',
  accent: /^#[0-9a-f]{6}$/i.test(t?.accent || '') ? t.accent : '#1F2937',
});
const SPECIAL = { aws: 'AWS', gcp: 'GCP', sql: 'SQL', nosql: 'NoSQL', css: 'CSS', html: 'HTML', rest: 'REST', api: 'API', oop: 'OOP', dbms: 'DBMS', nlp: 'NLP', llm: 'LLM', 'ci/cd': 'CI/CD', ios: 'iOS', grpc: 'gRPC', sqs: 'SQS', ui: 'UI', dynamodb: 'DynamoDB', 'c++': 'C++', 'c#': 'C#', '.net': '.NET', postgresql: 'PostgreSQL', mysql: 'MySQL', mongodb: 'MongoDB', graphql: 'GraphQL', 'node.js': 'Node.js', 'next.js': 'Next.js', javascript: 'JavaScript', typescript: 'TypeScript', pytorch: 'PyTorch', tensorflow: 'TensorFlow', 's3': 'S3', 'a/b testing': 'A/B testing', 'github actions': 'GitHub Actions', 'react native': 'React Native', swiftui: 'SwiftUI', uikit: 'UIKit', 'objective-c': 'Objective-C', websockets: 'WebSockets', 'cosmos db': 'Cosmos DB', pandas: 'pandas', numpy: 'NumPy', 'scikit-learn': 'scikit-learn', xcode: 'Xcode', figma: 'Figma', github: 'GitHub', kafka: 'Kafka', redis: 'Redis', 'c': 'C', go: 'Go' };
const pretty = (k) => SPECIAL[k] || k.replace(/\b\w/g, (c) => c.toUpperCase());
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/* ---------- tiny page sketches for the layout picker ---------- */
const bars = (y, n, w = 36, x = 6) => Array.from({ length: n }, (_, i) => <rect key={i} className="gr" x={x} y={y + i * 3} width={i === n - 1 ? w * 0.6 : w} height="1.3" rx=".6" />);
function LayoutThumb({ k }) {
  const body = {
    classic: <><rect className="ac" x="6" y="7" width="20" height="3.4" rx="1" /><rect className="gr" x="6" y="13" width="14" height="1.5" rx=".7" /><rect className="gr" x="6" y="16.5" width="34" height="1.2" rx=".6" />
      {[23, 38, 52].map((y) => <g key={y}><rect className="ac" x="6" y={y} width="13" height="1.7" rx=".8" /><rect className="ac" x="6" y={y + 3.2} width="36" height=".7" />{bars(y + 6, y === 52 ? 1 : 3, 36)}</g>)}</>,
    modern: <><rect className="ac" x="1" y="1" width="46" height="4.5" rx="2" /><rect className="dk" x="6" y="10" width="22" height="4" rx="1" /><rect className="ac" x="6" y="16.5" width="14" height="1.8" rx=".8" /><rect className="gr" x="6" y="20.5" width="34" height="1.2" rx=".6" />
      {[27, 41, 54].map((y) => <g key={y}><rect className="ac" x="6" y={y} width="4" height="1.2" rx=".6" /><rect className="dk" x="11.5" y={y - .3} width="11" height="1.8" rx=".8" /><rect className="gr" x="25" y={y + .3} width="17" height=".6" />{bars(y + 4, y === 54 ? 1 : 3, 36)}</g>)}</>,
    minimal: <><rect className="dk" x="14" y="9" width="20" height="2.6" rx="1" /><rect className="gr" x="17" y="14" width="14" height="1.2" rx=".6" /><rect className="gr" x="10" y="17.5" width="28" height="1" rx=".5" /><rect className="ac" x="21" y="21.5" width="6" height=".9" rx=".4" />
      {[28, 42, 54].map((y) => <g key={y}><rect className="gr" x="8" y={y} width="9" height="1.2" rx=".6" />{bars(y + 4, y === 54 ? 1 : 3, 32, 8)}</g>)}</>,
    elegant: <><rect className="ac" x="12" y="8" width="24" height="3.6" rx="1" /><rect className="gr" x="16" y="13.5" width="16" height="1.2" rx=".6" /><rect className="ac" x="6" y="17" width="36" height=".6" /><rect className="ac" x="6" y="18.6" width="36" height=".6" />
      {[24, 38, 52].map((y) => <g key={y}><rect className="ac" x="6" y={y + .6} width="11" height=".6" opacity=".5" /><rect className="ac" x="19.5" y={y} width="9" height="1.8" rx=".8" /><rect className="ac" x="31" y={y + .6} width="11" height=".6" opacity=".5" />{bars(y + 5, y === 52 ? 1 : 3, 36)}</g>)}</>,
    compact: <><rect className="ac" x="6" y="6" width="18" height="3" rx="1" /><rect className="gr" x="6" y="11" width="12" height="1.2" rx=".6" /><rect className="gr" x="6" y="14" width="34" height="1" rx=".5" />
      {[19, 31, 43, 54].map((y) => <g key={y}><rect className="ac" x="6" y={y} width="11" height="1.4" rx=".7" /><rect className="ac" x="6" y={y + 2.6} width="36" height=".6" />{Array.from({ length: y === 54 ? 2 : 3 }, (_, i) => <rect key={i} className="gr" x="6" y={y + 4.6 + i * 2.4} width={i === 2 ? 22 : 36} height="1" rx=".5" />)}</g>)}</>,
  }[k];
  return <svg viewBox="0 0 48 64" aria-hidden="true"><rect className="pg" x=".5" y=".5" width="47" height="63" rx="3" />{body}</svg>;
}

/* ---------- the paper (one A4 page, one column, ATS friendly) ---------- */
function ResumePaper({ r, tpl, innerRef }) {
  const contact = [r.email, r.phone, r.location, ...(r.links || '').split(',').map((s) => s.trim())].filter(Boolean);
  const edu = r.edu.filter((e) => e.school || e.degree);
  const skills = r.skills.filter((s) => s.v.trim());
  const exp = r.exp.filter((x) => x.role || x.org || lines(x.bullets).length);
  const pro = r.projects.filter((x) => x.name || lines(x.bullets).length);
  const extras = lines(r.extras);
  const empty = !r.name && !r.summary && !edu.length && !skills.length && !exp.length && !pro.length && !extras.length;
  const Sec = ({ t, children }) => <section className="pp-sec"><h2>{t}</h2>{children}</section>;
  const Ul = ({ s }) => <ul>{lines(s).map((b, i) => <li key={i}>{b}</li>)}</ul>;
  return (
    <div className={`rl-paper ${tpl.font} lay-${tpl.layout || 'classic'}`} style={{ '--pa': tpl.accent }} ref={innerRef}>
      <div className="pp-in">
        {empty ? (
          <p className="pp-empty">Your resume appears here as you fill in the form.</p>
        ) : (
          <>
            <header className="pp-head">
              <h1>{r.name || 'Your Name'}</h1>
              {r.title && <p className="pp-title">{r.title}</p>}
              {contact.length > 0 && <p className="pp-contact">{contact.map((c, i) => <span key={i}>{c}</span>)}</p>}
            </header>
            {r.summary.trim() && <Sec t="Summary"><p className="pp-sum">{r.summary}</p></Sec>}
            {edu.length > 0 && (
              <Sec t="Education">
                {edu.map((e, i) => (
                  <div className="pp-item" key={i}>
                    <div className="pp-row"><b>{e.school}</b><span>{e.dates}</span></div>
                    <div className="pp-row sub"><span>{e.degree}</span><span>{e.score}</span></div>
                  </div>
                ))}
              </Sec>
            )}
            {skills.length > 0 && (
              <Sec t="Skills">
                {skills.map((s, i) => <p className="pp-skill" key={i}>{s.l && <b>{s.l}: </b>}{s.v}</p>)}
              </Sec>
            )}
            {exp.length > 0 && (
              <Sec t="Experience">
                {exp.map((x, i) => (
                  <div className="pp-item" key={i}>
                    <div className="pp-row"><b>{x.role}</b><span>{x.dates}</span></div>
                    {x.org && <div className="pp-row sub"><span>{x.org}</span></div>}
                    <Ul s={x.bullets} />
                  </div>
                ))}
              </Sec>
            )}
            {pro.length > 0 && (
              <Sec t="Projects">
                {pro.map((x, i) => (
                  <div className="pp-item" key={i}>
                    <div className="pp-row"><b>{x.name}</b><span className="tech">{x.tech}</span></div>
                    <Ul s={x.bullets} />
                  </div>
                ))}
              </Sec>
            )}
            {extras.length > 0 && <Sec t="Achievements"><ul>{extras.map((b, i) => <li key={i}>{b}</li>)}</ul></Sec>}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- small form pieces ---------- */
const Field = ({ label, children, wide }) => <label className={`rl-f${wide ? ' wide' : ''}`}><span>{label}</span>{children}</label>;
const Card = ({ title, action, children }) => (
  <section className="rl-card"><div className="rl-card-h"><h3>{title}</h3>{action}</div>{children}</section>
);

function ScoreRing({ score }) {
  const c = 2 * Math.PI * 52;
  const col = score >= 75 ? 'var(--ok)' : score >= 50 ? 'var(--warn)' : 'var(--danger)';
  return (
    <div className="rl-ring" role="img" aria-label={`Score ${score} out of 100`}>
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="bg" /><circle cx="60" cy="60" r="52" className="fg" style={{ stroke: col, strokeDasharray: `${(score / 100) * c} ${c}` }} /></svg>
      <b>{score}</b><small>/ 100</small>
    </div>
  );
}

/* ================================================================ */
export default function ResumePage() {
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    resumeApi('/workspace').then((out) => {
      if (!live) return;
      // Only recover a browser cache after authenticated server lookup confirms no server workspace.
      const cached = !out.data && localStorage.getItem('opai_uid') ? load() : {};
      const local = cached.r && ['edu', 'skills', 'exp', 'projects'].every(k => Array.isArray(cached.r[k])) ? cached : {};
      setInitial({ ...out, data: out.data || local, recover: out.legacy || Boolean(local.r) });
    }).catch(e => { if (live) setError(e.message || 'Could not load your workspace.'); });
    return () => { live = false; };
  }, [attempt]);
  if (!initial) return <div className="rl-page"><div className="rl-wrap"><Card title="Resume Lab"><p role="status">{error || 'Loading your private workspace…'}</p>{error && <button className="rl-solid" onClick={() => setAttempt(a => a + 1)}>Retry</button>} <a href="/menu">Back to OPAI Space</a></Card></div></div>;
  return <ResumeEditor initial={initial} />;
}

function ResumeEditor({ initial }) {
  const saved = initial.data || {};
  const [tab, setTab] = useState(TABS.some(t => t[0] === saved.tab) ? saved.tab : 'models');
  const [r, setR] = useState(saved.r || clone(EMPTY));
  const [tpl, setTpl] = useState(() => normTpl(saved.tpl));
  const [sample, setSample] = useState(saved.sample || '');
  const [target, setTarget] = useState(saved.target || { company: '', role: 'sde', jd: '' });
  const [toast, setToast] = useState('');
  const [preview, setPreview] = useState(null);
  const [confirm, setConfirm] = useState('');
  const [over, setOver] = useState(false);
  const [src, setSrc] = useState(saved.src || 'built');
  const [pasted, setPasted] = useState(saved.pasted || '');
  const [aco, setAco] = useState(saved.aco ?? '');
  const [ajd, setAjd] = useState(saved.ajd || '');
  const [busy, setBusy] = useState(false);
  const [imode, setImode] = useState(saved.imode || 'built');
  const [ipaste, setIpaste] = useState(saved.ipaste || '');
  const [pick, setPick] = useState([]);
  const paperRef = useRef(null);
  const fileRef = useRef(null);

  const snapshot = useMemo(() => ({ tab, r, tpl, sample, target, pasted, aco, ajd, src, imode, ipaste }), [tab, r, tpl, sample, target, pasted, aco, ajd, src, imode, ipaste]);
  const serialized = JSON.stringify(snapshot);
  const latest = useRef(snapshot); latest.current = snapshot;
  const [revision, setRevision] = useState(initial.revision);
  const revRef = useRef(initial.revision);
  const [versions, setVersions] = useState(initial.versions || []);
  const [lastSaved, setLastSaved] = useState(initial.recover ? '' : serialized);
  const [saveStatus, setSaveStatus] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const saving = useRef(false);
  const [versionName, setVersionName] = useState('');
  const [versionBusy, setVersionBusy] = useState(false);
  const [serverResult, setServerResult] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [analysisAttempt, setAnalysisAttempt] = useState(0);
  const [aiResult, setAiResult] = useState(null);
  const [toolBusy, setToolBusy] = useState('');
  const [toolError, setToolError] = useState('');
  const toolLock = useRef(false);

  const adoptSaved = (out, data) => {
    revRef.current = out.revision; setRevision(out.revision);
    setVersions(out.versions || []); setLastSaved(JSON.stringify(data));
    setSaveError(false); setSaveStatus('Saved to your account');
    try { localStorage.removeItem(KEY); } catch { /* cache cleanup only */ }
  };
  const saveWorkspace = async (checkpoint = '') => {
    if (saving.current) return;
    saving.current = true; setSaveBusy(true); setSaveStatus('Saving…'); setSaveError(false);
    const data = latest.current;
    try {
      const out = await resumeApi('/workspace', 'PUT', { revision: revRef.current, data, checkpoint });
      adoptSaved(out, data);
      if (checkpoint) setVersionName('');
    } catch (e) { setSaveError(true); setSaveStatus(e.message || 'Save failed.'); }
    finally { saving.current = false; setSaveBusy(false); }
  };
  useEffect(() => {
    if (serialized === lastSaved || saveBusy || versionBusy || saveError) return undefined;
    const t = setTimeout(() => saveWorkspace(), 1100);
    return () => clearTimeout(t);
  }, [serialized, lastSaved, saveBusy, versionBusy, saveError]);
  useEffect(() => {
    if (serialized === lastSaved && !saveBusy || versionBusy) return undefined;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [serialized, lastSaved, saveBusy, versionBusy]);
  const applyWorkspace = (d) => {
    setTab(d.tab); setR(d.r); setTpl(normTpl(d.tpl)); setSample(d.sample); setTarget(d.target);
    setPasted(d.pasted); setAco(d.aco); setAjd(d.ajd); setSrc(d.src); setImode(d.imode); setIpaste(d.ipaste);
    setAiResult(null); setServerResult(null); setPick([]);
  };
  const versionAction = async (id, action) => {
    if (saving.current || toolLock.current) return;
    if (!window.confirm(action === 'restore' ? 'Restore this saved version? The current draft will be replaced.' : 'Delete this saved version?')) return;
    saving.current = true; setVersionBusy(true); setSaveError(false);
    try {
      const out = await resumeApi(`/workspace/versions/${id}/${action}`, 'POST', { revision: revRef.current });
      if (action === 'restore') { applyWorkspace(out.data); adoptSaved(out, out.data); }
      else { revRef.current = out.revision; setRevision(out.revision); setVersions(out.versions); setSaveStatus('Version deleted'); }
    } catch (e) { setSaveError(true); setSaveStatus(e.message); }
    finally { saving.current = false; setVersionBusy(false); }
  };
  const deleteWorkspace = async () => {
    if (saving.current || toolLock.current || !window.confirm('Permanently delete this resume workspace and every saved version?')) return;
    saving.current = true; setVersionBusy(true);
    try { await resumeApi('/workspace', 'DELETE'); try { localStorage.removeItem(KEY); } catch {} window.location.reload(); }
    catch (e) { setSaveError(true); setSaveStatus(e.message); saving.current = false; setVersionBusy(false); }
  };
  const runTool = async (kind, fn) => {
    if (toolLock.current) return;
    toolLock.current = true; setToolBusy(kind); setToolError('');
    try { await fn(); }
    catch (e) { setToolError(e.message || 'Resume request failed.'); }
    finally { toolLock.current = false; setToolBusy(''); }
  };
  const runAI = (task, input, job = '', role = '', company = '', key = '') => runTool(task, async () => {
    setAiResult(null);
    const out = await resumeApi('/ai', 'POST', { task, text: input, job, role, company }, 90000);
    setAiResult({ ...out, task, input, job, role, company, key });
  });
  const saveLabel = saveBusy ? 'Saving…' : serialized !== lastSaved ? 'Unsaved changes' : revision ? 'Saved to your account' : 'No saved draft yet';
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { document.title = `${TABS.find((t) => t[0] === tab)[1]} · Resume Lab · OPAI`; }, [tab]);
  useEffect(() => {
    if (!preview) return undefined;
    const k = (e) => { if (e.key === 'Escape') setPreview(null); };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [preview]);

  /* does the resume spill past one A4 page? */
  useLayoutEffect(() => {
    const el = paperRef.current;
    if (!el) return undefined;
    const check = () => setOver(el.offsetHeight > el.offsetWidth * 1.4142 + 3);
    check();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab, r, tpl]);

  const upd = (fn) => setR((p) => { const d = clone(p); fn(d); return d; });
  const copy = async (text, msg = 'Copied') => {
    try { await navigator.clipboard.writeText(text); setToast(msg); } catch { setToast('Copy blocked by the browser'); }
  };
  const text = useMemo(() => toText(r), [r]);
  const filled = text.trim().length > 0;
  const company = MODELS.find((m) => m.id === target.company) || null;
  const role = ROLES.find((x) => x.id === target.role) || ROLES[0];

  const useModel = (m) => {
    if (filled && text !== toText(m.resume) && confirm !== m.id) { setConfirm(m.id); return; }
    setR(clone(m.resume));
    setSample(m.id);
    setTarget((t) => ({ ...t, company: m.id }));
    setConfirm('');
    setPreview(null);
    setTab('build');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setToast(`${m.name} model loaded. Replace the sample details with yours.`);
  };
  const download = (format = 'txt') => runTool('export', async () => { await exportResume(r, format, tpl); setToast('Resume downloaded'); });
  const reset = () => {
    if (confirm !== 'reset') { setConfirm('reset'); return; }
    setR(clone(EMPTY)); setSample(''); setConfirm('');
  };

  const sm = MODELS.find((m) => m.id === sample);

  /* ---------------- BUILD ---------------- */
  const build = (
    <div className="rl-two">
      <div className="rl-col">
        {sm && (
          <div className="rl-banner" role="note">
            <I k="warn" />
            <p><b>This is the {sm.name} sample.</b> Every name, number and project in it is made up. Replace all of it with your real details before you use it.</p>
            <button type="button" onClick={() => setSample('')}>I replaced it</button>
          </div>
        )}
        {!filled && (
          <div className="rl-start">
            <p>Start from a blank page, or pick a company model and edit it.</p>
            <button type="button" className="rl-solid" onClick={() => setTab('models')}>Browse models</button>
          </div>
        )}

        <Card title="About you">
          <div className="rl-fg">
            <Field label="Full name"><input value={r.name} onChange={(e) => upd((d) => { d.name = e.target.value; })} autoComplete="name" placeholder="Your name" /></Field>
            <Field label="Headline"><input value={r.title} onChange={(e) => upd((d) => { d.title = e.target.value; })} placeholder="Software Engineering Intern" /></Field>
            <Field label="Email"><input type="email" value={r.email} onChange={(e) => upd((d) => { d.email = e.target.value; })} autoComplete="email" placeholder="you@email.com" /></Field>
            <Field label="Phone"><input value={r.phone} onChange={(e) => upd((d) => { d.phone = e.target.value; })} autoComplete="tel" placeholder="+91 ..." /></Field>
            <Field label="Location"><input value={r.location} onChange={(e) => upd((d) => { d.location = e.target.value; })} placeholder="City, India" /></Field>
            <Field label="Links (comma separated)"><input value={r.links} onChange={(e) => upd((d) => { d.links = e.target.value; })} placeholder="github.com/you, linkedin.com/in/you" /></Field>
            <Field label="Summary (2 lines)" wide><textarea rows={3} value={r.summary} onChange={(e) => upd((d) => { d.summary = e.target.value; })} placeholder="Who you are, what you are good at, what you want." /></Field>
          </div>
        </Card>

        <Card title="Education" action={<button type="button" className="rl-mini" onClick={() => upd((d) => d.edu.push({ school: '', degree: '', dates: '', score: '' }))}><I k="plus" />Add</button>}>
          {r.edu.map((e, i) => (
            <div className="rl-sub" key={i}>
              <div className="rl-fg">
                <Field label="College / school"><input value={e.school} onChange={(ev) => upd((d) => { d.edu[i].school = ev.target.value; })} /></Field>
                <Field label="Degree"><input value={e.degree} onChange={(ev) => upd((d) => { d.edu[i].degree = ev.target.value; })} /></Field>
                <Field label="Dates"><input value={e.dates} onChange={(ev) => upd((d) => { d.edu[i].dates = ev.target.value; })} placeholder="2022 - 2026" /></Field>
                <Field label="Score"><input value={e.score} onChange={(ev) => upd((d) => { d.edu[i].score = ev.target.value; })} placeholder="CGPA 8.5 / 10" /></Field>
              </div>
              {r.edu.length > 1 && <button type="button" className="rl-rm" onClick={() => upd((d) => d.edu.splice(i, 1))}><I k="x" />Remove</button>}
            </div>
          ))}
        </Card>

        <Card title="Skills" action={<button type="button" className="rl-mini" onClick={() => upd((d) => d.skills.push({ l: '', v: '' }))}><I k="plus" />Add row</button>}>
          {r.skills.map((s, i) => (
            <div className="rl-skrow" key={i}>
              <input aria-label="Skill group" value={s.l} onChange={(e) => upd((d) => { d.skills[i].l = e.target.value; })} placeholder="Languages" />
              <input aria-label="Skills" value={s.v} onChange={(e) => upd((d) => { d.skills[i].v = e.target.value; })} placeholder="Python, Java, SQL" />
              <button type="button" className="rl-x" onClick={() => upd((d) => d.skills.splice(i, 1))} aria-label="Remove row"><I k="x" /></button>
            </div>
          ))}
        </Card>

        {[['exp', 'Experience', 'role', 'Role', 'org', 'Company, city', 'Add experience'], ['projects', 'Projects', 'name', 'Project name', 'tech', 'Tech used', 'Add project']].map(([sec, title, k1, l1, k2, l2, add]) => (
          <Card key={sec} title={title} action={<button type="button" className="rl-mini" onClick={() => upd((d) => d[sec].push(sec === 'exp' ? { role: '', org: '', dates: '', bullets: '' } : { name: '', tech: '', bullets: '' }))}><I k="plus" />{add}</button>}>
            {r[sec].length === 0 && <p className="rl-note">Nothing here yet. {sec === 'exp' ? 'Internships, freelance and part-time work go here.' : 'Add 2 or 3 of your best projects.'}</p>}
            {r[sec].map((x, i) => (
              <div className="rl-sub" key={i}>
                <div className="rl-fg">
                  <Field label={l1}><input value={x[k1]} onChange={(e) => upd((d) => { d[sec][i][k1] = e.target.value; })} /></Field>
                  <Field label={l2}><input value={x[k2]} onChange={(e) => upd((d) => { d[sec][i][k2] = e.target.value; })} /></Field>
                  {sec === 'exp' && <Field label="Dates" wide><input value={x.dates} onChange={(e) => upd((d) => { d.exp[i].dates = e.target.value; })} placeholder="Jun 2025 - Aug 2025" /></Field>}
                  <Field label="Bullets (one per line)" wide><textarea rows={4} value={x.bullets} onChange={(e) => upd((d) => { d[sec][i].bullets = e.target.value; })} placeholder="Reduced load time by 40% by ..." /></Field>
                </div>
                <button type="button" className="rl-rm" onClick={() => upd((d) => d[sec].splice(i, 1))}><I k="x" />Remove</button>
              </div>
            ))}
          </Card>
        ))}

        <Card title="Achievements and extras">
          <Field label="One per line" wide><textarea rows={3} value={r.extras} onChange={(e) => upd((d) => { d.extras = e.target.value; })} placeholder="Hackathon wins, ranks, certifications, leadership" /></Field>
        </Card>
      </div>

      <aside className="rl-col rl-side">
        <div className="rl-sidebar">
          <div className="rl-prevbar">
            <span className={`rl-fit${over ? ' bad' : ' ok'}`}>{over ? 'Over 1 page. Trim it.' : filled ? 'Fits 1 page' : 'Preview'}</span>
            <div className="rl-swatches" role="group" aria-label="Accent colour">
              {ACCENTS.map((a) => <button type="button" key={a} style={{ '--c': a }} className={tpl.accent === a ? 'on' : ''} onClick={() => setTpl({ ...tpl, accent: a })} aria-label={`Accent ${a}`} aria-pressed={tpl.accent === a} />)}
            </div>
            <div className="rl-seg" role="group" aria-label="Font">
              {[['sans', 'Sans'], ['serif', 'Serif']].map(([k, l]) => <button type="button" key={k} className={tpl.font === k ? 'on' : ''} aria-pressed={tpl.font === k} onClick={() => setTpl({ ...tpl, font: k })}>{l}</button>)}
            </div>
          </div>
          <div className="rl-layouts" role="group" aria-label="Layout" style={{ '--pa': tpl.accent }}>
            {LAYOUTS.map(([k, l]) => <button type="button" key={k} className={tpl.layout === k ? 'on' : ''} aria-pressed={tpl.layout === k} onClick={() => setTpl({ ...tpl, layout: k })}><LayoutThumb k={k} /><span>{l}</span></button>)}
          </div>
          <div className="rl-sheetwrap"><ResumePaper r={r} tpl={tpl} innerRef={paperRef} /></div>
          <div className="rl-actions">
            <button type="button" className="rl-solid" onClick={() => window.print()} disabled={!filled}><I k="print" />Print / save PDF</button>
            <button type="button" className="rl-ghost" onClick={() => download('txt')} disabled={!filled || !!toolBusy}><I k="download" />.txt</button>
            <button type="button" className="rl-ghost" onClick={() => download('docx')} disabled={!filled || !!toolBusy}><I k="download" />.docx</button>
            <button type="button" className="rl-ghost" onClick={() => copy(text, 'Resume text copied')} disabled={!filled}><I k="copy" />Copy</button>
          </div>
          <div className="rl-actions">
            <button type="button" className={`rl-ghost${confirm === 'reset' ? ' danger' : ''}`} onClick={reset} disabled={!filled}>{confirm === 'reset' ? 'Tap again to clear everything' : 'Clear resume'}</button>
            {confirm === 'reset' && <button type="button" className="rl-ghost" onClick={() => setConfirm('')}>Cancel</button>}
          </div>
          <p className="rl-note">In the print window choose Save as PDF and turn off Headers and footers. Your resume is saved privately to your OPAI account. PDF uses your browser print layout.</p>
        </div>
      </aside>
    </div>
  );

  /* ---------------- MODELS ---------------- */
  const models = (
    <div>
      <div className="rl-disc" role="note"><I k="warn" /><p>{DISCLAIMER}</p></div>
      <div className="rl-models">
        {MODELS.map((m) => (
          <article key={m.id} className="rl-model" style={{ '--ma': m.accent }}>
            <div className="rl-model-h">
              <span className="rl-mono" aria-hidden="true">{m.mono}</span>
              <div><h3>{m.name}</h3><small>{m.tag}</small></div>
            </div>
            <p className="rl-tagline">{m.tagline}</p>
            <h4>What this model shows</h4>
            <ul>{m.lookFor.map((x) => <li key={x}>{x}</li>)}</ul>
            <div className="rl-kw">{m.keywords.slice(0, 7).map((k) => <span key={k}>{pretty(k)}</span>)}</div>
            <div className="rl-actions">
              <button type="button" className="rl-ghost" onClick={() => setPreview(m)}><I k="eye" />Preview</button>
              <button type="button" className="rl-solid" onClick={() => useModel(m)}>{confirm === m.id ? 'Replace my resume?' : 'Use this model'}</button>
            </div>
            {confirm === m.id && <p className="rl-note warn">This overwrites what is in Build. <button type="button" className="rl-link" onClick={() => setConfirm('')}>Cancel</button></p>}
          </article>
        ))}
      </div>
      <p className="rl-note center">Models are written for software engineering students. Company names are used only to describe what each one tends to value. OPAI is not affiliated with any of them.</p>
    </div>
  );

  /* ---------------- ANALYSE ---------------- */
  const onFile = async (f) => {
    if (!f || toolLock.current) return;
    setBusy(true);
    await runTool('extract', async () => {
      const out = await extractResume(f);
      setPasted(out.text); setSrc('paste'); setToast(out.truncated ? 'Text loaded (truncated to 40,000 characters)' : 'Resume text loaded');
    });
    setBusy(false);
  };

  const acompany = MODELS.find((m) => m.id === aco);
  const aText = src === 'built' ? text : pasted;
  const akw = useMemo(() => [...new Set([...(acompany ? acompany.keywords : []), ...jdTerms(ajd)])], [acompany, ajd]);
  const localResult = useMemo(() => (aText.trim().length >= 30 ? analyse(aText, { keywords: akw, label: acompany?.name || (ajd.trim() ? 'the job description' : '') }) : null), [aText, akw, acompany, ajd]);
  const analysisKey = JSON.stringify([aText, akw]);
  useEffect(() => {
    if (tab !== 'analyse' || !localResult) return undefined;
    let live = true;
    setAnalysisError('');
    const t = setTimeout(() => {
      resumeApi('/analyse', 'POST', { text: aText, keywords: akw }).then(out => {
        if (live) setServerResult({ ...out, key: analysisKey });
      }).catch(e => { if (live) setAnalysisError(e.message || 'Server analysis unavailable.'); });
    }, 650);
    return () => { live = false; clearTimeout(t); };
  }, [tab, analysisKey, analysisAttempt]);
  const verified = serverResult?.key === analysisKey ? serverResult : null;
  // Preserve the original Score / What to do / Keywords cards. Server results replace
  // the browser checklist when available; local preview remains explicitly labelled.
  const res = verified ? {
    ...verified,
    stats: { words: verified.words, bullets: verified.bullets },
    hasTarget: akw.length > 0,
    find: verified.tips.map(m => ({ t: 'fix', m })),
  } : localResult;

  const analyseTab = (
    <div className="rl-two even">
      <div className="rl-col">
        <Card title="Your resume">
          <div className="rl-seg wide" role="group" aria-label="Source">
            <button type="button" className={src === 'built' ? 'on' : ''} aria-pressed={src === 'built'} onClick={() => setSrc('built')}>From Build</button>
            <button type="button" className={src === 'paste' ? 'on' : ''} aria-pressed={src === 'paste'} onClick={() => setSrc('paste')}>Paste or upload</button>
          </div>
          {src === 'built' ? (
            <p className="rl-note">{filled ? `Using the resume in Build (${text.split(/\s+/).length} words).` : 'Your Build resume is empty. Fill it in, or switch to Paste or upload.'}</p>
          ) : (
            <>
              <textarea className="rl-big" rows={11} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste your resume text here. Bullets starting with - or • work best." aria-label="Resume text" />
              <div className="rl-actions">
                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
                <button type="button" className="rl-ghost" onClick={() => fileRef.current?.click()} disabled={busy || !!toolBusy}><I k="upload" />{busy ? 'Reading...' : 'Upload PDF, DOCX or TXT'}</button>
                {pasted && <button type="button" className="rl-ghost" onClick={() => setPasted('')}>Clear</button>}
              </div>
              <p className="rl-note">Files are sent to the OPAI backend for text extraction (up to 2 MB). Original files are not retained. Extracted text is saved to your private workspace.</p>
            </>
          )}
        </Card>
        <Card title="Check it against a target">
          <Field label="Company model" wide>
            <select value={aco} onChange={(e) => setAco(e.target.value)}>
              <option value="">No company (general check)</option>
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Job description (optional)" wide><textarea rows={6} value={ajd} onChange={(e) => setAjd(e.target.value)} placeholder="Paste the job description. OPAI will pull out the skills it asks for." /></Field>
        </Card>
      </div>

      <div className="rl-col">
        {!res ? (
          <div className="rl-empty"><b>Nothing to analyse yet.</b><span>Add your resume text and the score appears here.</span></div>
        ) : (
          <>
            <Card title="Score">
              <div className="rl-score">
                <ScoreRing score={res.score} />
                <div>
                  <p className="rl-big-t">{res.score >= 80 ? 'Strong resume' : res.score >= 60 ? 'Good, with fixes to make' : 'Needs work'}</p>
                  <p className="rl-note">{res.stats.words} words, {res.stats.bullets} bullets{res.hasTarget ? '' : '. Pick a company or paste a job description to add keyword matching.'}</p>
                  <p className="rl-note">{verified ? verified.method : analysisError ? 'Local preview — server analysis unavailable.' : 'Local preview — checking with OPAI server…'}</p>
                  <p className="rl-note">A rule-based check, not a hiring decision. Use it as a checklist.</p>
                </div>
              </div>
              <ul className="rl-parts">
                {res.parts.map((p) => (
                  <li key={p.label}>
                    <div><span>{p.label}</span><em>{p.notes || ''}</em><b>{Math.round(p.pts)}/{p.max}</b></div>
                    <i><u style={{ width: `${(p.pts / p.max) * 100}%`, background: p.pts / p.max >= 0.75 ? 'var(--ok)' : p.pts / p.max >= 0.45 ? 'var(--warn)' : 'var(--danger)' }} /></i>
                  </li>
                ))}
              </ul>
              {analysisError && !verified && <p className="rl-note warn" role="status">{analysisError} <button type="button" className="rl-link" onClick={() => setAnalysisAttempt(n => n + 1)}>Retry server check</button></p>}
              <div className="rl-actions"><button type="button" className="rl-ghost" disabled={!!toolBusy || aText.trim().length < 30} onClick={() => runAI('review', aText, ajd, '', acompany?.name || '')}>Review with KARNA</button></div>
              <p className="rl-note">Optional AI review sends the selected resume and job description to the configured AI provider.</p>
              {aiResult?.task === 'review' && aiResult.input === aText && aiResult.job === ajd && aiResult.company === (acompany?.name || '') && <p className="rl-ai-text">{aiResult.feedback}</p>}
            </Card>
            <Card title="What to do">
              <ul className="rl-find">
                {[...res.find.filter((f) => f.t === 'fix'), ...res.find.filter((f) => f.t === 'info'), ...res.find.filter((f) => f.t === 'good')].map((f, i) => (
                  <li key={i} className={f.t}><I k={f.t === 'good' ? 'check' : 'warn'} /><span>{f.m}</span></li>
                ))}
              </ul>
              {(res.find.some((f) => /strong verb|weak phrase|number/.test(f.m))) && src === 'built' && <button type="button" className="rl-solid" onClick={() => setTab('improve')}><I k="improve" />Fix bullets in Improve</button>}
            </Card>
            {res.hasTarget && (
              <Card title={`Keywords${acompany ? ` for ${acompany.name}` : ''}`}>
                <p className="rl-note">Only add a keyword if you genuinely have the skill. Recruiters will test it.</p>
                <div className="rl-kw big">
                  {res.matched.map((k) => <span key={k} className="hit"><I k="check" />{pretty(k)}</span>)}
                  {res.missing.map((k) => <span key={k} className="miss">{pretty(k)}</span>)}
                </div>
                {res.missing.length > 0 && src === 'built' && <button type="button" className="rl-ghost" onClick={() => { setTarget((t) => ({ ...t, company: aco, jd: ajd })); setTab('personalize'); }}><I k="target" />Personalize for this target</button>}
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );

  /* ---------------- IMPROVE ---------------- */
  const items = useMemo(() => {
    if (imode === 'paste') return ipaste.split('\n').map((t, idx) => ({ key: `p:${idx}`, idx, text: t, where: '' })).filter((x) => x.text.trim());
    const o = [];
    [['exp', 'Experience', (x) => x.role], ['projects', 'Project', (x) => x.name]].forEach(([sec, nm, head]) => r[sec].forEach((x, i) => x.bullets.split('\n').forEach((t, idx) => { if (t.trim()) o.push({ key: `${sec}:${i}:${idx}`, sec, i, idx, text: t, where: `${nm}: ${head(x) || '(untitled)'}` }); })));
    r.extras.split('\n').forEach((t, idx) => { if (t.trim()) o.push({ key: `extras:${idx}`, sec: 'extras', idx, text: t, where: 'Achievements' }); });
    return o;
  }, [imode, ipaste, r]);

  const setItem = (it, val) => {
    if (imode === 'paste') { const a = ipaste.split('\n'); a[it.idx] = val; setIpaste(a.join('\n')); return; }
    upd((d) => {
      if (it.sec === 'extras') { const a = d.extras.split('\n'); a[it.idx] = val; d.extras = a.join('\n'); return; }
      const a = d[it.sec][it.i].bullets.split('\n'); a[it.idx] = val; d[it.sec][it.i].bullets = a.join('\n');
    });
  };
  const fixAll = () => {
    if (imode === 'paste') { setIpaste(ipaste.split('\n').map((t) => (weakStart(t) ? fixWeak(t) : t)).join('\n')); return; }
    upd((d) => {
      ['exp', 'projects'].forEach((s) => d[s].forEach((x) => { x.bullets = x.bullets.split('\n').map((t) => (weakStart(t) ? fixWeak(t) : t)).join('\n'); }));
      d.extras = d.extras.split('\n').map((t) => (weakStart(t) ? fixWeak(t) : t)).join('\n');
    });
  };
  const issueCount = items.reduce((n, it) => n + (bulletIssues(it.text).length ? 1 : 0), 0);
  const weakCount = items.filter((it) => weakStart(it.text)).length;
  const openingCount = {};
  items.forEach((it) => { const w = (it.text.trim().match(/^[A-Za-z]+/) || [''])[0].toLowerCase(); if (w) openingCount[w] = (openingCount[w] || 0) + 1; });

  const improve = (
    <div className="rl-narrow">
      <div className="rl-seg wide" role="group" aria-label="Bullets from">
        <button type="button" className={imode === 'built' ? 'on' : ''} aria-pressed={imode === 'built'} onClick={() => setImode('built')}>Bullets in Build</button>
        <button type="button" className={imode === 'paste' ? 'on' : ''} aria-pressed={imode === 'paste'} onClick={() => setImode('paste')}>Paste bullets</button>
      </div>
      {imode === 'paste' && (
        <Card title="Paste your bullets, one per line">
          <textarea className="rl-big" rows={6} value={ipaste} onChange={(e) => setIpaste(e.target.value)} placeholder={'Worked on a website for the college club\nResponsible for testing the app'} aria-label="Bullets" />
        </Card>
      )}
      {items.length === 0 ? (
        <div className="rl-empty"><b>No bullets yet.</b><span>{imode === 'built' ? 'Add experience or projects in Build, or paste bullets here.' : 'Paste a few bullets above.'}</span>{imode === 'built' && <button type="button" className="rl-ghost" onClick={() => setTab('build')}>Go to Build</button>}</div>
      ) : (
        <>
          <div className="rl-isum">
            <p><b>{items.length - issueCount}</b> of {items.length} bullets look strong. <b>{issueCount}</b> can be better.</p>
            <button type="button" className="rl-solid" onClick={fixAll} disabled={!weakCount}><I k="wand" />Fix {weakCount} weak opening{weakCount === 1 ? '' : 's'}</button>
          </div>
          <p className="rl-note">A good bullet: strong verb, what you did, how, and a number. For example: <i>Cut report time from 52 to 14 minutes by parallelizing the pipeline.</i></p>
          <ul className="rl-bl">
            {items.map((it) => {
              const iss = bulletIssues(it.text);
              const needVerb = iss.some((x) => x.k === 'weak' || x.k === 'verb');
              const w0 = (it.text.trim().match(/^[A-Za-z]+/) || [''])[0].toLowerCase();
              return (
                <li key={it.key} className={iss.length ? 'bad' : 'good'}>
                  {it.where && <small>{it.where}</small>}
                  <textarea rows={2} value={it.text} onChange={(e) => setItem(it, e.target.value)} aria-label="Bullet" />
                  {iss.length === 0 && openingCount[w0] < 3 && <p className="rl-ok"><I k="check" />Looks strong.</p>}
                  {iss.length === 0 && openingCount[w0] >= 3 && <p className="rl-ok warn"><I k="warn" />Strong, but {openingCount[w0]} bullets start with "{w0}". Vary the verbs.</p>}
                  {iss.length > 0 && <ul className="rl-iss">{iss.map((x) => <li key={x.k}><I k="warn" />{x.msg}</li>)}</ul>}
                  {needVerb && (
                    <div className="rl-verbs" role="group" aria-label="Replace opening verb">
                      <span>Start with:</span>
                      {suggestVerbs(it.text).map((v) => <button type="button" key={v} onClick={() => setItem(it, swapVerb(it.text, v))}>{v}</button>)}
                    </div>
                  )}
                  <div className="rl-actions"><button className="rl-ghost" disabled={!!toolBusy || it.text.trim().length < 3} onClick={() => runAI('rewrite', it.text, '', '', '', `${imode}:${it.key}`)}>Rewrite with KARNA</button></div>
                  {aiResult?.task === 'rewrite' && aiResult.key === `${imode}:${it.key}` && aiResult.input === it.text && <div className="rl-ai-result"><p className="rl-ai-text">{aiResult.suggestion}</p><p className="rl-note">{aiResult.feedback} Verify all facts before applying.</p><button className="rl-solid" onClick={() => { setItem(it, aiResult.suggestion); setAiResult(null); }}>Use this rewrite</button></div>}
                  {iss.some((x) => x.k === 'num') && <p className="rl-tip">Try: Accomplished <b>[what]</b>, measured by <b>[number]</b>, by doing <b>[how]</b>. Only use numbers that are true.</p>}
                </li>
              );
            })}
          </ul>
          {imode === 'paste' && <div className="rl-actions"><button type="button" className="rl-ghost" onClick={() => copy(ipaste, 'Bullets copied')}><I k="copy" />Copy improved bullets</button></div>}
        </>
      )}
    </div>
  );

  /* ---------------- PERSONALIZE ---------------- */
  const pKws = useMemo(() => [...new Set([...(company ? company.keywords : []), ...role.kw, ...jdTerms(target.jd)])], [company, role, target.jd]);
  const pHas = pKws.filter((k) => hasTerm(text, k));
  const pMiss = pKws.filter((k) => !hasTerm(text, k));
  const skillScore = (s) => pKws.filter((k) => hasTerm(s.v, k)).length;
  const sorted = useMemo(() => r.skills.map((s, i) => ({ s, i })).sort((a, b) => skillScore(b.s) - skillScore(a.s) || a.i - b.i), [r.skills, pKws]); // eslint-disable-line react-hooks/exhaustive-deps
  const orderChanged = sorted.some((x, i) => x.i !== i);
  const topSkills = pHas.slice(0, 4).map(pretty);
  const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || '');
  const summaryDraft = topSkills.length ? `${r.title || role.label} with hands-on experience in ${list(topSkills)}.${company ? ` ${company.voice}` : ''}` : '';
  const ranked = useMemo(() => {
    const o = [];
    r.exp.forEach((x) => lines(x.bullets).forEach((b) => o.push({ b, where: x.role || 'Experience', n: pKws.filter((k) => hasTerm(b, k)).length })));
    r.projects.forEach((x) => lines(x.bullets).forEach((b) => o.push({ b, where: x.name || 'Project', n: pKws.filter((k) => hasTerm(`${b} ${x.tech}`, k)).length, proj: x.name })));
    return o.sort((a, b) => b.n - a.n);
  }, [r, pKws]);
  const bestProj = ranked.find((x) => x.proj);
  const edu0 = r.edu[0] || {};
  const cover = `Dear Hiring Team,\n\nI am ${r.name || '[your name]'}${edu0.degree ? `, studying ${edu0.degree}` : ', a student'}${edu0.school ? ` at ${edu0.school}` : ''}. I am applying for the ${role.label} role${company ? ` at ${company.name}` : ''}.\n\n${bestProj ? `In ${bestProj.proj}, I ${lowerFirst(bestProj.b)}. ` : ''}${topSkills.length ? `I work most with ${list(topSkills)}, and I am keen to apply them to real problems. ` : ''}\n\nI have attached my resume and would welcome the chance to talk.\n\nThank you,\n${r.name || '[your name]'}`;

  const addPicked = () => {
    if (!pick.length) return;
    upd((d) => {
      const g = d.skills.find((s) => s.l === 'Also familiar with');
      const add = pick.map(pretty).join(', ');
      if (g) g.v = g.v ? `${g.v}, ${add}` : add; else d.skills.push({ l: 'Also familiar with', v: add });
    });
    setToast(`Added ${pick.length} skill${pick.length > 1 ? 's' : ''}`);
    setPick([]);
  };

  const personalize = (
    <div className="rl-two even">
      <div className="rl-col">
        <Card title="Pick a target">
          <Field label="Company model" wide>
            <select value={target.company} onChange={(e) => setTarget({ ...target, company: e.target.value })}>
              <option value="">Other company (use job description)</option>
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Role" wide>
            <select value={target.role} onChange={(e) => setTarget({ ...target, role: e.target.value })}>
              {ROLES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </Field>
          <Field label="Job description (optional)" wide><textarea rows={7} value={target.jd} onChange={(e) => setTarget({ ...target, jd: e.target.value })} placeholder="Paste the job posting to tailor the resume to it." /></Field>
        </Card>
        {company && (
          <Card title={`Keep in mind for ${company.name}`}>
            <ul className="rl-tips">{[...company.lookFor, ...company.format].map((x) => <li key={x}><I k="check" />{x}</li>)}</ul>
            <button type="button" className="rl-ghost" onClick={() => setPreview(company)}><I k="eye" />See the {company.name} model</button>
          </Card>
        )}
      </div>

      <div className="rl-col">
        {!filled ? (
          <div className="rl-empty"><b>Build your resume first.</b><span>Personalizing works on the resume in Build.</span><button type="button" className="rl-ghost" onClick={() => setTab('build')}>Go to Build</button></div>
        ) : (
          <>
            <Card title="KARNA target intelligence">
              <button className="rl-solid" disabled={!!toolBusy || text.trim().length < 3} onClick={() => runAI('tailor', text, target.jd, role.label, company?.name || '')}>Generate tailored summary & cover letter</button>
              <p className="rl-note">Sends the current resume and target to KARNA's AI provider. No changes are applied automatically.</p>
              {aiResult?.task === 'tailor' && aiResult.input === text && aiResult.job === target.jd && aiResult.role === role.label && aiResult.company === (company?.name || '') && <div className="rl-ai-result"><p className="rl-ai-text">{aiResult.feedback}</p>{aiResult.suggestion && <><h4>Suggested summary</h4><p className="rl-ai-text">{aiResult.suggestion}</p><button className="rl-ghost" onClick={() => { upd(d => { d.summary = aiResult.suggestion; }); }}>Apply reviewed summary</button></>}{aiResult.cover_letter && <><h4>Cover letter</h4><p className="rl-ai-text">{aiResult.cover_letter}</p><button className="rl-ghost" onClick={() => copy(aiResult.cover_letter)}>Copy cover letter</button></>}</div>}
            </Card>
            <Card title="Keywords for this target">
              <p className="rl-note">{pHas.length} of {pKws.length} already in your resume. Tick only what you truly know.</p>
              <div className="rl-kw big">{pHas.map((k) => <span key={k} className="hit"><I k="check" />{pretty(k)}</span>)}</div>
              {pMiss.length > 0 && (
                <div className="rl-picks" role="group" aria-label="Missing keywords">
                  {pMiss.map((k) => (
                    <label key={k} className={pick.includes(k) ? 'on' : ''}>
                      <input type="checkbox" checked={pick.includes(k)} onChange={() => setPick((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))} />{pretty(k)}
                    </label>
                  ))}
                </div>
              )}
              {pMiss.length > 0 && <button type="button" className="rl-solid" onClick={addPicked} disabled={!pick.length}><I k="plus" />Add {pick.length || ''} to skills</button>}
            </Card>

            <Card title="Summary draft">
              {summaryDraft ? (
                <>
                  <p className="rl-draft">{summaryDraft}</p>
                  <div className="rl-actions">
                    <button type="button" className="rl-solid" onClick={() => { upd((d) => { d.summary = summaryDraft; }); setToast('Summary updated'); }}>Use as my summary</button>
                    <button type="button" className="rl-ghost" onClick={() => copy(summaryDraft)}><I k="copy" />Copy</button>
                  </div>
                  <p className="rl-note">Built only from skills already in your resume. Edit it so it sounds like you.</p>
                </>
              ) : <p className="rl-note">Add your skills in Build and a summary draft appears here.</p>}
            </Card>

            <Card title="Skills order">
              <p className="rl-note">Put the groups that match this target first.</p>
              <ol className="rl-order">{sorted.map(({ s, i }) => <li key={i}><b>{s.l || 'Skills'}</b><span>{skillScore(s)} match{skillScore(s) === 1 ? '' : 'es'}</span></li>)}</ol>
              <button type="button" className="rl-ghost" disabled={!orderChanged} onClick={() => { upd((d) => { d.skills = sorted.map((x) => x.s); }); setToast('Skills reordered'); }}>{orderChanged ? 'Apply this order' : 'Already in the best order'}</button>
            </Card>

            {ranked.length > 0 && (
              <Card title="Bullets that matter most">
                <p className="rl-note">Put the strongest bullets first under each role. Trim the ones with no match if you run out of space.</p>
                <ul className="rl-rank">
                  {ranked.slice(0, 5).map((x, i) => <li key={i}><span className="n">{x.n}</span><div><p>{x.b}</p><small>{x.where}</small></div></li>)}
                </ul>
                {ranked.filter((x) => x.n === 0).length > 0 && <p className="rl-note warn">{ranked.filter((x) => x.n === 0).length} bullet{ranked.filter((x) => x.n === 0).length > 1 ? 's' : ''} match none of the target keywords.</p>}
              </Card>
            )}

            <Card title="Cover note draft">
              <pre className="rl-cover">{cover}</pre>
              <div className="rl-actions"><button type="button" className="rl-ghost" onClick={() => copy(cover, 'Cover note copied')}><I k="copy" />Copy</button></div>
            </Card>
          </>
        )}
      </div>
    </div>
  );

  /* ---------------- shell ---------------- */
  const body = { models, build, analyse: analyseTab, improve, personalize }[tab];

  return (
    <>
      <div className="rl-page">
        <div className="rl-bg" aria-hidden="true"><i /><i /><i /></div>
        <div className="rl-wrap">
          <div className="rl-top">
            <a className="rl-back" href="/menu">&larr; OPAI Space</a>
            <div className="rl-title">Resume Lab<span>Create, analyse, improve, personalize</span></div>
            <ThemeToggle />
          </div>

          <div className="rl-hero">
            <div className="rl-hero-l">
              <p className="rl-kicker">Resume Lab</p>
              <h1>Build a resume that <em>gets read.</em></h1>
              <p className="rl-lede">Start from an OPAI model for the big tech companies, make it yours, check it, sharpen every bullet and tailor it to the role.</p>
            </div>
            <div className="rl-art" aria-hidden="true"><img src="/assets/landing/resume.webp" alt="" loading="eager" /></div>
          </div>

          <details className="rl-cloud" open={saveError || undefined}>
            <summary>Private workspace <span role="status" className="rl-note">{saveError ? 'Save failed' : saveLabel}</span></summary>
            <div className="rl-card rl-cloud-inner">
            <div className="rl-actions"><button className="rl-solid" disabled={saveBusy || versionBusy} onClick={() => saveWorkspace()}>Save now</button><button className="rl-ghost" disabled={saveBusy || versionBusy || !!toolBusy} onClick={deleteWorkspace}>Delete workspace</button></div>
            {saveError && <p className="rl-note warn" role="alert">{saveStatus} Your edits remain on screen. If another device changed the resume, copy your edits before reloading.</p>}
            <details><summary>Saved versions ({versions.length}/10)</summary><div className="rl-actions"><input className="rl-version-name" maxLength={80} placeholder="Version name, e.g. SDE internship" value={versionName} onChange={e => setVersionName(e.target.value)} /><button className="rl-ghost" disabled={!versionName.trim() || saveBusy || versionBusy || versions.length >= 10} onClick={() => saveWorkspace(versionName)}>Save version</button></div>
              {versions.map(v => <div className="rl-version-row" key={v.id}><span>{v.name} <small>{new Date(v.created_at).toLocaleDateString()}</small></span><button className="rl-ghost" disabled={saveBusy || versionBusy || !!toolBusy} onClick={() => versionAction(v.id, 'restore')}>Restore</button><button className="rl-ghost" disabled={saveBusy || versionBusy || !!toolBusy} onClick={() => versionAction(v.id, 'delete')}>Delete</button></div>)}
            </details>
            </div>
          </details>
          {toolBusy && <p role="status" className="rl-note">Processing {toolBusy}…</p>}{toolError && <p className="rl-note warn" role="alert">{toolError}</p>}
          <fieldset className="rl-editor-fieldset" disabled={versionBusy}>
          <nav className="rl-tabs" role="tablist" aria-label="Resume Lab">
            {TABS.map(([k, l, ic]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setConfirm(''); }}><I k={ic} /><span>{l}</span></button>
            ))}
          </nav>

          <main className="rl-main">{body}</main>
          </fieldset>
        </div>

        {preview && (
          <div className="rl-modal" role="dialog" aria-modal="true" aria-label={`${preview.name} model resume`} onClick={(e) => { if (e.target === e.currentTarget) setPreview(null); }}>
            <div className="rl-mbox">
              <div className="rl-mh">
                <div><h3>{preview.name} model</h3><p>OPAI suggested sample. Not an official {preview.name} template.</p></div>
                <button type="button" className="rl-x" onClick={() => setPreview(null)} aria-label="Close preview"><I k="x" /></button>
              </div>
              <div className="rl-mbody">
                <div className="rl-sheetwrap"><ResumePaper r={preview.resume} tpl={{ font: 'sans', accent: preview.accent }} /></div>
                <div className="rl-mside">
                  <h4>How this model is written</h4>
                  <ul className="rl-tips">{preview.format.map((x) => <li key={x}><I k="check" />{x}</li>)}</ul>
                  <h4>Keywords it uses</h4>
                  <div className="rl-kw">{preview.keywords.map((k) => <span key={k}>{pretty(k)}</span>)}</div>
                  <p className="rl-note warn">Sample content is made up. Replace every detail with your own. Use at your own risk.</p>
                  <button type="button" className="rl-solid" onClick={() => useModel(preview)}>{confirm === preview.id ? 'Yes, replace my resume' : 'Use this model'}</button>
                  {confirm === preview.id && <p className="rl-note warn">This overwrites what is in Build.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className={`rl-toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
      </div>
      {createPortal(<div className="rl-printroot"><ResumePaper r={r} tpl={tpl} /></div>, document.body)}
    </>
  );
}
