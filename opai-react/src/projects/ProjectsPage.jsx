import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useMemo, useState } from 'react';
import './programs.css';
import './roadmap.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { KINDS, PROGRAMS } from '../programs/data.js';
import Roadmap from './Roadmap.jsx';

initTheme();

/* ---------- dates ---------- */
const D = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const NOW = new Date();
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
const diff = (a, b) => Math.round((b - a) / 864e5);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
const full = (d) => `${day(d)} ${d.getFullYear()}`;
const range = (a, b) => {
  if (a.getFullYear() !== b.getFullYear()) return `${full(a)} to ${full(b)}`;
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} to ${b.getDate()} ${MON[a.getMonth()]} ${a.getFullYear()}`;
  return `${day(a)} to ${day(b)} ${a.getFullYear()}`;
};
const wr = (w) => (w.ns ? `Until ${full(w.ed)}` : range(w.sd, w.ed));
const away = (n) => (n <= 45 ? `${n} ${n === 1 ? 'day' : 'days'} away` : `About ${Math.round(n / 30.4)} months away`);
const left = (n) => (n === 0 ? 'last day' : n === 1 ? '1 day left' : `${n} days left`);

const ENTRY = { yes: 'Open to first years', check: 'Check your batch', hard: 'Needs a startup' };

/* ---------- enrich once ---------- */
const ALL = PROGRAMS.map((p, i) => ({
  ...p,
  rank: i + 1,
  windows: p.windows.map((w) => ({ ...w, sd: D(w.s), ed: D(w.e) })),
  runD: p.run ? { ...p.run, sd: D(p.run.s), ed: D(p.run.e) } : null,
}));

function statusOf(p) {
  const sure = p.windows.find((w) => w.sure && w.sd <= TODAY && TODAY <= w.ed);
  if (sure) {
    return { k: p.check ? 'check' : 'open', label: p.check ? 'Check first' : 'Open now', sub: `Closes ${full(sure.ed)}, ${left(diff(TODAY, sure.ed))}` };
  }
  const guess = p.windows.find((w) => !w.sure && w.sd <= TODAY && TODAY <= w.ed);
  if (guess) return { k: 'exp', label: 'Likely open now', sub: 'Not confirmed. Check the official page' };
  const next = p.windows.filter((w) => w.ed >= TODAY).sort((a, b) => a.sd - b.sd)[0];
  if (next) {
    const m = `${MON[next.sd.getMonth()]} ${next.sd.getFullYear()}`;
    return next.sure
      ? { k: 'soon', label: `Opens ${day(next.sd)}`, sub: away(diff(TODAY, next.sd)) }
      : { k: 'exp', label: `Expected ${m}`, sub: away(diff(TODAY, next.sd)) };
  }
  return { k: 'closed', label: 'Closed', sub: 'Next round not announced' };
}

const WITH_STATUS = ALL.map((p) => ({ ...p, st: statusOf(p) }));

/* ---------- 12-month ribbon ---------- */
const R0 = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
const R1 = new Date(R0.getFullYear(), R0.getMonth() + 12, 1);
const SPAN = R1 - R0;
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(R0.getFullYear(), R0.getMonth() + i, 1));
const pct = (d) => Math.max(0, Math.min(100, ((d - R0) / SPAN) * 100));

function bar(a, b) {
  if (b < R0 || a >= R1) return null;
  const l = pct(a);
  const r = pct(new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1));
  return { left: `${l}%`, width: `${Math.max(1.2, r - l)}%` };
}

function Ribbon() {
  const todayX = pct(TODAY);
  return (
    <section className="pg-rib-wrap" aria-label="When each program opens, next 12 months">
      <div className="pg-rib-head">
        <h2>Next 12 months</h2>
        <ul className="pg-legend" aria-label="Legend">
          <li><i className="k sure" />Dates confirmed</li>
          <li><i className="k exp" />Expected, not announced</li>
          <li><i className="k run" />Program runs</li>
          <li><i className="k today" />Today</li>
        </ul>
      </div>
      <div className="pg-rib-scroll">
        <div className="pg-rib">
          <div className="pg-rib-row pg-rib-months" aria-hidden="true">
            <span />
            <div>{MONTHS.map((m, i) => <span key={+m}>{MON[m.getMonth()]}{(i === 0 || m.getMonth() === 0) && <em>{m.getFullYear()}</em>}</span>)}</div>
          </div>
          {WITH_STATUS.map((p) => (
            <a className="pg-rib-row" key={p.id} href={`#${p.id}`}>
              <span className="lab">{p.short}</span>
              <span className="track">
                {p.runD && bar(p.runD.sd, p.runD.ed) && <b className="bar run" style={bar(p.runD.sd, p.runD.ed)} title={`${p.runD.l}: ${range(p.runD.sd, p.runD.ed)}`} />}
                {p.windows.map((w) => bar(w.sd, w.ed) && (
                  <b key={w.s} className={`bar ${w.sure ? 'sure' : 'exp'}`} style={bar(w.sd, w.ed)} title={`${w.l}: ${wr(w)}`} />
                ))}
              </span>
            </a>
          ))}
          <div className="pg-rib-over" aria-hidden="true"><i style={{ left: `${todayX}%` }} /></div>
        </div>
      </div>
      <p className="pg-hint">Swipe sideways to see later months. Tap a row to jump to that program.</p>
    </section>
  );
}

/* ---------- list ---------- */
const FILTERS = [
  ['all', 'All'],
  ['open', 'Open now'],
  ['oss', 'Open source'],
  ['contest', 'Contests'],
  ['learning', 'Learning'],
  ['startup', 'Startups'],
  ['saved', 'Tracking'],
];

const SAVE = 'opai-programs-v1';
const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || []; } catch { return []; } };

const Tick = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
const Out = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>;

function Item({ p, saved, onSave }) {
  const { st } = p;
  return (
    <article id={p.id} className={`pg-item ${st.k}`}>
      <div className="pg-rank" aria-label={`Number ${p.rank}`}>{p.rank}</div>
      <div className="pg-main">
        <header className="pg-ih">
          <div>
            <h2>{p.n}</h2>
            <p className="pg-org">{p.o} &middot; {KINDS[p.kind]}</p>
          </div>
          <div className="pg-stat">
            <span className={`pg-chip ${st.k}`}>{st.label}</span>
            <small>{st.sub}</small>
          </div>
        </header>

        <p className="pg-blurb">{p.blurb}</p>

        <dl className="pg-facts">
          <div><dt>You get</dt><dd>{p.gives}</dd></div>
          <div>
            <dt>Who can join</dt>
            <dd><span className={`pg-entry ${p.entry}`}>{p.entryLabel || ENTRY[p.entry]}</span>{p.who}</dd>
          </div>
          <div>
            <dt>Dates</dt>
            <dd>
              {p.windows.map((w) => (
                <span className="pg-date" key={w.s}><b className={w.sure ? 'sure' : 'exp'}>{w.sure ? 'Confirmed' : 'Expected'}</b>{wr(w)}<small>{w.l}</small></span>
              ))}
              {p.runD && <span className="pg-date"><b className="run">Runs</b>{range(p.runD.sd, p.runD.ed)}<small>{p.runD.l}</small></span>}
            </dd>
          </div>
        </dl>

        {p.note && <p className={`pg-note${p.check ? ' warn' : ''}`}>{p.note}</p>}

        <details className="pg-tips">
          <summary>How to get in</summary>
          <ul>{p.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </details>

        <div className="pg-actions">
          <a className="pg-go" href={p.u} target="_blank" rel="noopener noreferrer">Official page<Out /></a>
          <button type="button" className={`pg-track${saved ? ' on' : ''}`} aria-pressed={saved} onClick={() => onSave(p.id)}>
            {saved && <Tick />}{saved ? 'Tracking' : 'Track this'}
          </button>
          <span className="pg-src">{p.ul}</span>
        </div>
      </div>
    </article>
  );
}

export default function ProgramsPage() {
  const [filter, setFilter] = useState('all');
  const [saved, setSaved] = useState(loadSaved);

  useEffect(() => { document.title = 'Programs \u00b7 OPAI'; }, []);
  useEffect(() => { try { localStorage.setItem(SAVE, JSON.stringify(saved)); } catch { /* storage blocked */ } }, [saved]);

  const toggle = (id) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const shown = useMemo(() => WITH_STATUS.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'open') return p.st.k === 'open' || p.st.k === 'check';
    if (filter === 'saved') return saved.includes(p.id);
    return p.kind === filter;
  }), [filter, saved]);

  const openN = WITH_STATUS.filter((p) => p.st.k === 'open').length;
  const expN = WITH_STATUS.filter((p) => p.st.k === 'exp' || p.st.k === 'soon').length;

  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
      <div className="pg-wrap">
        <div className="pg-top">
          <a className="pg-back" href="/menu">&larr; OPAI Space</a>
          <div className="pg-title">Programs<span>The big ones, biggest first</span></div>
          <ThemeToggle />
        </div>

        <header className="pg-hero">
          <h1>Programs worth planning a year around</h1>
          <p className="pg-lede">GSoC, SIH, Imagine Cup and five more. See when each one opens, who can join, and what to do before it does. <a href="#roadmap" style={{ color: 'inherit', fontWeight: 700 }}>Jump to your roadmap</a>.</p>
          <p className="pg-sum"><b>{openN}</b> open now &middot; <b>{expN}</b> more expected to open in the next 12 months &middot; compiled 30 Nov 2026</p>
        </header>

        <Ribbon />

        <div className="pg-filters" role="group" aria-label="Filter programs">
          {FILTERS.map(([k, l]) => (
            <button type="button" key={k} className={filter === k ? 'on' : ''} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {l}{k === 'saved' && saved.length > 0 ? ` (${saved.length})` : ''}
            </button>
          ))}
        </div>

        <div className="pg-list">
          {shown.map((p) => <Item key={p.id} p={p} saved={saved.includes(p.id)} onSave={toggle} />)}
          {shown.length === 0 && (
            <div className="pg-empty">
              <b>{filter === 'saved' ? 'Nothing tracked yet' : 'Nothing matches this filter'}</b>
              <span>{filter === 'saved' ? 'Press Track this on a program to keep it here.' : 'Try All to see every program.'}</span>
              <button type="button" onClick={() => setFilter('all')}>Show all programs</button>
            </div>
          )}
        </div>

        <Roadmap />

        <p className="pg-foot">
          Dates change every year. Anything marked Expected comes from last year&rsquo;s pattern, not from the organiser. Confirm on the official page before you plan around a date. Tracked programs are saved in this browser only.
        </p>
      </div>
    </div>
  );
}