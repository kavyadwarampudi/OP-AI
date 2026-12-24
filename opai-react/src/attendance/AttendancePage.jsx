import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import '../shared/page.css';
import './attendance.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { api } from '../lib/api.js';
import { DAY_LONG, DAY_NAMES, DEFAULT_SCALE, addDays, cgpa, clampTarget, dayIndex, fmt, iso, needed, prune, sgpa, standing, tally } from './calc.js';

initTheme();

const KEY = 'opai-attendance-v1'; // starts with "opai-", so it is also saved to your account and follows you to other devices
const uid = () => Math.random().toString(36).slice(2, 9);
const FRESH = { v: 1, target: 75, subjects: [], slots: [], log: {}, sems: [], scale: DEFAULT_SCALE, goal: '', remaining: '' };
const arr = (v) => (Array.isArray(v) ? v : []);

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || typeof s !== 'object') return FRESH;
    return { ...FRESH, ...s, subjects: arr(s.subjects), slots: arr(s.slots), sems: arr(s.sems), log: s.log && typeof s.log === 'object' ? s.log : {}, scale: { ...DEFAULT_SCALE, ...(s.scale || {}) } };
  } catch { return FRESH; }
}

const ordered = (slots) => slots.map((s, i) => [s, i]).sort(([a, i], [b, j]) => a.day - b.day || (a.start && b.start ? a.start.localeCompare(b.start) : 0) || i - j).map(([s]) => s);
const slotTime = (s) => (s.start ? `${s.start}${s.end ? `\u2013${s.end}` : ''}` : s.label || 'Class');
const pretty = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

/* Phone photos are huge; the reader only needs about 1600px on the long side. */
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const base = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  for (const [k, q] of [[1, 0.85], [1, 0.7], [0.8, 0.6], [0.6, 0.55]]) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * base * k)); c.height = Math.max(1, Math.round(bmp.height * base * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length < 2_300_000) return url;
  }
  throw new Error('That image is too large. Try a smaller photo.');
}

const MARKS = [['p', 'Present'], ['a', 'Absent'], ['c', 'No class']];

export default function AttendancePage() {
  const [s, setS] = useState(load);
  const [tab, setTab] = useState(() => (load().slots.length ? 'attendance' : 'timetable'));
  const [day, setDay] = useState(iso());
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState(null);
  const [fileName, setFileName] = useState('');
  const fileRef = useRef(null);
  const today = iso();

  useEffect(() => { document.title = 'CGPA & Attendance \u00b7 OPAI'; }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, log: prune(s.log, today) })); } catch { /* private mode */ } }, [s, today]);

  const subjectName = (id) => s.subjects.find((x) => x.id === id)?.name || 'Removed subject';
  const daySlots = useMemo(() => ordered(s.slots.filter((x) => x.day === dayIndex(day))), [s.slots, day]);
  const marks = s.log[day] || {};
  const t = useMemo(() => tally(s.log, today), [s.log, today]);
  const rows = useMemo(() => s.subjects.map((sub) => {
    const r = t.by[sub.id] || { p: 0, a: 0, c: 0 };
    return { sub, ...r, total: r.p + r.a, st: standing(r.p, r.p + r.a, s.target) };
  }).sort((x, y) => (x.st.pct ?? 101) - (y.st.pct ?? 101)), [s.subjects, t, s.target]);
  const overall = standing(t.overall.p, t.overall.total, s.target);

  /* ---------- ticking ---------- */
  const mark = (slot, v) => setS((p) => {
    const d = { ...(p.log[day] || {}) };
    if (d[slot.id]?.v === v) delete d[slot.id]; else d[slot.id] = { s: slot.subjectId, v };
    const log = { ...p.log, [day]: d };
    if (!Object.keys(d).length) delete log[day];
    return { ...p, log };
  });
  const markAll = (v) => setS((p) => {
    const d = { ...(p.log[day] || {}) };
    daySlots.forEach((x) => { d[x.id] = { s: x.subjectId, v }; });
    return { ...p, log: { ...p.log, [day]: d } };
  });
  const clearDay = () => setS((p) => { const log = { ...p.log }; delete log[day]; return { ...p, log }; });

  /* ---------- timetable reading ---------- */
  async function read(payload) {
    setBusy(true); setErr(''); setDraft(null);
    try { setDraft(await api('/attendance/timetable', { method: 'POST', body: payload, timeout: 90000 })); }
    catch (e) { setErr(e.message || 'Could not read the timetable. Try again.'); }
    finally { setBusy(false); }
  }
  async function onFile(file) {
    if (!file) return;
    setErr(''); setFileName(file.name);
    try {
      if (/^image\/(jpeg|png|webp)$/.test(file.type)) { setBusy(true); const image = await shrinkImage(file); await read({ image }); return; }
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        setBusy(true);
        const { pdfText } = await import('../academics/pdfText.js');
        const text = (await pdfText(file)).trim();
        if (text.length < 20) throw new Error('This PDF has no readable text (it may be a scan). Upload a photo of it instead.');
        await read({ text: text.slice(0, 12000) }); return;
      }
      if (/\.(txt|csv|md)$/i.test(file.name) || file.type.startsWith('text/')) { setBusy(true); await read({ text: (await file.text()).slice(0, 12000) }); return; }
      throw new Error('Use a photo (JPEG, PNG, WebP), a PDF, or a text file. For other formats, paste the text.');
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  function applyDraft() {
    if (!draft) return;
    setS((p) => {
      const byName = new Map(p.subjects.map((x) => [x.name.toLowerCase(), x]));
      const subjects = [...p.subjects];
      const ensure = (name, code = '') => {
        const k = name.toLowerCase();
        if (!byName.has(k)) { const n = { id: uid(), name, code }; byName.set(k, n); subjects.push(n); }
        return byName.get(k);
      };
      draft.subjects.forEach((sb) => ensure(sb.name, sb.code || ''));
      const slots = draft.slots.map((sl) => ({ id: uid(), day: sl.day, start: sl.start, end: sl.end, label: sl.label, subjectId: ensure(sl.subject).id }));
      return { ...p, subjects, slots };
    });
    setDraft(null); setPaste(''); setFileName(''); setTab('attendance');
  }

  /* ---------- timetable editing ---------- */
  const setSlot = (id, patch) => setS((p) => ({ ...p, slots: p.slots.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const addSlot = (d) => setS((p) => (p.subjects.length ? { ...p, slots: [...p.slots, { id: uid(), day: d, start: '', end: '', label: `P${p.slots.filter((x) => x.day === d).length + 1}`, subjectId: p.subjects[0].id }] } : p));
  const delSlot = (id) => setS((p) => ({ ...p, slots: p.slots.filter((x) => x.id !== id) }));
  const [newSub, setNewSub] = useState('');
  const addSub = () => { const n = newSub.trim().slice(0, 80); if (!n || s.subjects.some((x) => x.name.toLowerCase() === n.toLowerCase())) return; setS((p) => ({ ...p, subjects: [...p.subjects, { id: uid(), name: n, code: '' }] })); setNewSub(''); };
  const usedSub = (id) => s.slots.some((x) => x.subjectId === id) || Object.values(s.log).some((d) => Object.values(d).some((e) => e.s === id));
  const resetAll = () => { if (window.confirm('Delete your timetable, all attendance ticks and subjects? This cannot be undone.')) setS((p) => ({ ...p, subjects: [], slots: [], log: {} })); };

  /* ---------- CGPA ---------- */
  const addSem = () => setS((p) => ({ ...p, sems: [...p.sems, { id: uid(), name: `Semester ${p.sems.length + 1}`, courses: [{ id: uid(), name: '', credits: '', grade: '' }] }] }));
  const setSem = (id, fn) => setS((p) => ({ ...p, sems: p.sems.map((x) => (x.id === id ? fn(x) : x)) }));
  const total = cgpa(s.sems, s.scale);
  const plan = needed(total, s.goal, s.remaining, Math.max(...Object.values(s.scale).map(Number)));
  const grades = Object.keys(s.scale);

  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
      <div className="pg-wrap">
        <div className="pg-top">
          <a className="pg-back" href="/menu">&larr; OPAI Space</a>
          <div className="pg-title">CGPA &amp; Attendance<span>Your own tracker</span></div>
          <ThemeToggle />
        </div>

        <header className="pg-hero">
          <h1>Know where you stand, every day</h1>
          <p className="pg-lede">Give KARNA your timetable once, then tick what you attended each day. OPAI keeps this tick-sheet for you, separate from your college&rsquo;s official attendance. The CGPA calculator is on the third tab.</p>
        </header>

        <div className="at-tabs" role="tablist" aria-label="Sections">
          {[['attendance', 'Attendance'], ['timetable', 'Timetable'], ['cgpa', 'CGPA']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        {tab === 'attendance' && (
          <div className="at-grid">
            {!s.slots.length ? (
              <section className="pg-card at-empty">
                <h2>Start with your timetable</h2>
                <p className="pg-sub">Send your timetable to KARNA and it sets up your week. Then you only tick what you attended.</p>
                <button className="pg-btn" type="button" onClick={() => setTab('timetable')}>Add my timetable</button>
              </section>
            ) : (
              <>
                <section className="pg-card at-day" aria-labelledby="at-day-h">
                  <div className="at-datebar">
                    <button type="button" className="pg-btn ghost" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">&lsaquo;</button>
                    <div>
                      <h2 id="at-day-h">{day === today ? 'Today' : pretty(day)}</h2>
                      <p className="pg-sub">{day === today ? pretty(day) : 'Fill in a day you missed'}</p>
                    </div>
                    <button type="button" className="pg-btn ghost" onClick={() => setDay(addDays(day, 1))} disabled={day >= today} aria-label="Next day">&rsaquo;</button>
                  </div>
                  <div className="at-datebar2">
                    <input className="pg-input" type="date" value={day} max={today} aria-label="Pick a date" onChange={(e) => e.target.value && e.target.value <= today && setDay(e.target.value)} />
                    {day !== today && <button type="button" className="pg-btn ghost" onClick={() => setDay(today)}>Back to today</button>}
                  </div>
                  {!daySlots.length ? (
                    <p className="at-none">No classes on {DAY_LONG[dayIndex(day)]}.</p>
                  ) : (
                    <>
                      <ul className="at-list">
                        {daySlots.map((sl) => (
                          <li key={sl.id} className={`at-row ${marks[sl.id]?.v || ''}`}>
                            <div className="at-what"><b>{subjectName(sl.subjectId)}</b><span>{slotTime(sl)}{sl.start && sl.label ? ` \u00b7 ${sl.label}` : ''}</span></div>
                            <div className="at-marks" role="group" aria-label={`Mark ${subjectName(sl.subjectId)}`}>
                              {MARKS.map(([v, l]) => <button key={v} type="button" className={`m-${v}`} aria-pressed={marks[sl.id]?.v === v} onClick={() => mark(sl, v)}>{l}</button>)}
                            </div>
                          </li>
                        ))}
                      </ul>
                      <div className="at-quick">
                        <button type="button" className="pg-btn ghost" onClick={() => markAll('p')}>All present</button>
                        <button type="button" className="pg-btn ghost" onClick={() => markAll('a')}>All absent</button>
                        <button type="button" className="pg-btn ghost" onClick={clearDay}>Clear day</button>
                      </div>
                    </>
                  )}
                </section>

                <section className="pg-card at-over" aria-labelledby="at-over-h">
                  <h2 id="at-over-h">Overall</h2>
                  <div className={`at-big ${overall.state}`}>{overall.pct == null ? '\u2013' : `${fmt(overall.pct, 1)}%`}</div>
                  <p className="pg-sub">{t.overall.total ? `${t.overall.p} attended out of ${t.overall.total} ${t.overall.total === 1 ? 'class' : 'classes'}` : 'Tick your first day to see this.'}</p>
                  <label className="at-target">Target %
                    <input className="pg-input" type="number" min="1" max="99" value={s.target} onChange={(e) => setS((p) => ({ ...p, target: e.target.value === '' ? '' : Math.min(99, Math.max(1, Number(e.target.value))) }))} onBlur={() => setS((p) => ({ ...p, target: clampTarget(p.target) }))} />
                  </label>
                  {overall.state === 'safe' && (overall.skip > 0
                    ? <p className="at-msg ok">You can miss {overall.skip} more {overall.skip === 1 ? 'class' : 'classes'} and stay at {overall.target}%.</p>
                    : <p className="at-msg ok">You are right on the line. Missing the next class would drop you below {overall.target}%.</p>)}
                  {overall.state === 'low' && <p className="at-msg bad">Attend the next {overall.need} {overall.need === 1 ? 'class' : 'classes'} in a row to reach {overall.target}%.</p>}
                </section>

                <section className="pg-card at-subs" aria-labelledby="at-subs-h">
                  <h2 id="at-subs-h">By subject</h2>
                  <p className="pg-sub">Lowest first, so you see what needs attention.</p>
                  <ul className="at-sublist">
                    {rows.map(({ sub, p, total: tot, st }) => (
                      <li key={sub.id}>
                        <div className="at-subtop"><b>{sub.name}</b><span className={`at-pct ${st.state}`}>{st.pct == null ? 'No ticks yet' : `${fmt(st.pct, 0)}%`}</span></div>
                        <div className="at-bar" aria-hidden="true"><i className={st.state} style={{ width: `${Math.min(100, st.pct || 0)}%` }} /><em style={{ left: `${st.target}%` }} /></div>
                        <p>{tot ? `${p} of ${tot} attended. ` : ''}{st.state === 'safe' && (st.skip > 0 ? `Can miss ${st.skip} more.` : `Right on the line: don't miss the next one.`)}{st.state === 'low' && `Attend the next ${st.need} in a row to reach ${st.target}%.`}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
          </div>
        )}

        {tab === 'timetable' && (
          <div className="at-grid one">
            <section className="pg-card" aria-labelledby="at-read-h">
              <h2 id="at-read-h">Send your timetable to KARNA</h2>
              <p className="pg-sub">A photo, a PDF, or pasted text. KARNA reads the weekly grid and you check it before it is saved.</p>
              <div className="at-drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}>
                <button type="button" className="pg-btn" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'Reading\u2026' : 'Upload photo or PDF'}</button>
                <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png,image/webp,.pdf,.txt,.csv,text/plain" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
                <span>{fileName || 'or drop a file here'}</span>
              </div>
              <label className="at-l" htmlFor="at-paste">Or paste the text</label>
              <textarea id="at-paste" className="pg-input" rows={5} maxLength={12000} placeholder={'Mon: 9:00 OS, 9:50 DBMS, 10:40 CN ...\nTue: ...'} value={paste} onChange={(e) => setPaste(e.target.value)} />
              <div className="at-quick">
                <button type="button" className="pg-btn" onClick={() => read({ text: paste.trim() })} disabled={busy || paste.trim().length < 10}>{busy ? 'Reading\u2026' : 'Read with KARNA'}</button>
              </div>
              {err && <p className="at-msg bad" role="alert">{err}</p>}
              <p className="pg-sub at-fine">The timetable is sent to KARNA&rsquo;s AI service (Groq) only to be read. Check it before you trust it: AI can misread a blurry photo.</p>
            </section>

            {draft && (
              <section className="pg-card at-draft" aria-labelledby="at-draft-h">
                <h2 id="at-draft-h">KARNA found {draft.slots.length} classes</h2>
                {draft.notes && <p className="pg-sub">Note: {draft.notes}</p>}
                <div className="at-week">
                  {DAY_NAMES.map((n, d) => {
                    const list = draft.slots.filter((x) => x.day === d);
                    return list.length ? (
                      <div key={n}><h3>{n}</h3><ul>{list.map((x, i) => <li key={i}><span>{slotTime(x)}</span>{x.subject}</li>)}</ul></div>
                    ) : null;
                  })}
                </div>
                <div className="at-quick">
                  <button type="button" className="pg-btn" onClick={applyDraft}>{s.slots.length ? 'Replace my timetable' : 'Use this timetable'}</button>
                  <button type="button" className="pg-btn ghost" onClick={() => setDraft(null)}>Discard</button>
                </div>
                {s.slots.length > 0 && <p className="pg-sub at-fine">Your past ticks are kept. Only the weekly grid is replaced.</p>}
              </section>
            )}

            <section className="pg-card" aria-labelledby="at-subj-h">
              <h2 id="at-subj-h">Subjects</h2>
              <ul className="at-edit">
                {s.subjects.map((sub) => (
                  <li key={sub.id}>
                    <input className="pg-input" aria-label="Subject name" value={sub.name} maxLength={80} onChange={(e) => setS((p) => ({ ...p, subjects: p.subjects.map((x) => (x.id === sub.id ? { ...x, name: e.target.value } : x)) }))} />
                    <button type="button" className="pg-x" aria-label={`Remove ${sub.name}`} disabled={usedSub(sub.id)} title={usedSub(sub.id) ? 'In use by a class or past ticks' : 'Remove'} onClick={() => setS((p) => ({ ...p, subjects: p.subjects.filter((x) => x.id !== sub.id) }))}>&times;</button>
                  </li>
                ))}
              </ul>
              <div className="at-add">
                <input className="pg-input" placeholder="Add a subject" value={newSub} maxLength={80} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSub()} />
                <button type="button" className="pg-btn ghost" onClick={addSub} disabled={!newSub.trim()}>Add</button>
              </div>
            </section>

            <section className="pg-card" aria-labelledby="at-week-h">
              <h2 id="at-week-h">Your weekly timetable</h2>
              <p className="pg-sub">Fix anything KARNA got wrong, or build it by hand.</p>
              {DAY_NAMES.map((n, d) => {
                const list = s.slots.filter((x) => x.day === d);
                if (!list.length && d > 5) return null;
                return (
                  <div className="at-dayedit" key={n}>
                    <h3>{DAY_LONG[d]}</h3>
                    <ul className="at-edit">
                      {ordered(list).map((sl) => (
                        <li key={sl.id} className="slot">
                          <input className="pg-input lab" aria-label="Period label" placeholder="P1" maxLength={8} value={sl.label} onChange={(e) => setSlot(sl.id, { label: e.target.value })} />
                          <input className="pg-input" type="time" aria-label="Start time" value={sl.start} onChange={(e) => setSlot(sl.id, { start: e.target.value })} />
                          <input className="pg-input" type="time" aria-label="End time" value={sl.end} onChange={(e) => setSlot(sl.id, { end: e.target.value })} />
                          <select className="pg-input" aria-label="Subject" value={sl.subjectId} onChange={(e) => setSlot(sl.id, { subjectId: e.target.value })}>
                            {s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                          </select>
                          <button type="button" className="pg-x" aria-label="Remove class" onClick={() => delSlot(sl.id)}>&times;</button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="pg-btn ghost at-addslot" onClick={() => addSlot(d)} disabled={!s.subjects.length}>+ Add class</button>
                  </div>
                );
              })}
              {(s.slots.length > 0 || s.subjects.length > 0) && <button type="button" className="pg-btn ghost at-danger" onClick={resetAll}>Delete timetable and all ticks</button>}
            </section>
          </div>
        )}

        {tab === 'cgpa' && (
          <div className="at-grid one">
            <section className="pg-card at-cg" aria-labelledby="at-cg-h">
              <h2 id="at-cg-h">Your CGPA</h2>
              <div className="at-big safe">{total ? fmt(total.gpa) : '\u2013'}</div>
              <p className="pg-sub">{total ? `${total.credits} credits counted across ${s.sems.length} ${s.sems.length === 1 ? 'semester' : 'semesters'}` : 'Add a semester and its subjects below.'}</p>
              <p className="pg-sub at-fine">CGPA = total grade points &divide; total credits. Subjects with an F still count their credits at 0 points. Check that the grade points match your university.</p>
            </section>

            {s.sems.map((sem) => {
              const r = sgpa(sem.courses, s.scale);
              return (
                <section className="pg-card" key={sem.id} aria-label={sem.name}>
                  <div className="at-semtop">
                    <input className="pg-input" aria-label="Semester name" value={sem.name} maxLength={40} onChange={(e) => setSem(sem.id, (x) => ({ ...x, name: e.target.value }))} />
                    <b className="at-sgpa">SGPA {r ? fmt(r.gpa) : '\u2013'}</b>
                    <button type="button" className="pg-x" aria-label={`Delete ${sem.name}`} onClick={() => setS((p) => ({ ...p, sems: p.sems.filter((x) => x.id !== sem.id) }))}>&times;</button>
                  </div>
                  <ul className="at-edit">
                    {sem.courses.map((c) => (
                      <li key={c.id} className="course">
                        <input className="pg-input" aria-label="Subject name" placeholder="Subject (optional)" maxLength={80} value={c.name} onChange={(e) => setSem(sem.id, (x) => ({ ...x, courses: x.courses.map((y) => (y.id === c.id ? { ...y, name: e.target.value } : y)) }))} />
                        <input className="pg-input cr" type="number" inputMode="decimal" min="0" max="30" step="0.5" aria-label="Credits" placeholder="Credits" value={c.credits} onChange={(e) => setSem(sem.id, (x) => ({ ...x, courses: x.courses.map((y) => (y.id === c.id ? { ...y, credits: e.target.value } : y)) }))} />
                        <select className="pg-input gr" aria-label="Grade" value={c.grade} onChange={(e) => setSem(sem.id, (x) => ({ ...x, courses: x.courses.map((y) => (y.id === c.id ? { ...y, grade: e.target.value } : y)) }))}>
                          <option value="">Grade</option>
                          {grades.map((g) => <option key={g} value={g}>{g} ({s.scale[g]})</option>)}
                        </select>
                        <button type="button" className="pg-x" aria-label="Remove subject" onClick={() => setSem(sem.id, (x) => ({ ...x, courses: x.courses.filter((y) => y.id !== c.id) }))}>&times;</button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="pg-btn ghost at-addslot" onClick={() => setSem(sem.id, (x) => ({ ...x, courses: [...x.courses, { id: uid(), name: '', credits: '', grade: '' }] }))}>+ Add subject</button>
                </section>
              );
            })}
            <button type="button" className="pg-btn" onClick={addSem}>+ Add semester</button>

            <section className="pg-card" aria-labelledby="at-plan-h">
              <h2 id="at-plan-h">What do I need?</h2>
              <p className="pg-sub">Pick a CGPA you want to finish with, and how many credits are still to come.</p>
              <div className="at-plan">
                <label>Target CGPA<input className="pg-input" type="number" step="0.01" min="0" max="10" value={s.goal} onChange={(e) => setS((p) => ({ ...p, goal: e.target.value }))} /></label>
                <label>Credits remaining<input className="pg-input" type="number" min="0" max="200" value={s.remaining} onChange={(e) => setS((p) => ({ ...p, remaining: e.target.value }))} /></label>
              </div>
              {plan && (plan.already ? <p className="at-msg ok">You have already secured {s.goal}. Any passing grades keep you there.</p>
                : plan.reachable ? <p className="at-msg ok">You need an average grade point of {fmt(plan.required)} over the remaining {s.remaining} credits.</p>
                  : <p className="at-msg bad">That would need {fmt(plan.required)}, above the top grade point. A lower target is realistic.</p>)}
            </section>

            <details className="pg-card at-scale">
              <summary>Grade points (edit if your university differs)</summary>
              <div className="at-scalegrid">
                {grades.map((g) => (
                  <label key={g}>{g}<input className="pg-input" type="number" step="0.5" min="0" max="10" value={s.scale[g]} onChange={(e) => setS((p) => ({ ...p, scale: { ...p.scale, [g]: e.target.value === '' ? '' : Number(e.target.value) } }))} /></label>
                ))}
              </div>
              <button type="button" className="pg-btn ghost" onClick={() => setS((p) => ({ ...p, scale: DEFAULT_SCALE }))}>Reset to default</button>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
