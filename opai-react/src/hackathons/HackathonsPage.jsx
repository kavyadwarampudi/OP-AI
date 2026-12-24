import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './hackathons.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { EVENTS } from './data.js';

initTheme();

/* ---------- dates ---------- */
const D = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const K = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const NOW = new Date();
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
const diff = (a, b) => Math.round((b - a) / 864e5);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmt = (d) => `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== TODAY.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
const left = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? `${-n} days ago` : `${n} days left`);

const TYPE = { hackathon: 'Hackathon', icpc: 'ICPC', contest: 'Contest' };
const STATUS = { open: 'Open', live: 'Live now', closed: 'Registration closed', tba: 'Dates TBA', weekly: 'Recurring', ended: 'Ended' };
const RANK = { open: 0, live: 1, closed: 2, tba: 3, weekly: 4, ended: 5 };

/* ---------- enrich + sort (once) ---------- */
const ALL = EVENTS.map((e) => {
  const sd = e.s ? D(e.s) : null;
  const ed = e.e ? D(e.e) : sd;
  const dd = e.d ? D(e.d) : null;
  let st;
  if (e.rec) st = 'weekly';
  else if (sd) st = ed < TODAY ? 'ended' : sd <= TODAY ? 'live' : dd && dd < TODAY ? 'closed' : 'open';
  else if (e.tba) st = 'tba';
  else st = dd && dd >= TODAY ? 'open' : 'ended';
  const dn = dd ? diff(TODAY, dd) : null;
  const urgency = st === 'open' && dn !== null && dn >= 0 ? (dn <= 2 ? 'hot' : dn <= 7 ? 'warm' : '') : '';
  return { ...e, sd, ed, dd, st, dn, urgency };
}).sort((a, b) => {
  if (RANK[a.st] !== RANK[b.st]) return RANK[a.st] - RANK[b.st];
  const ka = a.st === 'ended' ? -(a.dd || a.sd) : (a.st === 'open' ? a.dd || a.sd : a.sd) || 0;
  const kb = b.st === 'ended' ? -(b.dd || b.sd) : (b.st === 'open' ? b.dd || b.sd : b.sd) || 0;
  return ka - kb;
});

/* day index for the calendar: deadlines and running days */
const DAYS = (() => {
  const m = new Map();
  const at = (k) => { if (!m.has(k)) m.set(k, { dl: [], on: [] }); return m.get(k); };
  ALL.forEach((e) => {
    if (e.dd) at(K(e.dd)).dl.push(e);
    if (e.sd) for (let d = new Date(e.sd); d <= e.ed; d.setDate(d.getDate() + 1)) at(K(d)).on.push(e);
  });
  return m;
})();

/* ---------- icons ---------- */
const Ico = {
  cal: <><rect x="3" y="4.5" width="18" height="16.5" rx="3" /><path d="M8 2.5v4M16 2.5v4M3 10h18" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  out: <path d="M7 17 17 7M8 7h9v9" />,
  flag: <path d="M5 21V4m0 0h11l-2 4 2 4H5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
};
const Svg = ({ k, fill }) => (
  <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{Ico[k]}</svg>
);

/* ---------- helpers for the new layout ---------- */
function Hl({ text, q }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

function useNow(ms = 1000) {
  const [n, setN] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}

/* ---------- hero: the next registration to close, live ---------- */
function Hero({ ev, open, wk, onCal, jump }) {
  const now = useNow();
  const end = ev ? new Date(ev.dd.getFullYear(), ev.dd.getMonth(), ev.dd.getDate(), 23, 59, 59).getTime() : 0;
  const ms = Math.max(0, end - now);
  const parts = [['Days', Math.floor(ms / 864e5)], ['Hours', Math.floor((ms % 864e5) / 36e5)], ['Min', Math.floor((ms % 36e5) / 6e4)], ['Sec', Math.floor((ms % 6e4) / 1e3)]];
  return (
    <section className={`hk-hero ${ev ? ev.urgency : ''}`}>
      <div className="hk-hero-l">
        <p className="hk-kicker">{ev ? 'Next registration to close' : 'No open deadlines right now'}</p>
        <h1>{ev ? ev.n : 'Check the calendar for what is coming.'}</h1>
        {ev && <p className="hk-hero-org">{ev.o} · {ev.m}{ev.pr ? ` · ${ev.pr}` : ''} · {ev.f}</p>}
        {ev && (
          <div className="hk-cds" role="timer" aria-label={`Time left to register: ${parts[0][1]} days ${parts[1][1]} hours`}>
            {parts.map(([l, v]) => <div className="hk-cd" key={l}><b>{String(v).padStart(2, '0')}</b><small>{l}</small></div>)}
          </div>
        )}
        <div className="hk-cta">
          {ev && <a className="hk-open" href={ev.u} target="_blank" rel="noopener noreferrer">Details on {ev.v}<Svg k="out" /></a>}
          {ev && <button type="button" className="hk-ghost" onClick={() => jump(ev.id)}>Show in list</button>}
          <button type="button" className="hk-ghost" onClick={onCal}>Open calendar</button>
        </div>
      </div>
      <div className="hk-art" aria-hidden="true">
        <img src="/icons/icon-192.png" alt="" decoding="async" />
        <span className="hk-float a"><b>{open}</b> open to join</span>
        <span className="hk-float b"><b>{wk}</b> close this week</span>
      </div>
    </section>
  );
}

/* ---------- 5-week deadline strip ---------- */
function Strip({ day, onPick }) {
  const days = useMemo(() => Array.from({ length: 35 }, (_, i) => new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + i)), []);
  const cnt = useMemo(() => { const m = {}; ALL.forEach((e) => { if (e.st === 'open' && e.dd) m[K(e.dd)] = (m[K(e.dd)] || 0) + 1; }); return m; }, []);
  return (
    <section className="tl-wrap" aria-label="Deadlines over the next 5 weeks">
      <div className="tl-head"><h2>Deadlines, next 5 weeks</h2><span>Tap a bar to list that day</span></div>
      <div className="tl">
        {days.map((d, i) => {
          const k = K(d); const c = cnt[k] || 0;
          return (
            <button type="button" key={k} disabled={!c} onClick={() => onPick(day === k ? null : k)}
              className={`tl-d${c ? ' has' : ''}${day === k ? ' on' : ''}${d.getDay() % 6 === 0 ? ' we' : ''}${i === 0 ? ' td' : ''}`} style={{ '--k': i, '--h': `${c ? 8 + c * 11 : 4}px` }}
              aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]}: ${c} ${c === 1 ? 'deadline' : 'deadlines'}`} aria-pressed={day === k}>
              {(i === 0 || d.getDate() === 1) && <em>{MON[d.getMonth()]}</em>}
              <i /><span>{d.getDate()}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- card ---------- */
function Card({ ev, i, saved, onSave, flash, q }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mx', `${e.clientX - r.left}px`);
    ref.current.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  const dates = ev.sd ? (ev.ed && +ev.ed !== +ev.sd ? `${fmt(ev.sd)} – ${fmt(ev.ed)}` : fmt(ev.sd)) : ev.tba ? 'December 2026 (TBA)' : ev.rec ? 'Every week' : 'Not announced';
  const chip = ev.st === 'open' && ev.dd ? `Closes ${fmt(ev.dd)}` : ev.st === 'open' ? `Starts ${fmt(ev.sd)}` : ev.st === 'live' ? 'Live now' : ev.st === 'closed' ? 'Registration closed' : ev.st === 'tba' ? 'Dates TBA' : ev.st === 'weekly' ? 'Every week' : 'Ended';
  const when = ev.st === 'open' && ev.dn !== null && ev.dn >= 0 ? left(ev.dn) : null;
  return (
    <article ref={ref} id={`ev-${ev.id}`} className={`hk-card g-${ev.t} st-${ev.st}${flash ? ' flash' : ''}`} style={{ '--i': Math.min(i, 9) }} onPointerMove={move}>
      <div className="hk-body">
        <div className="hk-card-meta">
          <span className="hk-type">{TYPE[ev.t]}</span>
          <span className="hk-pill">{chip}</span>
          {when && <span className={`hk-pill ${ev.urgency}`}>{when}</span>}
        </div>
        <h3><Hl text={ev.n} q={q} /></h3>
        <p className="hk-org"><Hl text={ev.o} q={q} /> · {ev.m}{ev.p ? `, ${ev.p}` : ''}</p>
        <div className="hk-facts">
          <div><small>Prize</small><b>{ev.pr || 'Not listed'}</b></div>
          <div><small>Fee</small><b>{ev.f}</b></div>
        </div>
        <div className={`hk-more${more ? ' open' : ''}`} aria-hidden={!more}>
          <div>
            <p>{ev.i}</p>
            <dl>
              <div><dt>Event dates</dt><dd>{dates}</dd></div>
              {ev.dd && <div><dt>Registration {ev.dd < TODAY ? 'closed' : 'closes'}</dt><dd>{fmt(ev.dd)}</dd></div>}
            </dl>
          </div>
        </div>
        <div className="hk-actions">
          <button type="button" className="hk-tog" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Less' : 'More'}</button>
          <a className="hk-open" href={ev.u} target="_blank" rel="noopener noreferrer">Details<Svg k="out" /></a>
          <button type="button" className={`hk-save${saved ? ' on' : ''}`} onClick={() => onSave(ev.id)} aria-pressed={saved} aria-label={saved ? `Unsave ${ev.n}` : `Save ${ev.n}`}><Svg k="star" fill={saved} /></button>
        </div>
      </div>
    </article>
  );
}

/* ---------- calendar panel ---------- */
function Calendar({ open, onClose, onJump }) {
  const [cur, setCur] = useState({ y: TODAY.getFullYear(), m: TODAY.getMonth() });
  const [sel, setSel] = useState(K(TODAY));
  const closeRef = useRef(null);
  useEffect(() => { if (open) closeRef.current?.focus(); }, [open]);

  const cells = useMemo(() => {
    const first = new Date(cur.y, cur.m, 1);
    const start = new Date(cur.y, cur.m, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [cur]);
  const step = (n) => setCur(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const goToday = () => { setCur({ y: TODAY.getFullYear(), m: TODAY.getMonth() }); setSel(K(TODAY)); };
  const info = DAYS.get(sel) || { dl: [], on: [] };
  const selDate = D(sel);

  return (
    <div className={`cal-root${open ? ' open' : ''}`} aria-hidden={!open}>
      <div className="cal-back" onClick={onClose} />
      <aside className="cal-panel" role="dialog" aria-modal="true" aria-label="Hackathon calendar">
        <div className="cal-head">
          <h2>{MONTHS[cur.m]} <span>{cur.y}</span></h2>
          <div className="cal-nav">
            <button type="button" onClick={() => step(-1)} aria-label="Previous month">‹</button>
            <button type="button" className="cal-today" onClick={goToday}>Today</button>
            <button type="button" onClick={() => step(1)} aria-label="Next month">›</button>
            <button type="button" className="cal-x" ref={closeRef} onClick={onClose} aria-label="Close calendar">×</button>
          </div>
        </div>
        <div className="cal-week" aria-hidden="true">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="cal-grid" key={`${cur.y}-${cur.m}`}>
          {cells.map((d, i) => {
            const k = K(d);
            const x = DAYS.get(k);
            return (
              <button type="button" key={k} style={{ '--i': i }} onClick={() => setSel(k)}
                className={`cal-day${d.getMonth() !== cur.m ? ' out' : ''}${k === K(TODAY) ? ' today' : ''}${k === sel ? ' sel' : ''}`}
                aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]}${x ? `, ${x.dl.length} deadlines, ${x.on.length} running` : ''}`}>
                <span>{d.getDate()}</span>
                <em>
                  {x && x.dl.length > 0 && <i className="dl" />}
                  {x && [...new Set(x.on.map((e) => e.t))].slice(0, 3).map((t) => <i key={t} className={`g-${t}`} />)}
                </em>
              </button>
            );
          })}
        </div>
        <div className="cal-legend">
          <span><i className="dl" />Deadline</span><span><i className="g-hackathon" />Hackathon</span><span><i className="g-icpc" />ICPC</span><span><i className="g-contest" />Contest</span>
        </div>
        <section className="cal-detail" aria-live="polite">
          <h3>{selDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          {!info.dl.length && !info.on.length && <p className="cal-none">Nothing scheduled. Pick a day with a dot.</p>}
          {info.dl.length > 0 && <><h4>Deadlines</h4><ul>{info.dl.map((e) => (
            <li key={e.id}><button type="button" className={`cal-item g-${e.t}`} onClick={() => onJump(e.id)}><i /><span>{e.n}</span><b>Deadline</b></button></li>
          ))}</ul></>}
          {info.on.length > 0 && <><h4>Happening</h4><ul>{info.on.map((e) => (
            <li key={e.id}><button type="button" className={`cal-item g-${e.t}`} onClick={() => onJump(e.id)}><i /><span>{e.n}</span></button></li>
          ))}</ul></>}
        </section>
      </aside>
    </div>
  );
}

/* ---------- page ---------- */
const SEGS = [['all', 'All'], ['hackathon', 'Hackathons'], ['icpc', 'ICPC'], ['contest', 'Contests']];

export default function HackathonsPage() {
  const [type, setType] = useState('all');
  const [view, setView] = useState('all');
  const [q, setQ] = useState('');
  const [day, setDay] = useState(null);
  const [calOpen, setCalOpen] = useState(false);
  const [flashId, setFlashId] = useState(null);
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem('opai-hk-saved') || '[]'); } catch { return []; } });
  const searchRef = useRef(null);

  const toggleSave = useCallback((id) => setSaved((s) => {
    const n = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
    try { localStorage.setItem('opai-hk-saved', JSON.stringify(n)); } catch { /* ignore */ }
    return n;
  }), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setCalOpen(false);
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { document.body.style.overflow = calOpen ? 'hidden' : ''; }, [calOpen]);

  const needle = q.trim().toLowerCase();
  const list = ALL.filter((e) => (type === 'all' || e.t === type)
    && (view === 'all' || (view === 'open' && e.st === 'open') || (view === 'week' && e.st === 'open' && e.dn !== null && e.dn <= 7) || (view === 'saved' && saved.includes(e.id)))
    && (!day || (e.st === 'open' && e.dd && K(e.dd) === day))
    && (!needle || `${e.n} ${e.o} ${e.p || ''} ${e.i} ${e.pr || ''} ${TYPE[e.t]}`.toLowerCase().includes(needle)));

  const next = ALL.find((e) => e.st === 'open' && e.dn !== null && e.dn >= 0);
  const open = ALL.filter((e) => e.st === 'open').length;
  const wk = ALL.filter((e) => e.st === 'open' && e.dn !== null && e.dn <= 7).length;
  const soon = ALL.some((e) => e.urgency === 'hot');
  const reset = () => { setType('all'); setView('all'); setQ(''); setDay(null); };

  const jump = (id) => {
    reset(); setCalOpen(false);
    requestAnimationFrame(() => setTimeout(() => {
      document.getElementById(`ev-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlashId(id); setTimeout(() => setFlashId(null), 1900);
    }, 60));
  };

  return (
    <div className="hk-page">
      <div className="hk-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="hk-wrap">
        <header className="hk-top">
          <a className="hk-back" href="/menu">← OPAI Space</a>
          <p className="hk-title">Hackathons <span>{ALL.length} events · updated {fmt(TODAY)}</span></p>
          <div className="hk-tools">
            <ThemeToggle />
            <button type="button" className={`hk-calbtn${soon ? ' ping' : ''}`} onClick={() => setCalOpen(true)} aria-label="Open calendar">
              <span className="hk-calicon"><Svg k="cal" /><b>{TODAY.getDate()}</b></span>
            </button>
          </div>
        </header>

        <Hero ev={next} open={open} wk={wk} onCal={() => setCalOpen(true)} jump={jump} />
        <Strip day={day} onPick={setDay} />

        <div className="hk-bar">
          <label className="hk-search">
            <Svg k="search" />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, organisers, cities, prizes" aria-label="Search events" />
            {q ? <button type="button" className="hk-x" onClick={() => { setQ(''); searchRef.current?.focus(); }} aria-label="Clear search"><Svg k="x" /></button> : <kbd>/</kbd>}
          </label>
          <div className="hk-seg" role="group" aria-label="Type">
            {SEGS.map(([k, l]) => (
              <button type="button" key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)} aria-pressed={type === k}>
                {l}<span>{k === 'all' ? ALL.length : ALL.filter((e) => e.t === k).length}</span>
              </button>
            ))}
          </div>
          <select className="hk-select" value={view} onChange={(e) => setView(e.target.value)} aria-label="Status">
            <option value="all">All status</option>
            <option value="open">Open now</option>
            <option value="week">Closing in 7 days</option>
            <option value="saved">Saved ({saved.length})</option>
          </select>
        </div>

        <p className="hk-res" role="status">
          {list.length} {list.length === 1 ? 'event' : 'events'}
          {day && <button type="button" className="hk-tag" onClick={() => setDay(null)}>Closing {fmt(D(day))}<Svg k="x" /></button>}
        </p>

        {list.length ? (
          <div className="hk-grid">
            {list.map((e, i) => <Card key={e.id} ev={e} i={i} q={needle} saved={saved.includes(e.id)} onSave={toggleSave} flash={flashId === e.id} />)}
          </div>
        ) : (
          <div className="hk-empty">
            <img src="/assets/landing/time.webp" alt="" width="160" height="120" loading="lazy" />
            <p>Nothing matches{q ? ` “${q}”` : ''}. Try a shorter word or clear the filters.</p>
            <button type="button" className="hk-open" onClick={reset}>Clear filters</button>
          </div>
        )}

        <p className="hk-foot">Compiled on 30 Nov 2026 from Unstop, Devpost, Internshala, Hack4Hack and the official ICPC India sites. Organisers extend or move deadlines, so confirm on the event page before you register.</p>
      </div>

      <Calendar open={calOpen} onClose={() => setCalOpen(false)} onJump={jump} />
    </div>
  );
}
