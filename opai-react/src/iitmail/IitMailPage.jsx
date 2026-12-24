import { useEffect, useMemo, useRef, useState } from 'react';
import './iitmail.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { AREAS, PROFS } from './data.js';
import { CLOSINGS, DEF_BODY, DEF_SUBJECT, GREETINGS, PRESETS, SUBJECTS, TOKENS, countWords, shortName } from './templates.js';
import { api, uploadFile } from '../lib/api.js';

initTheme();

/* ---------- data ---------- */
const LIST = PROFS.map(([id, name, email, inst, area, was, line]) => ({
  id, name, email, inst, area, was: !!was, line,
  ini: name.replace(/^(Prof\.?|Dr\.?)\s+/i, '').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?',
}));
const BY_ID = Object.fromEntries(LIST.map((p) => [p.id, p]));
const INSTS = [...new Set(LIST.map((p) => p.inst))].sort();
const AREA_N = LIST.reduce((m, p) => ((m[p.area] = (m[p.area] || 0) + 1), m), {});
const EMAILED_N = LIST.filter((p) => p.was).length;

/* Used when a professor has no personal line in the dataset. Editable per professor in the list tab. */
const DEFAULT_LINE = {
  ml: "I am especially interested in machine learning and would love to learn from the research your group is doing.",
  systems: "I am especially interested in computer systems and would love to learn from the research your group is doing.",
  cv: "I am especially interested in computer vision and would love to learn from the research your group is doing.",
  nlp: "I am especially interested in natural language processing and would love to learn from the research your group is doing.",
  data: "I am especially interested in data science and would love to learn from the research your group is doing.",
  robotics: "I am especially interested in robotics and would love to learn from the research your group is doing.",
  other: "I came across your research and would love to learn from the work your group is doing.",
};

const DEF_STYLE = { greeting: 'Dear', closing: 'Warm regards' };
const DEF_SENDER = { name: '', college: '', year: '', links: '', about: '' };
const MAX_CV = 10 * 1024 * 1024; // the server refuses bigger attachments

/* ---------- storage ---------- */
const KEY = 'opai-iitmail-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

/* ---------- icons ---------- */
const P = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 8 8 6 8-6" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  spark: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  clip: <path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.5 3.5 0 0 1 5 5L10 17.5a2 2 0 0 1-3-3L14.5 7" />,
};
const I = ({ k, fill }) => (
  <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>
);

function Hl({ text, q }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

/* ---------- compose ---------- */
function fill(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? ''));
}
function build(p, s, subject, body, custom, style = DEF_STYLE) {
  const lineText = (custom[p.id] ?? '').trim() || p.line || DEFAULT_LINE[p.area] || DEFAULT_LINE.other;
  const vars = {
    name: p.name, short: shortName(p.name), area: (AREAS[p.area] || 'your field').toLowerCase(),
    sender: s.name || '[Your name]', college: s.college || '[Your college]', year: s.year || '[year]',
    line: lineText, links: s.links, greeting: style.greeting, closing: style.closing,
  };
  return {
    to: p.email, lineText,
    subject: fill(subject, vars).trim(),
    body: fill(body, vars).replace(/\n{3,}/g, '\n\n').trim(),
  };
}

/* ---------- page ---------- */
export default function IitMailPage() {
  const saved = useMemo(load, []);
  const [q, setQ] = useState('');
  const [inst, setInst] = useState('');
  const [area, setArea] = useState('');
  const [hideWas, setHideWas] = useState(true);
  const [sel, setSel] = useState(() => (saved.sel || []).filter((id) => BY_ID[id]));
  const [done, setDone] = useState(() => new Set((saved.done || []).filter((id) => BY_ID[id])));
  const [custom, setCustom] = useState(saved.custom || {});
  const [sender, setSender] = useState({ ...DEF_SENDER, ...(saved.sender || {}) });
  const [subject, setSubject] = useState(saved.subject || DEF_SUBJECT);
  const [body, setBody] = useState(saved.body || DEF_BODY);
  const [cvId, setCvId] = useState(saved.cvId || '');
  const [style, setStyle] = useState({ ...DEF_STYLE, ...(saved.style || {}) });
  const [hist, setHist] = useState([]); // earlier subject/body, so a preset can be undone
  const [tab, setTab] = useState('list');
  const [pi, setPi] = useState(0);
  const [open, setOpen] = useState(false); // mobile drawer
  const [toast, setToast] = useState('');
  const bodyRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ sel, done: [...done], custom, sender, subject, body, cvId, style })); } catch { /* private mode */ }
  }, [sel, done, custom, sender, subject, body, cvId, style]);

  useEffect(() => {
    const k = (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const selSet = useMemo(() => new Set(sel), [sel]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return LIST.filter((p) => (!inst || p.inst === inst) && (!area || p.area === area) && !(hideWas && p.was && !selSet.has(p.id))
      && (!t || `${p.name} ${p.email} ${p.inst} ${AREAS[p.area]} ${p.line}`.toLowerCase().includes(t)));
  }, [q, inst, area, hideWas, selSet]);

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const addShown = () => {
    const add = shown.filter((p) => !selSet.has(p.id)).map((p) => p.id);
    if (!add.length) return;
    setSel((s) => [...s, ...add]);
    setToast(`Added ${add.length} to your list`);
  };
  const chosen = sel.map((id) => BY_ID[id]).filter(Boolean);
  const ci = Math.max(0, Math.min(pi, chosen.length - 1));
  const cur = chosen[ci];
  const mail = cur ? build(cur, sender, subject, body, custom, style) : null;
  const missing = ['name', 'college', 'year'].filter((k) => !sender[k].trim());

  const remember = () => setHist((h) => [...h.slice(-9), { subject, body }]);
  const applyPreset = (pr) => { remember(); setSubject(pr.subject); setBody(pr.body); setToast(`${pr.label} style applied`); };
  const undo = () => {
    const last = hist[hist.length - 1];
    if (!last) return;
    setSubject(last.subject); setBody(last.body); setHist((h) => h.slice(0, -1)); setToast('Undone');
  };
  const sample = build(cur || chosen[0] || LIST[0], sender, subject, body, custom, style); // what the email looks like for one real professor
  const words = countWords(sample.body);
  const usesStyle = /\{\{(greeting|closing)\}\}/.test(body);
  const checks = [
    { ok: words >= 60 && words <= 180, text: words < 60 ? `Quite short (${words} words). A little context helps.` : words > 180 ? `Long (${words} words). Professors skim, so aim for under 180.` : `Good length (${words} words).` },
    { ok: sample.subject.length > 0 && sample.subject.length <= 70, text: sample.subject.length > 70 ? `Subject is ${sample.subject.length} characters. Under 70 shows fully on a phone.` : 'Subject length is good.' },
    { ok: /\{\{(name|short)\}\}/.test(body), text: /\{\{(name|short)\}\}/.test(body) ? 'Addresses the professor by name.' : 'Does not use the professor\u2019s name. Add the Prof. surname field.' },
    { ok: /\{\{line\}\}/.test(body), text: /\{\{line\}\}/.test(body) ? 'Includes the personal line for their research.' : 'Missing the Personal line field, so every email reads the same.' },
    { ok: !/\[(Your name|Your college|year)\]/.test(sample.subject + sample.body), text: /\[(Your name|Your college|year)\]/.test(sample.subject + sample.body) ? 'Some of your details are still blank above.' : 'Your details are filled in.' },
  ];

  const insert = (tok) => {
    const el = bodyRef.current; const t = `{{${tok}}}`;
    if (!el) { setBody((b) => b + t); return; }
    const a = el.selectionStart ?? body.length; const b = el.selectionEnd ?? a;
    setBody(body.slice(0, a) + t + body.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + t.length, a + t.length); });
  };
  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); setToast(msg); } catch { setToast('Copy blocked by the browser'); }
  };
  const openMail = () => {
    if (!cur || !mail) return;
    window.location.href = `mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
    setDone((d) => new Set(d).add(cur.id));
  };
  

  const hasWork = sel.length > 0 || done.size > 0 || Object.values(custom).some((v) => v && v.trim());
  const clearAll = () => {
    if (!hasWork) return;
    if (!window.confirm(`Clear everything? This removes your ${sel.length} selected professors, the "sent" ticks and your personal lines. Your name, college and email template are kept.`)) return;
    setSel([]); setDone(new Set()); setCustom({}); setPi(0); setTab('list');
    setToast('Cleared');
  };

  /* ---------- Gmail (OAuth): send from the user's own account ---------- */
  const [gm, setGm] = useState({ loading: true, connected: false, email: null, configured: true, remaining: null, unreachable: false, verified: '' });
  const [sending, setSending] = useState('');
  const loadStatus = () => {
    setGm((g) => ({ ...g, loading: true, unreachable: false }));
    api('/gmail/status', { timeout: 60000 }) // a sleeping free server can take ~50 s to wake up
      .then((st) => setGm((g) => ({ ...g, loading: false, connected: st.connected, email: st.email, configured: st.configured, remaining: st.remaining_today })))
      .catch(() => setGm((g) => ({ ...g, loading: false, unreachable: true })));
  };
  useEffect(() => {
    loadStatus();
    if (new URLSearchParams(window.location.search).get('gmail') === 'connected') { setTab('preview'); setToast('Gmail connected'); window.history.replaceState(null, '', '/iit-mail'); }
  }, []);
  const connectGmail = async () => {
    try { window.location.href = (await api('/gmail/connect')).url; } catch (e) { setToast(e.message); }
  };
  const disconnectGmail = async () => {
    if (!window.confirm('Disconnect Gmail? OPAI will lose permission to send for you.')) return;
    try { await api('/gmail/disconnect', { method: 'DELETE' }); setGm((g) => ({ ...g, connected: false, email: null, verified: '' })); setToast('Gmail disconnected'); } catch (e) { setToast(e.message); }
  };
  /* Proves the saved permission still works, without sending anything. */
  const checkGmail = async (quiet) => {
    setGm((g) => ({ ...g, verified: 'checking' }));
    try {
      await api('/gmail/check', { timeout: 60000 });
      setGm((g) => ({ ...g, verified: 'ok' }));
      if (!quiet) setToast('Gmail connection works');
    } catch (e) {
      const gone = /connect again|connect your gmail/i.test(e.message);
      setGm((g) => ({ ...g, verified: 'bad', connected: gone ? false : g.connected }));
      setToast(e.message);
    }
  };
  useEffect(() => { if (tab === 'preview' && gm.connected && !gm.verified) checkGmail(true); }, [tab, gm.connected]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- CV attachment (a PDF/Word file from the user's private storage) ---------- */
  const [files, setFiles] = useState({ loading: true, list: [], error: '' });
  const [uploading, setUploading] = useState(false);
  const cvInput = useRef(null);
  useEffect(() => {
    api('/storage', { timeout: 60000 })
      .then((l) => setFiles({ loading: false, error: '', list: l.filter((f) => /pdf|wordprocessingml/.test(f.content_type) && f.size_bytes <= MAX_CV) }))
      .catch((e) => setFiles({ loading: false, list: [], error: e.message }));
  }, []);
  const cv = files.list.find((f) => f.id === cvId) || null;
  useEffect(() => { if (!files.loading && !files.error && cvId && !cv) setCvId(''); }, [files, cvId, cv]);
  const onCvFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/\.(pdf|docx)$/i.test(f.name)) { setToast('Choose a PDF or Word (.docx) file'); return; }
    if (f.size > MAX_CV) { setToast('CV must be 10 MB or smaller'); return; }
    setUploading(true);
    try {
      const d = await uploadFile(f, 'resumes');
      setFiles((x) => ({ ...x, error: '', list: [d, ...x.list] }));
      setCvId(d.id);
      setToast('CV added and selected');
    } catch (err) { setToast(err.message); }
    setUploading(false);
  };
  const promisesCv = /attach\w*[^.]{0,30}\b(cv|resume)\b/i.test(body);

  /* ---------- KARNA writes the personal line ---------- */
  const [writing, setWriting] = useState(''); // '' | professor id | 'all'
  const writeLines = async (profs) => {
    const r = await api('/iitmail/ai/lines', {
      method: 'POST', timeout: 90000,
      body: {
        sender: { name: sender.name.trim(), year: sender.year.trim(), college: sender.college.trim(), about: (sender.about || '').trim() },
        professors: profs.map((p) => ({ id: p.id, name: p.name, inst: p.inst, area: AREAS[p.area] || '', hint: (p.line || '').slice(0, 300) })),
      },
    });
    setCustom((c) => ({ ...c, ...r.lines }));
    return Object.keys(r.lines).length;
  };
  const writeOne = async (p) => {
    if (writing) return;
    setWriting(p.id);
    try { await writeLines([p]); setToast(`KARNA wrote a line for ${p.name}`); } catch (e) { setToast(e.message); }
    setWriting('');
  };
  const writeAll = async () => {
    const todo = chosen.filter((p) => !(custom[p.id] ?? '').trim()); // never overwrite a line you wrote yourself
    if (!todo.length || writing) return;
    setWriting('all');
    let n = 0;
    try {
      for (let i = 0; i < todo.length; i += 8) {
        n += await writeLines(todo.slice(i, i + 8));
        setToast(`KARNA wrote ${n} of ${todo.length}`);
      }
    } catch (e) { setToast(n ? `Wrote ${n}, then stopped: ${e.message}` : e.message); }
    setWriting('');
  };

  /* ---------- sending ---------- */
  const sendOne = async (p, test) => {
    const m = build(p, sender, subject, body, custom, style);
    const r = await api('/gmail/send', {
      method: 'POST', timeout: 60000,
      body: { to: test ? gm.email : m.to, subject: test ? `[TEST] ${m.subject}` : m.subject, body: m.body, from_name: sender.name.trim() || null, attachment_id: cv ? cv.id : null },
    });
    if (!test) setDone((d) => new Set(d).add(p.id));
    setGm((g) => ({ ...g, remaining: r.remaining_today }));
  };
  const sendCurrent = async () => {
    if (!cur || sending || missing.length) return;
    setSending('one');
    try { await sendOne(cur); setToast(`Sent to ${cur.name}`); } catch (e) { setToast(e.message); }
    setSending('');
  };
  const sendTest = async () => {
    if (!cur || sending || missing.length) return;
    setSending('test');
    try { await sendOne(cur, true); setToast(`Test sent to ${gm.email}. Check your inbox.`); } catch (e) { setToast(e.message); }
    setSending('');
  };
  /* Send all: one email per professor, from the user's Gmail. A bad address or a Gmail hiccup skips that one and goes on;
     a limit, a lost connection or a lost login stops the run. Stop works between emails. Failed ones stay unsent, so pressing Send again retries only them. */
  const [run, setRun] = useState(null); // { n, total, failed: [{ name, msg }] }
  const stopRef = useRef(false);
  const FATAL = /daily limit|rate-limiting|connect (again|your gmail)|could not verify your login|not signed in|not configured/i;
  const sendAll = async () => {
    let todo = chosen.filter((p) => !done.has(p.id));
    if (!todo.length || sending || missing.length) return;
    if (gm.remaining != null && todo.length > gm.remaining) {
      if (gm.remaining <= 0) { setToast('Daily Gmail limit reached. Try again tomorrow.'); return; }
      if (!window.confirm(`Only ${gm.remaining} more emails can go out today. Send the first ${gm.remaining} now and the other ${todo.length - gm.remaining} tomorrow?`)) return;
      todo = todo.slice(0, gm.remaining);
    }
    if (!window.confirm(`Send ${todo.length} separate emails from ${gm.email}${cv ? ` with ${cv.filename} attached` : ' with NO attachment'}? You cannot undo this. Keep this tab open until it finishes.`)) return;
    stopRef.current = false;
    setSending('all');
    const failed = [];
    let n = 0;
    setRun({ n, total: todo.length, failed });
    for (const p of todo) {
      if (stopRef.current) break;
      try { await sendOne(p); n += 1; } catch (e) {
        failed.push({ name: p.name, msg: e.message });
        if (FATAL.test(e.message)) { setToast(`Stopped: ${e.message}`); break; }
      }
      setRun({ n, total: todo.length, failed: [...failed] });
      await new Promise((r) => setTimeout(r, 1500));
    }
    setRun({ n, total: todo.length, failed: [...failed], finished: true, stopped: stopRef.current });
    setSending('');
    setToast(`Sent ${n} of ${todo.length}${failed.length ? `, ${failed.length} not sent` : ''}`);
  };

  return (
    <div className="im-page">
      <div className="im-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="im-wrap">
        <div className="im-top">
          <a className="im-back" href="/menu">&larr; OPAI Space</a>
          <div className="im-title">IIT Internship Mail<span>Research internships</span></div>
          <div className="im-tools">
            <button type="button" className="im-listbtn" onClick={() => setOpen(true)} aria-label={`Open your list, ${sel.length} selected`}>
              <I k="list" />{sel.length > 0 && <b>{sel.length}</b>}
            </button>
            <ThemeToggle />
          </div>
        </div>

        <section className="im-hero">
          <div className="im-hero-l">
            <p className="im-kicker">IIT internship mail</p>
            <h1>Write once. <em>Reach the right professors.</em></h1>
            <p className="im-sub">Search {LIST.length} faculty across {INSTS.length} IITs and NITs, add the ones you want, and send each a short email with a line written for their research.</p>
            <ol className="im-steps">
              <li className={gm.connected ? 'ok' : ''}><b>{gm.connected ? <I k="check" /> : 1}</b>
                {gm.connected ? <>Gmail connected</> : gm.configured && !gm.unreachable ? <button type="button" className="im-stepbtn" onClick={connectGmail} disabled={gm.loading}>Connect your Gmail</button> : <>Connect your Gmail</>}
              </li>
              <li><b>2</b>Add professors</li>
              <li><b>3</b>Write your email</li>
              <li><b>4</b>Send all from Gmail</li>
            </ol>
          </div>
          <div className="im-art" aria-hidden="true">
            <img src="/assets/landing/network.webp" alt="" decoding="async" />
            <span className="im-float a"><b>{LIST.length}</b> professors</span>
            <span className="im-float b"><b>{sel.length}</b> in your list</span>
          </div>
        </section>

        <div className="im-grid">
          {/* ---------- directory ---------- */}
          <section className="im-dir" aria-label="Professor directory">
            <div className="im-bar">
              <label className="im-search">
                <I k="search" />
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, college, area" aria-label="Search professors" />
                {q ? <button type="button" className="im-clear" onClick={() => setQ('')} aria-label="Clear search"><I k="x" /></button> : <kbd>/</kbd>}
              </label>
              <select className="im-select" value={inst} onChange={(e) => setInst(e.target.value)} aria-label="Filter by college">
                <option value="">All colleges</option>
                {INSTS.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="im-chips" role="group" aria-label="Research area">
              <button type="button" className={`im-chip${!area ? ' on' : ''}`} aria-pressed={!area} onClick={() => setArea('')}>All</button>
              {Object.keys(AREAS).filter((k) => AREA_N[k]).map((k) => (
                <button type="button" key={k} className={`im-chip a-${k}${area === k ? ' on' : ''}`} aria-pressed={area === k} onClick={() => setArea(area === k ? '' : k)}>
                  {AREAS[k]}<small>{AREA_N[k]}</small>
                </button>
              ))}
            </div>
            <div className="im-meta">
              <span>{shown.length} shown</span>
              <label className="im-check"><input type="checkbox" checked={hideWas} onChange={(e) => setHideWas(e.target.checked)} />Hide already emailed ({EMAILED_N})</label>
              <button type="button" className="im-link" onClick={addShown} disabled={!shown.some((p) => !selSet.has(p.id))}>Add all shown</button>
            </div>

            <ul className="im-rows">
              {shown.map((p) => {
                const on = selSet.has(p.id);
                return (
                  <li key={p.id} className={`im-row a-${p.area}${on ? ' on' : ''}`}>
                    <span className="im-ava" aria-hidden="true">{p.ini}</span>
                    <div className="im-info">
                      <h3><Hl text={p.name} q={q.trim()} /></h3>
                      <p><Hl text={p.inst} q={q.trim()} /> <i>&middot;</i> <span className="im-ar">{AREAS[p.area]}</span></p>
                      <p className="im-em"><Hl text={p.email} q={q.trim()} /></p>
                      {(p.was || p.line) && (
                        <div className="im-tags">
                          {p.line && <span className="im-tag ok">Personal line</span>}
                          {p.was && <span className="im-tag warn">Emailed before</span>}
                        </div>
                      )}
                    </div>
                    <button type="button" className="im-add" onClick={() => toggle(p.id)} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Add'} ${p.name}`}>
                      <I k={on ? 'check' : 'plus'} /><span>{on ? 'Added' : 'Add'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!shown.length && (
              <div className="im-empty">
                <b>No professor matches.</b>
                <span>Try a shorter search{hideWas ? ', or show the ones you already emailed' : ''}.</span>
                {(q || inst || area) && <button type="button" className="im-ghost" onClick={() => { setQ(''); setInst(''); setArea(''); }}>Clear filters</button>}
              </div>
            )}
          </section>

          {/* ---------- your list / write / preview ---------- */}
          <div className={`im-scrim${open ? ' show' : ''}`} onClick={() => setOpen(false)} />
          <aside className={`im-panel${open ? ' open' : ''}`} aria-label="Your email">
            <div className="im-ph">
              <div className="im-tabs" role="tablist">
                {[['list', `List${sel.length ? ` (${sel.length})` : ''}`], ['write', 'Write'], ['preview', 'Preview']].map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
                ))}
              </div>
              <button type="button" className="im-close" onClick={() => setOpen(false)} aria-label="Close panel"><I k="x" /></button>
            </div>

            <div className={`im-gstrip${gm.connected ? ' on' : ''}`} role="status">
              {gm.loading ? <span><span className="im-dot checking" aria-hidden="true" />Checking Gmail&hellip;</span>
                : gm.unreachable ? <span>Server may be waking up. <button type="button" className="im-link" onClick={loadStatus}>Try again</button></span>
                : !gm.configured ? <span>Gmail sending is not set up on the server yet.</span>
                : gm.connected ? <span><span className={`im-dot ${gm.verified}`} aria-hidden="true" />Sending from <b>{gm.email}</b>{gm.remaining != null ? ` \u00b7 ${gm.remaining} left today` : ''}</span>
                : <><span><b>Step 1.</b> Connect your Gmail so OPAI can send these emails from your own address.</span><button type="button" className="im-solid" onClick={connectGmail}><I k="mail" />Connect Gmail</button></>}
            </div>

            <div className="im-pb">
              {tab === 'list' && (
                chosen.length === 0 ? (
                  <div className="im-empty small"><b>Your list is empty.</b><span>Press Add on a professor to put them here.</span></div>
                ) : (
                  <>
                    <div className="im-karna">
                      <p className="im-hint">KARNA can write one personal line per professor from your name, college and the &ldquo;About you&rdquo; note.{!(sender.about || '').trim() && <> <button type="button" className="im-link" onClick={() => setTab('write')}>Add your note</button> for better lines.</>} Lines you wrote yourself are never overwritten.</p>
                      <button type="button" className="im-ghost" onClick={writeAll} disabled={!!writing || chosen.every((p) => (custom[p.id] ?? '').trim())}><I k="spark" />{writing === 'all' ? 'Writing\u2026' : 'Write lines for all'}</button>
                    </div>
                    <ul className="im-sel">
                      {chosen.map((p) => (
                        <li key={p.id} className={done.has(p.id) ? 'done' : ''}>
                          <div className="im-sel-h">
                            <span className={`im-ava a-${p.area}`} aria-hidden="true">{done.has(p.id) ? <I k="check" /> : p.ini}</span>
                            <div><h4>{p.name}</h4><p>{p.inst}</p></div>
                            <button type="button" className="im-x" onClick={() => toggle(p.id)} aria-label={`Remove ${p.name}`}><I k="x" /></button>
                          </div>
                          <div className="im-line">
                            <div className="im-line-h">
                              <span>Personal line</span>
                              <button type="button" className={`im-kbtn${writing === p.id ? ' busy' : ''}`} onClick={() => writeOne(p)} disabled={!!writing}>
                                <I k="spark" />{writing === p.id ? 'Writing\u2026' : (custom[p.id] ?? '').trim() ? 'Rewrite' : 'Write with KARNA'}
                              </button>
                            </div>
                            <textarea rows={2} aria-label={`Personal line for ${p.name}`} value={custom[p.id] ?? ''} placeholder={p.line || DEFAULT_LINE[p.area] || DEFAULT_LINE.other}
                              onChange={(e) => setCustom((c) => ({ ...c, [p.id]: e.target.value }))} />
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="im-row-btns">
                      <button type="button" className="im-ghost" onClick={() => copy(chosen.map((p) => p.email).join(', '), `Copied ${chosen.length} emails`)}><I k="copy" />Copy emails</button>
                      <button type="button" className="im-ghost im-danger" onClick={clearAll}>Clear all</button>
                      <button type="button" className="im-solid" onClick={() => setTab('write')}>Next: write</button>
                    </div>
                  </>
                )
              )}

              {tab === 'write' && (
                <div className="im-form">
                  <p className="im-hint">Saved in this browser. Fill these once.</p>
                  <div className="im-two">
                    <label>Your name<input value={sender.name} onChange={(e) => setSender({ ...sender, name: e.target.value })} placeholder="Full name" autoComplete="name" /></label>
                    <label>Year<input value={sender.year} onChange={(e) => setSender({ ...sender, year: e.target.value })} placeholder="e.g. 2nd year B.Tech" /></label>
                  </div>
                  <label>College<input value={sender.college} onChange={(e) => setSender({ ...sender, college: e.target.value })} placeholder="College, branch" /></label>
                  <label>Links <small>(optional)</small><input value={sender.links} onChange={(e) => setSender({ ...sender, links: e.target.value })} placeholder="GitHub / LinkedIn / portfolio" /></label>
                  <label>About you <small>(KARNA uses this to write personal lines)</small>
                    <textarea rows={3} maxLength={400} value={sender.about || ''} onChange={(e) => setSender({ ...sender, about: e.target.value })} placeholder="e.g. I built a CNN for plant disease images and enjoy math-heavy machine learning." />
                  </label>
                  <div className="im-cv">
                    <span className="im-cv-t">CV attachment <small>(PDF or Word, up to 10 MB)</small></span>
                    {files.loading ? <p className="im-hint">Loading your files&hellip;</p> : files.error ? (
                      <p className="im-hint">Your file storage is not available right now, so emails will go without a CV. ({files.error})</p>
                    ) : (
                      <>
                        {files.list.length > 0 && (
                          <select className="im-select" value={cvId} onChange={(e) => setCvId(e.target.value)} aria-label="Choose your CV">
                            <option value="">No attachment</option>
                            {files.list.map((f) => <option key={f.id} value={f.id}>{f.filename}</option>)}
                          </select>
                        )}
                        <button type="button" className="im-ghost" onClick={() => cvInput.current?.click()} disabled={uploading}><I k="clip" />{uploading ? 'Uploading\u2026' : files.list.length ? 'Upload another' : 'Upload your CV'}</button>
                        <input ref={cvInput} type="file" hidden accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onCvFile} />
                      </>
                    )}
                  </div>
                  <div className="im-styles">
                    <span className="im-cv-t">Email style <small>(pick one, then edit freely)</small></span>
                    <div className="im-presets" role="group" aria-label="Email styles">
                      {PRESETS.map((pr) => (
                        <button type="button" key={pr.id} className={subject === pr.subject && body === pr.body ? 'on' : ''} aria-pressed={subject === pr.subject && body === pr.body} onClick={() => applyPreset(pr)}>
                          <b>{pr.label}</b><small>{pr.note}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="im-two">
                    <label>Greeting
                      <select className="im-select im-sel2" value={style.greeting} onChange={(e) => setStyle({ ...style, greeting: e.target.value })}>{GREETINGS.map((g) => <option key={g}>{g}</option>)}</select>
                    </label>
                    <label>Closing
                      <select className="im-select im-sel2" value={style.closing} onChange={(e) => setStyle({ ...style, closing: e.target.value })}>{CLOSINGS.map((g) => <option key={g}>{g}</option>)}</select>
                    </label>
                  </div>
                  {!usesStyle && <p className="im-hint">Your email does not use the Greeting or Closing fields yet. Pick an email style above, or add them with the buttons below.</p>}
                  <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} />
                    <span className={`im-count${sample.subject.length > 70 ? ' warn' : ''}`}>{sample.subject.length} characters</span>
                  </label>
                  <div className="im-subs" role="group" aria-label="Subject ideas">
                    {SUBJECTS.map((x) => <button type="button" key={x} onClick={() => { remember(); setSubject(x); }}>{build(cur || chosen[0] || LIST[0], sender, x, '', custom, style).subject}</button>)}
                  </div>
                  <label>Email
                    <textarea ref={bodyRef} rows={14} value={body} onChange={(e) => setBody(e.target.value)} spellCheck />
                    <span className="im-count">{words} words &middot; about {Math.max(1, Math.round(words / 200 * 60))} seconds to read</span>
                  </label>
                  <div className="im-toks" role="group" aria-label="Insert a field">
                    {TOKENS.map(([k, l]) => <button type="button" key={k} onClick={() => insert(k)}>{l}</button>)}
                  </div>
                  <ul className="im-checks" aria-label="Email checklist">
                    {checks.map((c) => <li key={c.text} className={c.ok ? 'ok' : 'warn'}><I k={c.ok ? 'check' : 'x'} /><span>{c.text}</span></li>)}
                    {promisesCv && !cv && <li className="warn"><I k="x" /><span>Says a CV is attached, but none is selected below.</span></li>}
                  </ul>
                  <div className="im-row-btns">
                    <button type="button" className="im-ghost" onClick={undo} disabled={!hist.length}>Undo</button>
                    <button type="button" className="im-ghost" onClick={() => { remember(); setSubject(DEF_SUBJECT); setBody(DEF_BODY); setStyle(DEF_STYLE); }}>Reset</button>
                    <button type="button" className="im-solid" onClick={() => setTab('preview')}>Next: preview</button>
                  </div>
                </div>
              )}

              {tab === 'preview' && (
                !cur ? (
                  <div className="im-empty small"><b>Nothing to preview.</b><span>Add a professor first.</span><button type="button" className="im-ghost" onClick={() => setTab('list')}>Go to list</button></div>
                ) : (
                  <div className="im-prev">
                    <div className="im-pager">
                      <button type="button" onClick={() => setPi(ci - 1)} disabled={ci <= 0} aria-label="Previous"><I k="left" /></button>
                      <span>{ci + 1} of {chosen.length}{done.has(cur.id) ? ' · sent/opened' : ''}</span>
                      <button type="button" onClick={() => setPi(ci + 1)} disabled={ci >= chosen.length - 1} aria-label="Next"><I k="right" /></button>
                    </div>
                    {missing.length > 0 && (
                      <p className="im-warn">Fill in your {missing.map((m) => ({ name: 'name', college: 'college', year: 'year' }[m])).join(', ')} in <button type="button" onClick={() => setTab('write')}>Write</button> first.</p>
                    )}
                    <div className="im-mail">
                      <dl><dt>To</dt><dd>{mail.to}</dd><dt>Subject</dt><dd>{mail.subject}</dd></dl>
                      <pre>{(() => {
                        const i = mail.lineText ? mail.body.indexOf(mail.lineText) : -1;
                        return i < 0 ? mail.body : <>{mail.body.slice(0, i)}<mark title="Personal line for this professor">{mail.lineText}</mark>{mail.body.slice(i + mail.lineText.length)}</>;
                      })()}</pre>
                    </div>
                    <p className={`im-att${cv ? ' on' : ''}`}>
                      <I k="clip" />
                      {cv ? <span>{cv.filename} is attached when you send with Gmail</span> : <span>No CV attached. <button type="button" className="im-link" onClick={() => setTab('write')}>Add one</button></span>}
                    </p>
                    {promisesCv && !cv && <p className="im-warn">Your email says a CV is attached, but none is selected. Add your CV in <button type="button" onClick={() => setTab('write')}>Write</button>, or change that sentence.</p>}
                    {gm.connected ? (
                      <div className="im-gm">
                        <p className="im-hint">
                          <span className={`im-dot ${gm.verified}`} aria-hidden="true" />{gm.verified === 'checking' ? 'checking\u2026' : gm.verified === 'ok' ? 'connection verified' : gm.verified === 'bad' ? 'needs attention' : 'not checked yet'}
                          {' \u00b7 '}<button type="button" className="im-link" onClick={() => checkGmail(false)} disabled={gm.verified === 'checking'}>Check</button>
                          {' \u00b7 '}<button type="button" className="im-link" onClick={disconnectGmail}>Disconnect</button>
                        </p>
                        {run && (
                          <div className={`im-run${run.finished ? ' fin' : ''}`} role="status">
                            <div className="im-bar2"><i style={{ width: `${Math.round(((run.n + run.failed.length) / run.total) * 100)}%` }} /></div>
                            <p>{run.finished ? (run.stopped ? 'Stopped. ' : 'Finished. ') : 'Sending\u2026 '}{run.n} sent of {run.total}{run.failed.length ? `, ${run.failed.length} not sent` : ''}</p>
                            {run.failed.length > 0 && (
                              <ul>{run.failed.map((f, i) => <li key={i}><b>{f.name}</b>: {f.msg}</li>)}</ul>
                            )}
                            {run.finished && run.failed.length > 0 && <p className="im-hint">Not-sent emails stay unsent. Press Send again to retry just those.</p>}
                          </div>
                        )}
                        <div className="im-row-btns">
                          <button type="button" className="im-ghost" disabled={!!sending || missing.length > 0} onClick={sendTest}>{sending === 'test' ? 'Sending\u2026' : 'Send test to me'}</button>
                          <button type="button" className="im-ghost" disabled={!!sending || missing.length > 0 || done.has(cur.id)} onClick={sendCurrent}>{sending === 'one' ? 'Sending\u2026' : done.has(cur.id) ? 'Already sent' : 'Send this one'}</button>
                          {sending === 'all'
                            ? <button type="button" className="im-solid" onClick={() => { stopRef.current = true; }}>Stop after this one</button>
                            : <button type="button" className="im-solid" disabled={!!sending || missing.length > 0 || chosen.every((p) => done.has(p.id))} onClick={sendAll}>{`Send all ${chosen.filter((p) => !done.has(p.id)).length} from Gmail`}</button>}
                        </div>
                      </div>
                    ) : (
                      <>
                        {gm.configured && !gm.loading && !gm.unreachable && (
                          <button type="button" className="im-gmail primary" onClick={connectGmail}><I k="mail" /> Step 1: Connect Gmail to send from your account</button>
                        )}
                        {!gm.loading && !gm.unreachable && !gm.configured && <p className="im-hint">Sending from Gmail is not set up on the server yet.</p>}
                        {!gm.loading && gm.unreachable && (
                          <p className="im-warn">Could not reach the OPAI server. It may be waking up, which can take up to a minute. <button type="button" onClick={loadStatus}>Try again</button></p>
                        )}
                      </>
                    )}
                    <details className="im-alt">
                      <summary>Or use your own mail app instead</summary>
                      <div className="im-row-btns">
                        <button type="button" className="im-ghost" onClick={() => copy(`To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.body}`, 'Email copied')}><I k="copy" />Copy</button>
                        <button type="button" className="im-ghost" onClick={openMail}><I k="mail" />Open in mail app</button>
                      </div>
                    </details>
                    <p className="im-hint">Gmail only gets permission to send mail; it cannot read your inbox. Your CV is attached when one is selected. A draft in your mail app cannot carry it, so attach it by hand there.</p>
                  </div>
                )
              )}
            </div>
          </aside>
        </div>
      </div>
      <div className={`im-toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
