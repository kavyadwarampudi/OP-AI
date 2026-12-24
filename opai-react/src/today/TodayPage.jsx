import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useMemo, useState } from 'react';
import '../shared/page.css';
import './today.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import DailyBriefing from './DailyBriefing.jsx';
import { initTheme } from '../lib/theme.js';

initTheme();

const KEY = 'opai-today-v1';
const SLOTS = [
  { id: 'am4', h: 4, m: 0, t: '4:00', ap: 'AM', label: 'Early block. Start the day with one problem.' },
  { id: 'pm12', h: 12, m: 0, t: '12:00', ap: 'PM', label: 'Midday block. One more before lunch is over.' },
  { id: 'pm8', h: 20, m: 0, t: '8:00', ap: 'PM', label: 'Evening block. Finish whatever is left.' },
];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const uid = () => Math.random().toString(36).slice(2, 9);

const FRESH = { exams: [], events: [], lc: {}, notify: false, notified: {} };
const load = () => { try { return { ...FRESH, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return FRESH; } };

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayPage() {
  const [s, setS] = useState(load);
  const [now, setNow] = useState(() => new Date());
  const today = iso(now);
  const [sel, setSel] = useState(today);
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [ex, setEx] = useState({ subject: '', date: '', time: '10:00' });
  const [ev, setEv] = useState({ title: '', time: '' });

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }, [s]);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id); }, []);

  /* LeetCode reminders: a browser notification when a slot time arrives, only while this tab is open. */
  useEffect(() => {
    if (!s.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    SLOTS.forEach((sl) => {
      const key = `${today}:${sl.id}`;
      const due = now.getHours() === sl.h && now.getMinutes() >= sl.m && now.getMinutes() < sl.m + 5;
      if (due && !s.lc[key] && !s.notified[key]) {
        try { new Notification('LeetCode time', { body: `${sl.t} ${sl.ap}: solve a problem and tick it off.` }); } catch { /* ignore */ }
        setS((p) => ({ ...p, notified: { ...p.notified, [key]: 1 } }));
      }
    });
  }, [now, s.notify, s.lc, s.notified, today]);

  const exams = useMemo(
    () => [...s.exams].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [s.exams]
  );
  const upcoming = exams.filter((e) => e.date >= today);
  const next = upcoming[0];
  const daysTo = (d) => Math.round((parse(d) - parse(today)) / 864e5);
  const dayLabel = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`);

  const addExam = (e) => {
    e.preventDefault();
    if (!ex.subject.trim() || !ex.date) return;
    setS((p) => ({ ...p, exams: [...p.exams, { id: uid(), subject: ex.subject.trim(), date: ex.date, time: ex.time }] }));
    setEx({ subject: '', date: '', time: ex.time });
  };
  const addEvent = (e) => {
    e.preventDefault();
    if (!ev.title.trim()) return;
    setS((p) => ({ ...p, events: [...p.events, { id: uid(), title: ev.title.trim(), date: sel, time: ev.time }] }));
    setEv({ title: '', time: '' });
  };

  /* calendar grid, weeks start on Monday */
  const cells = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(y, m, 1 - lead + i));
  }, [cursor]);
  const marks = useMemo(() => {
    const map = {};
    s.exams.forEach((e) => { (map[e.date] ||= {}).ex = true; });
    s.events.forEach((e) => { (map[e.date] ||= {}).ev = true; });
    return map;
  }, [s.exams, s.events]);

  const selExams = s.exams.filter((e) => e.date === sel);
  const selEvents = s.events.filter((e) => e.date === sel).sort((a, b) => a.time.localeCompare(b.time));
  const selDate = parse(sel);

  /* leetcode */
  const doneCount = SLOTS.filter((sl) => s.lc[`${today}:${sl.id}`]).length;
  const toggleSlot = (id) => setS((p) => ({ ...p, lc: { ...p.lc, [`${today}:${id}`]: !p.lc[`${today}:${id}`] } }));
  const canNotify = typeof Notification !== 'undefined';
  const toggleNotify = async () => {
    if (s.notify) { setS((p) => ({ ...p, notify: false })); return; }
    if (!canNotify) return;
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm === 'granted') setS((p) => ({ ...p, notify: true }));
  };
  const blocked = canNotify && Notification.permission === 'denied';
  const minsNow = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
      <div className="pg-wrap">
        <div className="pg-top">
          <a className="pg-back" href="/menu">&larr; OPAI Space</a>
          <div className="pg-title">Today<span>{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
          <ThemeToggle />
        </div>

        <header className="pg-hero">
          <h1>{greeting()}. Here is your day.</h1>
          <p className="pg-lede">Exams first, then your calendar, then the LeetCode blocks you still owe yourself.</p>
        </header>

        <div className="td-grid">
          <DailyBriefing day={today} />
          {/* ---- exam schedule (main) ---- */}
          <section className="pg-card" aria-labelledby="ex-h">
            <h2 id="ex-h">Exam schedule</h2>
            <p className="pg-sub">Add each exam once. It shows up in the calendar below too.</p>

            {next && (
              <div className="td-next">
                <b>{dayLabel(daysTo(next.date))}</b>
                <span>until <strong>{next.subject}</strong> at {next.time}</span>
              </div>
            )}

            {exams.length === 0 ? (
              <p className="td-empty">No exams yet. Add the first one below.</p>
            ) : (
              <ul className="td-exams">
                {exams.map((e) => {
                  const n = daysTo(e.date);
                  const d = parse(e.date);
                  return (
                    <li key={e.id} className={`td-exam${n < 0 ? ' past' : n <= 7 ? ' soon' : ''}`}>
                      <div className="td-date"><b>{d.getDate()}</b><span>{MON[d.getMonth()]}</span></div>
                      <div><h3>{e.subject}</h3><p>{d.toLocaleDateString('en-IN', { weekday: 'long' })} · {e.time}</p></div>
                      <span className="td-left">{n < 0 ? 'Done' : dayLabel(n)}</span>
                      <button className="pg-x" type="button" aria-label={`Remove ${e.subject}`} onClick={() => setS((p) => ({ ...p, exams: p.exams.filter((x) => x.id !== e.id) }))}>&times;</button>
                    </li>
                  );
                })}
              </ul>
            )}

            <form className="td-add" onSubmit={addExam}>
              <input className="pg-input" placeholder="Subject, e.g. Operating Systems" value={ex.subject} onChange={(e) => setEx({ ...ex, subject: e.target.value })} aria-label="Subject" />
              <input className="pg-input" type="date" value={ex.date} onChange={(e) => setEx({ ...ex, date: e.target.value })} aria-label="Exam date" />
              <input className="pg-input" type="time" value={ex.time} onChange={(e) => setEx({ ...ex, time: e.target.value })} aria-label="Exam time" />
              <button className="pg-btn" type="submit" disabled={!ex.subject.trim() || !ex.date}>Add exam</button>
            </form>
          </section>

          <div className="td-two">
            {/* ---- personal calendar ---- */}
            <section className="pg-card" aria-labelledby="cal-h">
              <div className="td-calhead">
                <h2 id="cal-h">{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</h2>
                <div className="td-calnav">
                  <button type="button" aria-label="Previous month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>&lsaquo;</button>
                  <button type="button" aria-label="Next month" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>&rsaquo;</button>
                </div>
              </div>
              <div className="td-cal">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span className="dow" key={i}>{d}</span>)}
                {cells.map((d) => {
                  const k = iso(d);
                  const mk = marks[k];
                  return (
                    <button key={k} type="button" onClick={() => setSel(k)}
                      className={`${d.getMonth() !== cursor.getMonth() ? 'out ' : ''}${k === today ? 'now ' : ''}${k === sel ? 'sel' : ''}`}
                      aria-label={d.toDateString()} aria-pressed={k === sel}>
                      {d.getDate()}
                      {mk && <span className="td-dots">{mk.ex && <i className="ex" />}{mk.ev && <i />}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="td-dayhead">{selDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              {selExams.length + selEvents.length === 0 && <p className="td-none">Nothing on this day.</p>}
              <ul className="td-ev">
                {selExams.map((e) => <li key={e.id} className="ex"><span>Exam: {e.subject} <em>{e.time}</em></span></li>)}
                {selEvents.map((e) => (
                  <li key={e.id}>
                    <span>{e.title} {e.time && <em>{e.time}</em>}</span>
                    <button className="pg-x" type="button" aria-label={`Remove ${e.title}`} onClick={() => setS((p) => ({ ...p, events: p.events.filter((x) => x.id !== e.id) }))}>&times;</button>
                  </li>
                ))}
              </ul>
              <form className="td-evadd" onSubmit={addEvent}>
                <input className="pg-input" placeholder="Add something for this day" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} aria-label="Event title" />
                <input className="pg-input" type="time" value={ev.time} onChange={(e) => setEv({ ...ev, time: e.target.value })} aria-label="Event time" />
                <button className="pg-btn" type="submit" disabled={!ev.title.trim()}>Add</button>
              </form>
            </section>

            {/* ---- leetcode reminders ---- */}
            <section className="pg-card" aria-labelledby="lc-h">
              <h2 id="lc-h">LeetCode reminders</h2>
              <p className="pg-sub">Three blocks a day. Tap a block when you have solved your problem.</p>
              <div className="td-lc">
                {SLOTS.map((sl) => {
                  const done = !!s.lc[`${today}:${sl.id}`];
                  const late = minsNow >= sl.h * 60 + sl.m;
                  return (
                    <button key={sl.id} type="button" className={`td-slot${done ? ' done' : ''}${late ? ' late' : ''}`} onClick={() => toggleSlot(sl.id)} aria-pressed={done}>
                      <span className="t">{sl.t}<small>{sl.ap}</small></span>
                      <span className="l">{sl.label}</span>
                      <span className="c"><Check /></span>
                    </button>
                  );
                })}
              </div>
              <div className="td-lcfoot">
                <span><b>{SLOTS.length - doneCount}</b> of {SLOTS.length} left today</span>
                {canNotify && (
                  <button type="button" className="pg-btn ghost" onClick={toggleNotify} disabled={blocked}>
                    {s.notify ? 'Notifications on' : 'Turn on notifications'}
                  </button>
                )}
              </div>
              <p className="td-note">
                {blocked
                  ? 'Notifications are blocked for this site in your browser settings.'
                  : 'Notifications only fire while this tab is open. Real background reminders need the backend.'}
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
