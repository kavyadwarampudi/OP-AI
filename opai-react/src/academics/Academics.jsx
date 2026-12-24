import { useEffect, useState } from 'react';

const KEY = 'opai-gradebook-v1';
const POINTS = { S: 10, A: 9, B: 8, C: 7, D: 6, E: 5, U: 0 };
const uid = () => Math.random().toString(36).slice(2, 9);
const course = () => ({ id: uid(), name: '', credits: 4, grade: 'A' });
const fresh = () => ({ target: 75, sems: [{ id: uid(), courses: [course()] }], subjects: [] });

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); }
};

export const gpa = (courses) => {
  const credits = courses.reduce((n, c) => n + (Number(c.credits) || 0), 0);
  const total = courses.reduce((n, c) => n + (Number(c.credits) || 0) * POINTS[c.grade], 0);
  return credits ? (total / credits).toFixed(2) : '–';
};

export const advice = (attended, total, target) => {
  if (!total) return { ok: true, pct: null, text: 'No classes marked yet' };
  const pct = (attended / total) * 100;
  if (attended * 100 >= target * total) {
    const n = Math.floor((attended * 100) / target) - total;
    return { ok: true, pct, text: n > 0 ? `You can miss ${n} more` : 'Don’t miss the next class' };
  }
  if (target >= 100) return { ok: false, pct, text: '100% is no longer possible' };
  const n = Math.ceil((target * total - 100 * attended) / (100 - target));
  return { ok: false, pct, text: `Attend the next ${n} in a row` };
};

const CSS = `
.ac{max-width:960px;margin:0 auto;padding:32px 16px;color:#1B1917;font-family:'Plus Jakarta Sans',system-ui,sans-serif;text-align:left}
.ac h1{font-size:32px;margin:0 0 16px}.ac h2{font-size:18px;margin:0}
.ac button,.ac input,.ac select{font:inherit;color:inherit;border:1px solid #D9D2C3;background:#fff;border-radius:8px;padding:8px 12px;min-width:0}
.ac button{cursor:pointer}.ac button.on,.ac button.main{background:#1B1917;color:#fff;border-color:#1B1917}
.ac .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
.ac .box{background:#FFFDF9;border:1px solid #E7E1D4;border-radius:14px;padding:16px;margin-top:16px}
.ac .big{font-size:56px;font-weight:700;line-height:1.1}
.ac .grow{flex:1 1 160px}.ac .num{width:80px}.ac .push{margin-left:auto}
.ac .bar{height:8px;border-radius:8px;background:#EEE8DB;margin-top:12px;overflow:hidden}
.ac .bar i{display:block;height:100%;background:#047857}.ac .low .bar i{background:#BE123C}
.ac .low .msg{color:#BE123C}.ac .msg{color:#047857;font-weight:600}
`;

export default function Academics() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('cgpa');
  const [name, setName] = useState('');

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked */ }
  }, [data]);

  const setSem = (id, fn) => setData((d) => ({ ...d, sems: d.sems.map((s) => (s.id === id ? { ...s, courses: fn(s.courses) } : s)) }));
  const setSubs = (fn) => setData((d) => ({ ...d, subjects: fn(d.subjects) }));
  const patch = (list, id, change) => list.map((x) => (x.id === id ? { ...x, ...change } : x));

  const add = () => {
    if (!name.trim()) return;
    setSubs((l) => [...l, { id: uid(), name: name.trim(), attended: 0, total: 0, log: [] }]);
    setName('');
  };
  const mark = (s, present) => setSubs((l) => patch(l, s.id, { attended: s.attended + present, total: s.total + 1, log: [...s.log, present] }));
  const undo = (s) => setSubs((l) => patch(l, s.id, { attended: s.attended - s.log.at(-1), total: s.total - 1, log: s.log.slice(0, -1) }));
  // Lets a student enter the counts they already have.
  const setCount = (s, key, value) => {
    const next = { ...s, [key]: Math.max(0, Math.floor(Number(value) || 0)), log: [] };
    if (key === 'attended') next.total = Math.max(next.total, next.attended);
    else next.attended = Math.min(next.attended, next.total);
    setSubs((l) => patch(l, s.id, next));
  };

  return (
    <div className="ac">
      <style>{CSS}</style>
      <h1>Academics</h1>
      <div className="row">
        <button className={tab === 'cgpa' ? 'on' : ''} onClick={() => setTab('cgpa')}>CGPA</button>
        <button className={tab === 'att' ? 'on' : ''} onClick={() => setTab('att')}>Attendance</button>
      </div>

      {tab === 'cgpa' && (
        <>
          <div className="box">
            <div>Your CGPA</div>
            <div className="big">{gpa(data.sems.flatMap((s) => s.courses))}</div>
          </div>
          {data.sems.map((s, i) => (
            <div className="box" key={s.id}>
              <div className="row" style={{ marginTop: 0 }}>
                <h2>Semester {i + 1}</h2>
                <span>SGPA {gpa(s.courses)}</span>
                <button className="push" onClick={() => setData((d) => ({ ...d, sems: d.sems.filter((x) => x.id !== s.id) }))}>Remove semester</button>
              </div>
              {s.courses.map((c) => (
                <div className="row" key={c.id}>
                  <input className="grow" aria-label="Course name" placeholder="Course name" value={c.name} onChange={(e) => setSem(s.id, (l) => patch(l, c.id, { name: e.target.value }))} />
                  <input className="num" aria-label="Credits" type="number" min="0" value={c.credits} onChange={(e) => setSem(s.id, (l) => patch(l, c.id, { credits: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)) }))} />
                  <select aria-label="Grade" value={c.grade} onChange={(e) => setSem(s.id, (l) => patch(l, c.id, { grade: e.target.value }))}>
                    {Object.entries(POINTS).map(([g, p]) => <option key={g} value={g}>{g} ({p})</option>)}
                  </select>
                  <button aria-label="Remove course" onClick={() => setSem(s.id, (l) => l.filter((x) => x.id !== c.id))}>✕</button>
                </div>
              ))}
              <div className="row"><button onClick={() => setSem(s.id, (l) => [...l, course()])}>Add course</button></div>
            </div>
          ))}
          <div className="row"><button className="main" onClick={() => setData((d) => ({ ...d, sems: [...d.sems, { id: uid(), courses: [course()] }] }))}>Add semester</button></div>
        </>
      )}

      {tab === 'att' && (
        <>
          <div className="row">
            <input className="grow" aria-label="Subject name" placeholder="Subject name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
            <button className="main" onClick={add}>Add subject</button>
            <label>Target % <input className="num" type="number" min="1" max="100" value={data.target} onChange={(e) => setData((d) => ({ ...d, target: Math.min(100, Math.max(1, Number(e.target.value) || 75)) }))} /></label>
          </div>
          {!data.subjects.length && <div className="box">Add your first subject to start tracking.</div>}
          {data.subjects.map((s) => {
            const a = advice(s.attended, s.total, data.target);
            return (
              <div className={`box ${a.ok ? '' : 'low'}`} key={s.id}>
                <div className="row" style={{ marginTop: 0 }}>
                  <h2>{s.name}</h2>
                  <strong className="push">{a.pct === null ? '–' : `${a.pct.toFixed(1)}%`}</strong>
                </div>
                <div className="bar"><i style={{ width: `${a.pct || 0}%` }} /></div>
                <div className="row">
                  <label>Attended <input className="num" type="number" min="0" value={s.attended} onChange={(e) => setCount(s, 'attended', e.target.value)} /></label>
                  <label>Held <input className="num" type="number" min="0" value={s.total} onChange={(e) => setCount(s, 'total', e.target.value)} /></label>
                  <span className="msg">{a.text}</span>
                </div>
                <div className="row">
                  <button onClick={() => mark(s, 1)}>Present</button>
                  <button onClick={() => mark(s, 0)}>Absent</button>
                  <button disabled={!s.log.length} onClick={() => undo(s)}>Undo</button>
                  <button className="push" onClick={() => setSubs((l) => l.filter((x) => x.id !== s.id))}>Remove</button>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
