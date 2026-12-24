import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useState } from 'react';
import '../shared/page.css';
import './feedback.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';

initTheme();

const KEY = 'opai-review-feedback-v1';
const uid = () => Math.random().toString(36).slice(2, 9);
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return { reviews: [], feedback: [], ...s }; } catch { return { reviews: [], feedback: [] }; } };
const TYPES = ['Idea', 'Bug', 'Praise', 'Other'];
const when = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function Rate({ label, value, onChange }) {
  return (
    <div className="fb-f">
      <span className="l">{label}</span>
      <div className="fb-rate" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} className={value === n ? 'on' : ''} onClick={() => onChange(n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  const [s, setS] = useState(load);
  const [rv, setRv] = useState({ focus: 0, energy: 0, win: '', block: '', next: '' });
  const [fb, setFb] = useState({ type: 'Idea', text: '' });
  const [saved, setSaved] = useState('');

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }, [s]);
  const flash = (m) => { setSaved(m); setTimeout(() => setSaved(''), 2200); };

  const saveReview = (e) => {
    e.preventDefault();
    if (!rv.focus || !rv.energy) return;
    setS((p) => ({ ...p, reviews: [{ id: uid(), at: Date.now(), ...rv }, ...p.reviews].slice(0, 30) }));
    setRv({ focus: 0, energy: 0, win: '', block: '', next: '' });
    flash('review');
  };
  const saveFeedback = (e) => {
    e.preventDefault();
    if (!fb.text.trim()) return;
    setS((p) => ({ ...p, feedback: [{ id: uid(), at: Date.now(), type: fb.type, text: fb.text.trim() }, ...p.feedback].slice(0, 50) }));
    setFb({ type: fb.type, text: '' });
    flash('feedback');
  };
  const copyAll = async () => {
    const lines = [
      ...s.feedback.map((f) => `[${f.type}] ${when(f.at)}: ${f.text}`),
    ].join('\n');
    try { await navigator.clipboard.writeText(lines); flash('copied'); } catch { /* ignore */ }
  };

  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
      <div className="pg-wrap">
        <div className="pg-top">
          <a className="pg-back" href="/menu">&larr; OPAI Space</a>
          <div className="pg-title">Review &amp; feedback<span>One place for both</span></div>
          <ThemeToggle />
        </div>

        <header className="pg-hero">
          <h1>Look back, then tell us what to fix</h1>
          <p className="pg-lede">A two-minute review of your week, and a spot to send ideas or problems about OPAI.</p>
        </header>

        <div className="fb-grid">
          <section className="pg-card" aria-labelledby="rv-h">
            <h2 id="rv-h">Weekly review</h2>
            <p className="pg-sub">Rate the week, note what worked, and set one thing for next week.</p>
            <form className="fb-form" onSubmit={saveReview}>
              <Rate label="Focus this week" value={rv.focus} onChange={(n) => setRv({ ...rv, focus: n })} />
              <Rate label="Energy this week" value={rv.energy} onChange={(n) => setRv({ ...rv, energy: n })} />
              <div className="fb-f"><label htmlFor="win">What went well? <small>(optional)</small></label>
                <textarea id="win" className="pg-input" rows={2} value={rv.win} onChange={(e) => setRv({ ...rv, win: e.target.value })} /></div>
              <div className="fb-f"><label htmlFor="block">What got in the way? <small>(optional)</small></label>
                <textarea id="block" className="pg-input" rows={2} value={rv.block} onChange={(e) => setRv({ ...rv, block: e.target.value })} /></div>
              <div className="fb-f"><label htmlFor="next">One focus for next week</label>
                <input id="next" className="pg-input" value={rv.next} onChange={(e) => setRv({ ...rv, next: e.target.value })} /></div>
              <div className="fb-row">
                <button className="pg-btn" type="submit" disabled={!rv.focus || !rv.energy}>Save review</button>
                {saved === 'review' && <span className="fb-ok">Saved</span>}
              </div>
            </form>
            {s.reviews.length > 0 && (
              <div className="fb-hist">
                <h3>Past reviews</h3>
                {s.reviews.slice(0, 4).map((r) => (
                  <div className="fb-item" key={r.id}>
                    <header><span>{when(r.at)} · Focus {r.focus}/5 · Energy {r.energy}/5</span>
                      <button className="pg-x" type="button" aria-label="Delete review" onClick={() => setS((p) => ({ ...p, reviews: p.reviews.filter((x) => x.id !== r.id) }))}>&times;</button></header>
                    {r.win && <p>Went well: {r.win}</p>}
                    {r.block && <p>In the way: {r.block}</p>}
                    {r.next && <p>Next: {r.next}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="pg-card" aria-labelledby="fb-h">
            <h2 id="fb-h">Feedback</h2>
            <p className="pg-sub">Something broken, missing or great? Write it down.</p>
            <form className="fb-form" onSubmit={saveFeedback}>
              <div className="fb-f"><span className="l">Type</span>
                <div className="fb-types">{TYPES.map((t) => <button key={t} type="button" className={fb.type === t ? 'on' : ''} onClick={() => setFb({ ...fb, type: t })}>{t}</button>)}</div></div>
              <div className="fb-f"><label htmlFor="ft">Your message</label>
                <textarea id="ft" className="pg-input" rows={5} value={fb.text} onChange={(e) => setFb({ ...fb, text: e.target.value })} /></div>
              <div className="fb-row">
                <button className="pg-btn" type="submit" disabled={!fb.text.trim()}>Save feedback</button>
                {s.feedback.length > 0 && <button className="pg-btn ghost" type="button" onClick={copyAll}>Copy all</button>}
                {(saved === 'feedback' || saved === 'copied') && <span className="fb-ok">{saved === 'copied' ? 'Copied' : 'Saved'}</span>}
              </div>
            </form>
            {s.feedback.length > 0 && (
              <div className="fb-hist">
                <h3>Your notes</h3>
                {s.feedback.slice(0, 4).map((f) => (
                  <div className="fb-item" key={f.id}>
                    <header><span><span className="tag">{f.type}</span> {when(f.at)}</span>
                      <button className="pg-x" type="button" aria-label="Delete note" onClick={() => setS((p) => ({ ...p, feedback: p.feedback.filter((x) => x.id !== f.id) }))}>&times;</button></header>
                    <p>{f.text}</p>
                  </div>
                ))}
              </div>
            )}
            <p className="fb-note">Saved in this browser only for now. Sending it to the team needs the backend.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
