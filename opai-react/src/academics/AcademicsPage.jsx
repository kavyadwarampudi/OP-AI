import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './academics.css';
import { api } from '../lib/api.js';
import { stream } from '../lib/stream.js';
import { frameBatch } from '../lib/frameBatch.js';
import Markdown from '../karna/Markdown.jsx';
import '../karna/markdown.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { findSubjectSection, listSubjects, matchSubject, generateQuestions, generateSummary, newId, parseUnits, toMarkdown } from './study.js';

initTheme();

/* ---------- constants ---------- */
const KEY = 'opai-academics-v1';
const CW = 300, CH = 212, GAP = 24, UX = 400, COLS = 3, UH = CH + GAP; // unit card size and grid
const SW = COLS * CW + (COLS - 1) * GAP; // study frame width = unit grid width
const STEPS = ['syllabus', 'subject', 'units', 'style', 'study'];
const STEP_NAME = { syllabus: 'Add syllabus', subject: 'Pick subject', units: 'Check units', style: 'Question style', study: 'Ready to study' };
const STYLE_LABEL = { mixed: 'Mixed (2, 5 and 10 marks)', short: 'Short (2 and 5 marks)', long: 'Long (5 and 10 marks)' };

const SAMPLE = `Operating Systems
Unit 1: Introduction to Operating Systems - OS functions, types of operating systems, system calls, kernel structure
Unit 2: Process Management - processes and threads, CPU scheduling, context switching, inter-process communication
Unit 3: Synchronization and Deadlocks - critical section, semaphores, monitors, deadlock detection, deadlock prevention
Unit 4: Memory Management - paging, segmentation, virtual memory, page replacement, thrashing
Unit 5: Storage and File Systems - file allocation methods, directory structure, disk scheduling, RAID`;

const WELCOME = {
  r: 'ai',
  t: "Hi, I'm KARNA. Let's set up a subject. Upload your syllabus with the + button (PDF or text), drop it on the canvas, or paste it here.",
  chips: [{ label: 'Try a sample syllabus', say: 'sample' }],
};
const FRESH = { msgs: [WELCOME], step: 'syllabus', subject: '', units: [], style: 'mixed', syl: null, studyId: null, openQ: null, seen: [], packs: {} };

const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.msgs ? { ...FRESH, ...s } : FRESH; } catch { return FRESH; } };

/* ---------- icons ---------- */
const P = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  send: <path d="M5 12h14M13 6l6 6-6 6" />,
  clip: <path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L14 7.5" />,
  select: <path d="m5 3 14 8-6 1.8L10.5 19z" />,
  hand: <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V13m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L4 14.5a1.6 1.6 0 0 1 2.5-2L8 14" />,
  fit: <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  collapse: <path d="M15 4v5h5M9 20v-5H4M20 9l-6 6M4 15l6-6" />,
  dl: <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  chat: <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />,
  plusc: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  reset: <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5" />,
};
const I = ({ k }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>
);

/* `code` in chat text */
const Rich = ({ t }) => t.split('`').map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s));

const unitLines = (units) => units.map((u, i) => `${i + 1}. ${u.title} · ${u.topics.length} ${u.topics.length === 1 ? 'topic' : 'topics'}`);
const ai = (t, extra = {}) => ({ r: 'ai', t, ...extra });
const idx = (s, units) => { const n = parseInt(s, 10) - 1; return n >= 0 && n < units.length ? n : -1; };

/* ---------- chat brain: rule based, no network. Returns { patch, msgs } ---------- */
function respond(a, text) {
  const t = text.trim();
  const l = t.toLowerCase();
  const units = a.units;
  const NEXT = { label: 'Next', say: 'next' };

  const ingest = (body, name) => {
    const parsed = parseUnits(body);
    const first = body.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || '';
    const guess = first && first.length <= 60 && !/^(unit|module|chapter|section)\b/i.test(first) ? first.replace(/^(syllabus|course)\s*[:\-]\s*/i, '') : '';
    return {
      patch: { syl: { name, text: body.slice(0, 6000) }, units: parsed, step: 'subject', studyId: null, openQ: null },
      msgs: [
        ai(parsed.length ? `Read ${name}. I found ${parsed.length} ${parsed.length === 1 ? 'unit' : 'units'}.` : `Read ${name}, but I could not find unit headings. You can add them yourself in the next step.`),
        ai('What is this subject called?', { chips: guess ? [{ label: guess, say: guess }] : [] }),
      ],
    };
  };

  const showUnits = (patch, lead) => ({
    patch: { ...patch, step: patch.step || a.step },
    msgs: [
      ai(lead, { list: unitLines(patch.units || units) }),
      ai('Fix anything with `rename 2 to ...`, `remove 3`, `topics 1: a, b, c` or `add unit Title: topic, topic`. Press Next when the list is right.', { chips: [NEXT] }),
    ],
  });

  /* start over from pasted text or the sample, at any step */
  if (/^(try a )?sample( syllabus)?$/.test(l)) return ingest(SAMPLE, 'the sample syllabus');

  if (a.step === 'syllabus') {
    if (t.length >= 40) return ingest(t, 'your pasted text');
    return { patch: {}, msgs: [ai('Upload a PDF or text file with the + button, or paste the syllabus text here.', { chips: [{ label: 'Try a sample syllabus', say: 'sample' }] })] };
  }

  if (a.step === 'subject' && !/^(next|skip)$/.test(l)) {
    const name = t.replace(/^subject\s*[:\-]?\s*/i, '').slice(0, 80);
    return showUnits({ subject: name, step: 'units', units }, units.length ? `Subject: ${name}. Here are the units I found:` : `Subject: ${name}. No units yet, so add them one by one.`);
  }
  if (a.step === 'subject') return showUnits({ subject: a.subject || 'My subject', step: 'units', units }, 'Here are the units:');

  /* editing commands work in every later step */
  let m;
  if ((m = t.match(/^subject\s*(?:to|:|-)?\s*(.+)$/i))) return { patch: { subject: m[1].slice(0, 80) }, msgs: [ai(`Subject is now ${m[1]}.`)] };
  if ((m = t.match(/^rename\s+(\d+)\s+(?:to|as)?\s*(.+)$/i))) {
    const i = idx(m[1], units);
    if (i < 0) return { patch: {}, msgs: [ai(`There is no unit ${m[1]}.`)] };
    return { patch: { units: units.map((u, k) => (k === i ? { ...u, title: m[2] } : u)) }, msgs: [ai(`Unit ${i + 1} is now ${m[2]}.`)] };
  }
  if ((m = t.match(/^(?:remove|delete)\s+(?:unit\s+)?(\d+)$/i))) {
    const i = idx(m[1], units);
    if (i < 0) return { patch: {}, msgs: [ai(`There is no unit ${m[1]}.`)] };
    const rest = units.filter((_, k) => k !== i);
    return { patch: { units: rest, studyId: a.studyId === units[i].id ? null : a.studyId }, msgs: [ai(`Removed ${units[i].title}. ${rest.length} left.`)] };
  }
  if ((m = t.match(/^topics\s+(\d+)\s*[:\-]?\s*(.+)$/i))) {
    const i = idx(m[1], units);
    if (i < 0) return { patch: {}, msgs: [ai(`There is no unit ${m[1]}.`)] };
    const topics = m[2].split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    return { patch: { units: units.map((u, k) => (k === i ? { ...u, topics } : u)), openQ: null }, msgs: [ai(`Unit ${i + 1} now has ${topics.length} topics.`)] };
  }
  if ((m = t.match(/^add\s+(?:a\s+)?unit\s*[:\-]?\s*(.+)$/i))) {
    const [title, ...rest] = m[1].split(':');
    const topics = rest.join(':').split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    const u = { id: newId(), title: title.trim(), topics };
    return { patch: { units: [...units, u], step: a.step === 'syllabus' ? 'units' : a.step }, msgs: [ai(`Added unit ${units.length + 1}: ${u.title}.`)] };
  }
  if ((m = l.match(/^(?:study|open)\s+(?:unit\s+)?(\d+)$/)) && a.step === 'study') {
    const i = idx(m[1], units);
    if (i >= 0) return { patch: { studyId: units[i].id, openQ: null }, msgs: [ai(`Opened unit ${i + 1}.`)] };
  }
  if ((m = l.match(/\b(short|long|mixed)\b/)) && (a.step === 'style' || a.step === 'study') && /style|question|marks|^(short|long|mixed)/.test(l)) {
    const patch = { style: m[1], openQ: null };
    return a.step === 'style'
      ? { patch, msgs: [ai(`Questions will be ${STYLE_LABEL[m[1]]}. Ready to build your study workspace?`, { chips: [{ label: 'Finalize', say: 'finalize' }] })] }
      : { patch, msgs: [ai(`Switched to ${STYLE_LABEL[m[1]]}.`)] };
  }

  const go = /^(next|yes|ok(ay)?|looks good|good|continue|y)$/.test(l);
  const fin = /^(finali[sz]e|done|build|start|go)$/.test(l);

  if (a.step === 'units' && (go || fin)) {
    if (!units.length) return { patch: {}, msgs: [ai('Add at least one unit first, for example `add unit Process Management: scheduling, threads`.')] };
    return {
      patch: { step: 'style' },
      msgs: [ai('How should I set the practice questions?', { chips: Object.entries(STYLE_LABEL).map(([k, v]) => ({ label: v, say: `style ${k}` })) })],
    };
  }
  if (a.step === 'style' && (go || fin)) return finalize(a);

  if (a.step === 'study') {
    return { patch: {}, msgs: [ai('Your workspace is ready. Tap a unit on the canvas to open it. You can still edit with `rename`, `remove`, `topics` or `add unit`, or say `style short` to change the questions.')] };
  }
  const lead = /^(no|nope|wrong|change|edit|fix|not right)$/.test(l) ? 'Okay, what should change?' : /^(rename|remove|delete|topics|add)\b/.test(l) ? 'I need the full command.' : 'I did not catch that.';
  return { patch: {}, msgs: [ai(`${lead} Try: \`rename 2 to Graph Theory\`, \`remove 3\`, \`topics 1: logic, sets\` or \`add unit Title: topic, topic\`. If the list is right, press Next.`, { chips: [NEXT] })] };
}

function finalize(a) {
  return {
    patch: { step: 'study', studyId: a.units[0]?.id ?? null, openQ: null },
    msgs: [ai('Done. Your study workspace is on the canvas. Each unit opens its summary and practice questions, and tapping a question shows its answer outline.')],
  };
}

/* ---------- page ---------- */
export default function AcademicsPage() {
  const [app, setApp] = useState(load);
  const [view, setView] = useState({ x: 40, y: 60, k: 1, anim: false });
  const [tool, setTool] = useState('select');
  const [chatOpen, setChatOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState('');
  const [packBusy, setPackBusy] = useState(false);
  const [packError, setPackError] = useState('');
  const running = useRef(false);
  const packRunning = useRef(false);
  const controller = useRef(null);
  const [ans, setAns] = useState({}); // model answers by question id (kept for this visit only)
  const [ansBusy, setAnsBusy] = useState(null);
  const [ansErr, setAnsErr] = useState('');
  const ansCtl = useRef(null);
  const subjList = useRef([]); // subjects found inside a big PDF
  const fullText = useRef(''); // whole text of a long multi-subject PDF, kept only while setting up
  useEffect(() => () => controller.current?.abort(), []);
  const [drag, setDrag] = useState(false);
  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  const logRef = useRef(null);
  const fileRef = useRef(null);
  const panRef = useRef(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const { msgs, step, subject, units, style, syl, studyId, openQ } = app;
  const seen = useMemo(() => new Set(app.seen), [app.seen]);
  const patch = useCallback((p) => setApp((s) => ({ ...s, ...p })), []);
  const unlocked = step === 'study';

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(app)); } catch { /* private mode */ } }, [app]);
  /* Follow the conversation only while the reader is at the bottom. Streaming updates jump instantly (a smooth scroll
     restarted on every chunk stutters); a new message glides. Scrolling up to read pauses it; sending resumes it. */
  const stick = useRef(true);
  const lastCount = useRef(msgs.length);
  const onLogScroll = () => { const el = logRef.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; };
  useEffect(() => {
    const el = logRef.current; if (!el) return;
    const added = msgs.length !== lastCount.current; lastCount.current = msgs.length;
    if (added && msgs[msgs.length - 1]?.r === 'me') stick.current = true;
    if (!stick.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: added && !live ? 'smooth' : 'auto' });
  }, [msgs.length, busy, live, chatOpen]);

  /* ---------- canvas: layout, pan, zoom ---------- */
  const study = unlocked ? units.find((u) => u.id === studyId) : null;
  const rows = Math.max(1, Math.ceil(units.length / COLS));
  const studyY = rows * UH + 40;

  const inset = () => {
    const el = canvasRef.current; if (!el) return { l: 0, b: 0, w: 800, h: 600 };
    const w = el.clientWidth, h = el.clientHeight;
    if (!chatOpen) return { l: 0, b: 0, w, h };
    return w > 760 ? { l: 452, b: 0, w, h } : { l: 0, b: Math.round(h * 0.52), w, h };
  };
  const focus = useCallback((ids, maxK = 1, top = false) => {
    const els = ids.map((id) => worldRef.current?.querySelector(`[data-f="${id}"]`)).filter(Boolean);
    if (!els.length) return;
    const x0 = Math.min(...els.map((e) => e.offsetLeft)), y0 = Math.min(...els.map((e) => e.offsetTop));
    const x1 = Math.max(...els.map((e) => e.offsetLeft + e.offsetWidth)), y1 = Math.max(...els.map((e) => e.offsetTop + e.offsetHeight));
    const v = inset();
    const aw = v.w - v.l - 80, ah = v.h - v.b - 140;
    const k = Math.max(0.12, Math.min(maxK, aw / (x1 - x0), top ? 9 : ah / (y1 - y0)));
    const y = top ? 84 - y0 * k : 84 + (ah - (y1 - y0) * k) / 2 - y0 * k; // a tall study frame: fit the width, start at its top, scroll down by dragging
    setView({ k, x: v.l + 40 + (aw - (x1 - x0) * k) / 2 - x0 * k, y, anim: true });
  }, [chatOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = useCallback((f, cx, cy, anim = false) => {
    setView((v) => {
      const k = Math.max(0.1, Math.min(2.5, v.k * f));
      return { k, x: cx - (cx - v.x) * (k / v.k), y: cy - (cy - v.y) * (k / v.k), anim };
    });
  }, []);
  const zoomBtn = (f) => { const r = canvasRef.current.getBoundingClientRect(); zoomAt(f, r.width / 2, r.height / 2, true); };

  useEffect(() => {
    const el = canvasRef.current;
    const wheel = (e) => {
      if (e.target.closest?.('.ac-scroll')) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0105), e.clientX - r.left, e.clientY - r.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY, anim: false }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const down = (e) => {
    if (e.button !== 0 || e.target.closest('.ac-frame button, .ac-frame a, .ac-frame input')) return;
    panRef.current = { x: e.clientX, y: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    canvasRef.current.classList.add('panning');
  };
  const move = (e) => {
    const p = panRef.current; if (!p) return;
    setView((v) => ({ ...v, x: p.vx + e.clientX - p.x, y: p.vy + e.clientY - p.y, anim: false }));
  };
  const up = () => { panRef.current = null; canvasRef.current?.classList.remove('panning'); };

  /* fit when the layout first appears, and glide to the study frame when a unit opens */
  const nFrames = (syl ? 1 : 0) + units.length;
  const shownFrames = useRef(0);
  useLayoutEffect(() => {
    if (nFrames && !shownFrames.current) {
      focus(['syl', ...units.map((u) => u.id)].filter((id) => id !== 'syl' || syl), 1);
    } else if (nFrames > shownFrames.current && shownFrames.current) {
      focus(['syl', ...units.map((u) => u.id)].filter((id) => id !== 'syl' || syl), 1);
    }
    shownFrames.current = nFrames;
  }, [nFrames]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (study) focus(['study'], 1, true); }, [studyId, unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- chat ---------- */
  const addMsgs = (list, p = {}) => setApp((s) => ({ ...s, ...p, msgs: [...s.msgs.map((m) => (m.chips ? { ...m, chips: null } : m)), ...list] }));
  const context = (u) => ({ subject: subject.slice(0,160), unit: { title: u.title.slice(0,240), topics: u.topics.slice(0,20).map(t => t.slice(0,240)) }, style });
  const ingest = async (body, name) => {
    if (body.trim().length > 14000) { /* a big PDF holds many subjects: ask which one before reading anything */
      fullText.current = body;
      subjList.current = listSubjects(body);
      const found = subjList.current;
      addMsgs(found.length ? [
        ai(`This file has ${found.length} subjects. Which one do you want to study?`, { list: found.slice(0, 80).map((c, i) => `${i + 1}. ${c.title}`) }),
        ai('Type its number, its name, or a short code like `DLCO`.'),
      ] : [
        ai(`${name} is long (${Math.round(body.length / 1000)}k characters), so it probably covers many subjects.`),
        ai('Which subject should I study from it? Type its full name as printed in the PDF.'),
      ], { syl: { name, text: body.slice(0, 14000) }, units: [], subject: '', step: 'subject', studyId: null, openQ: null, packs: {}, seen: [] });
      return;
    }
    fullText.current = '';
    const out = respond({ ...app, step: 'syllabus' }, body.trim());
    out.patch.syl = { name, text: body.slice(0, 14000) };
    out.patch.packs = {}; out.patch.seen = [];
    try {
      const parsed = await api('/academics/ai/parse', { method: 'POST', body: { text: body.trim().slice(0,14000) }, timeout: 120000 });
      if (!parsed.units.length) throw new Error('No units found');
      out.patch.units = parsed.units.map(u => ({ ...u, id: newId() }));
      out.msgs = [ai(`AI extracted ${parsed.units.length} units from ${name}. Review them before continuing.`), ai('What is this subject called?', { chips: parsed.subject ? [{label: parsed.subject, say: parsed.subject}] : [] })];
    } catch {
      out.msgs.unshift(ai('AI parsing unavailable. Using the local syllabus parser instead; review the units.'));
    }
    if (body.trim().length > 14000) out.msgs.unshift(ai('AI parsing is limited to the first 14,000 characters. Review all units against the original syllabus.'));
    addMsgs(out.msgs, out.patch);
  };
  const pickSubject = async (v) => {
    running.current = true; setBusy(true); addMsgs([{ r: 'me', t: v.slice(0, 220) }]);
    const name = v.replace(/^subject\s*[:\-]?\s*/i, '').slice(0, 80);
    try {
      let hit = null; let matched = '';
      if (subjList.current.length) {
        const m = matchSubject(subjList.current, name);
        if (m.options) {
          addMsgs([ai('That fits more than one subject. Which one?', { list: m.options.map((o, i) => `${i + 1}. ${o.title}`), chips: m.options.map((o) => ({ label: o.title, say: o.title })) })]);
          return;
        }
        if (m.hit) { hit = { text: m.hit.text }; matched = m.hit.title; }
      }
      if (!hit && !/^\d{1,3}$/.test(name)) hit = findSubjectSection(fullText.current || syl.text, name);
      if (!hit) {
        addMsgs([ai(subjList.current.length
          ? `I could not match "${name}". Type a number from the list, or part of the subject name.`
          : `I could not find "${name}" with unit headings in this file.${fullText.current ? '' : ' The full file is no longer loaded, so upload it again.'} Try the full course title as printed in the PDF.`)]);
        return;
      }
      let parsedUnits; let subj = matched || name;
      try {
        const parsed = await api('/academics/ai/parse', { method: 'POST', body: { text: hit.text.slice(0, 14000) }, timeout: 120000 });
        if (!parsed.units.length) throw new Error('none');
        parsedUnits = parsed.units.map((u) => ({ ...u, id: newId() })); subj = matched || parsed.subject || name;
      } catch { parsedUnits = parseUnits(hit.text); }
      if (!parsedUnits.length) { addMsgs([ai(`I found ${name}, but could not read its units. Paste that subject's syllabus text here instead.`)]); return; }
      fullText.current = ''; subjList.current = [];
      addMsgs([
        ai(`Got it: ${subj}. Here are its ${parsedUnits.length} units:`, { list: unitLines(parsedUnits) }),
        ai('Fix anything with `rename 2 to ...`, `remove 3`, `topics 1: a, b, c` or `add unit Title: topic, topic`. Press Next when the list is right.', { chips: [{ label: 'Next', say: 'next' }] }),
      ], { subject: subj, units: parsedUnits, step: 'units', syl: { name: syl.name, text: hit.text.slice(0, 14000) }, studyId: null, openQ: null, packs: {}, seen: [] });
    } finally { running.current = false; setBusy(false); }
  };
  const send = async (raw) => {
    const v = (raw ?? text).trim();
    if (!v || running.current || packRunning.current) return;
    setText('');
    const sample = /^(try a )?sample( syllabus)?$/i.test(v);
    if (sample || (step === 'syllabus' && v.length >= 40)) {
      running.current = true; setBusy(true); addMsgs([{r:'me',t: sample ? v : v.slice(0,220)}]);
      try { await ingest(sample ? SAMPLE : v, sample ? 'the sample syllabus' : 'your pasted text'); }
      finally { running.current = false; setBusy(false); }
      return;
    }
    if (step === 'subject' && !units.length && syl && !/^(next|skip)$/i.test(v)) { await pickSubject(v); return; }
    const out = respond(app, v);
    const command = /^(?:subject\s*(?:to|:|-)|rename\s+\d|(?:remove|delete)\s+(?:unit\s+)?\d|topics\s+\d|add\s+(?:a\s+)?unit|(?:study|open)\s+(?:unit\s+)?\d|style\s+(?:mixed|short|long))\b/i.test(v) || /^(short|long|mixed)$/i.test(v);
    if (step !== 'study' || command || Object.keys(out.patch).length) {
      addMsgs([{r:'me',t:v}, ...out.msgs], out.patch); return;
    }
    if (!study) { addMsgs([{r:'me',t:v}, ai('Select a unit first.')]); return; }
    running.current = true; setBusy(true); setLive(''); addMsgs([{r:'me',t:v}]);
    const ctl = new AbortController(); controller.current = ctl;
    let answer = '';
    const push = frameBatch(setLive);
    try {
      await stream('/academics/ai/chat/stream', { ...context(study), question: v.slice(0,8000), history: msgs.slice(-8).map(m=>({role:m.r === 'ai' ? 'assistant' : 'user', content:m.t.slice(0,1200)})) }, delta => { answer += delta; push(answer); }, ctl.signal);
      addMsgs([ai(answer)]);
    } catch(e) { addMsgs([ai(ctl.signal.aborted ? 'Reply stopped.' : `AI unavailable: ${e.message}. Local study outlines remain available.`)]); }
    finally { push.cancel(); controller.current = null; setLive(''); running.current = false; setBusy(false); }
  };

  const readFile = async (file) => {
    if (!file || running.current || packRunning.current) return;
    running.current = true; setBusy(true); addMsgs([{ r: 'me', t: file.name }]);
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('File exceeds 25 MB.');
      let body = '';
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        const { pdfText } = await import('./pdfText.js'); body = await pdfText(file);
      } else if (/\.(txt|md|csv|text)$/i.test(file.name) || file.type.startsWith('text/')) body = await file.text();
      else throw new Error('Use a PDF or text file.');
      if (body.trim().length < 40) throw new Error('Not enough extractable text. For scanned PDFs, paste the syllabus text.');
      await ingest(body, file.name);
    } catch(e) { addMsgs([ai(e.message || 'Could not read the file.')]); }
    finally { running.current = false; setBusy(false); }
  };

  const onDrop = (e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files?.[0]); };

  /* ---------- actions ---------- */
  const openUnit = (u) => { setPackError(''); patch({ studyId: u.id, openQ: null }); };
  const toggleQ = (q) => setApp((s) => ({ ...s, openQ: s.openQ === q.id ? null : q.id, seen: s.seen.includes(q.id) ? s.seen : [...s.seen, q.id] }));
  const reset = () => { if (running.current || packRunning.current) return; if (window.confirm('Start a new subject? This clears the current one.')) { setApp({ ...FRESH, msgs: [WELCOME] }); shownFrames.current = 0; setView({ x: 40, y: 60, k: 1, anim: true }); setMenuOpen(false); } };
  const exportMd = () => {
    const md = units.map(u => {
      const pack = app.packs?.[JSON.stringify([subject,u.id,u.title,u.topics,style])];
      if (!pack) return toMarkdown(subject,[u],style);
      return [`# ${subject} — ${u.title}`, 'AI-generated study pack', pack.summary.intro, ...pack.summary.points.map(p=>`- ${p.topic}: ${p.note}`), ...pack.summary.revise, ...pack.questions.flatMap(q=>[`## ${q.text} (${q.marks} marks)`,...q.steps.map(([a,b])=>`- ${a}: ${b}`)])].join('\n\n');
    }).join('\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${(subject || 'study-pack').replace(/[^\w]+/g, '-').toLowerCase()}.md`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMenuOpen(false);
  };

  const packKey = (u) => JSON.stringify([subject,u.id,u.title,u.topics,style]);
  const savedPack = study ? app.packs?.[packKey(study)] : null;
  const questions = useMemo(() => study ? (savedPack ? savedPack.questions.map((q,i)=>({...q,id:`${study.id}:ai:${style}:${i}`,minutes:({2:3,5:8,10:18})[q.marks]})) : generateQuestions(subject, study, style)) : [], [study, subject, style, savedPack]);
  const summary = useMemo(() => study ? (savedPack?.summary || generateSummary(subject, study, units.indexOf(study) + 1)) : null, [study, subject, units, savedPack]);
  const generatePack = async () => {
    if (!study || packRunning.current || running.current) return;
    packRunning.current = true; setPackBusy(true); setPackError('');
    const key = packKey(study);
    try {
      const result = await api('/academics/ai/study-pack', { method:'POST', body:context(study), timeout:120000 });
      setAns({}); setApp(s => ({...s, openQ:null, packs:Object.fromEntries([...Object.entries(s.packs || {}).filter(([k])=>k!==key).slice(-9),[key,result]])}));
    } catch(e) { setPackError(e.message); }
    finally { packRunning.current = false; setPackBusy(false); }
  };
  const writeAnswer = async (q) => {
    if (ansBusy || running.current || packRunning.current || !study) return;
    setAnsBusy(q.id); setAnsErr(''); setAns((s) => ({ ...s, [q.id]: '' }));
    const ctl = new AbortController(); ansCtl.current = ctl;
    let text = '';
    const push = frameBatch((t) => setAns((s) => ({ ...s, [q.id]: t })));
    try {
      await stream('/academics/ai/answer/stream', { ...context(study), question: q.text.slice(0, 300), marks: q.marks }, (d) => { text += d; push(text); }, ctl.signal);
    } catch (e) {
      if (ctl.signal.aborted) { if (!text) setAns((s) => { const n = { ...s }; delete n[q.id]; return n; }); }
      else { setAnsErr(`AI unavailable: ${e.message}`); setAns((s) => { const n = { ...s }; if (!text) delete n[q.id]; return n; }); }
    } finally { push.flush(); ansCtl.current = null; setAnsBusy(null); }
  };
  const activeQ = questions.find((q) => q.id === openQ);
  const sx = Math.round(view.x), sy = Math.round(view.y);
  const gs = 24 * view.k;

  return (
    <div className="ac-page">
      {/* ---------- top bar ---------- */}
      <header className="ac-top">
        <div className="ac-menuwrap">
          <button type="button" className="ac-btn sq" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen}><I k="menu" /></button>
          {menuOpen && (
            <>
              <div className="ac-away" onClick={() => setMenuOpen(false)} />
              <div className="ac-drop" role="menu">
                <a href="/menu" role="menuitem"><I k="home" />Back to OPAI Space</a>
                <button type="button" role="menuitem" onClick={exportMd} disabled={!units.length}><I k="dl" />Export study pack</button>
                <button type="button" role="menuitem" onClick={reset}><I k="reset" />New subject</button>
              </div>
            </>
          )}
        </div>
        <h1 className="ac-name">{subject || 'Academics'}<span>{unlocked ? 'Study workspace' : 'Set up'}</span></h1>
        <div className="ac-right">
          <button type="button" className="ac-btn pill" onClick={exportMd} disabled={!units.length}><I k="dl" /><span>Export</span></button>
          <ThemeToggle />
        </div>
      </header>

      {/* ---------- canvas ---------- */}
      <main
        ref={canvasRef}
        className={`ac-canvas t-${tool}${drag ? ' drop' : ''}`}
        style={{ '--ox': `${sx}px`, '--oy': `${sy}px`, '--gs': `${gs}px` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
      >
        {!nFrames && (
          <div className="ac-empty">
            <div className="ac-empty-i"><I k="file" /></div>
            <b>A blank canvas</b>
            <span>Drop your syllabus here, or tell KARNA in the chat.</span>
          </div>
        )}
        <div ref={worldRef} className={`ac-world${view.anim ? ' anim' : ''}`} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }}>
          {syl && (
            <section className="ac-frame ac-syl" data-f="syl" style={{ left: 0, top: 0, width: 340 }}>
              <h2><I k="file" />Syllabus</h2>
              <p className="ac-fn">{syl.name}</p>
              <pre>{syl.text.slice(0, 700)}{syl.text.length > 700 ? '\n…' : ''}</pre>
            </section>
          )}

          {syl && units.length > 0 && (
            <svg className="ac-links" width="1" height="1" aria-hidden="true">
              {units.filter((_, i) => i % COLS === 0).map((u, r) => {
                const y = r * UH + CH / 2;
                return <path key={u.id} d={`M340 70 C 372 70, 368 ${y}, ${UX} ${y}`} pathLength="1" style={{ '--d': `${r * 90}ms` }} />;
              })}
            </svg>
          )}

          {units.map((u, i) => {
            const pk = app.packs?.[packKey(u)];
            const qs = pk ? pk.questions.map((_, k) => `${u.id}:ai:${style}:${k}`) : generateQuestions(subject, u, style).map((q) => q.id);
            const done = qs.filter((id) => seen.has(id)).length;
            const tot = qs.length;
            const on = studyId === u.id && unlocked;
            return (
              <section key={u.id} data-f={u.id} className={`ac-frame ac-unit${on ? ' on' : ''}`} style={{ left: UX + (i % COLS) * (CW + GAP), top: Math.floor(i / COLS) * UH, width: CW, height: CH, '--i': i }}>
                <span className="ac-un">Unit {i + 1}</span>
                <h3>{u.title}</h3>
                <ul>
                  {(u.topics.length ? u.topics : ['No topics yet']).slice(0, 4).map((t) => <li key={t}>{t}</li>)}
                  {u.topics.length > 4 && <li className="more">+{u.topics.length - 4} more</li>}
                </ul>
                <div className="ac-foot">
                  {unlocked ? (
                    <>
                      <button type="button" className="ac-study" onClick={() => openUnit(u)}>{on ? 'Open' : 'Study'}</button>
                      <span className="ac-prog"><span className="ac-bar" aria-hidden="true"><i style={{ width: `${tot ? Math.round((done / tot) * 100) : 0}%` }} /></span>{done}/{tot} reviewed</span>
                    </>
                  ) : <span className="ac-prog">Locked until you finalize</span>}
                </div>
              </section>
            );
          })}

          {study && summary && (
            <section className="ac-frame ac-study-f" data-f="study" style={{ left: UX, top: studyY, width: SW }}>
              <header>
                <div className="ac-hrow">
                  <span className="ac-un">Unit {units.indexOf(study) + 1} of {units.length}</span>
                  <div className="ac-pills" role="group" aria-label="Switch unit">
                    {units.map((u, i) => (
                      <button type="button" key={u.id} className={u.id === study.id ? 'on' : ''} onClick={() => openUnit(u)} aria-label={`Unit ${i + 1}: ${u.title}`} aria-pressed={u.id === study.id} title={u.title}>{i + 1}</button>
                    ))}
                  </div>
                </div>
                <h2>{study.title}</h2>
                <div className={`ac-ai-bar ${savedPack ? 'ok' : 'todo'}`}>
                  <span>{savedPack ? 'AI study pack ready. Open any question for the answer points.' : 'These are basic templates. Generate the AI study pack to get real explanations and answer points.'}</span>
                  <button type="button" onClick={generatePack} disabled={packBusy || busy}>{packBusy ? 'Generating…' : savedPack ? 'Regenerate' : 'Generate AI study pack'}</button>
                </div>
                {packError && <p className="ac-ai-error" role="alert">{packError}</p>}
              </header>
              <div className="ac-cols">
                <div className="ac-sum">
                  <h4>Summary</h4>
                  {savedPack ? (
                    <>
                      <p>{summary.intro}</p>
                      <ul>
                        {summary.points.map((p) => <li key={p.topic}><b>{p.topic}</b><span>{p.note}</span></li>)}
                      </ul>
                      <h5>Quick revision</h5>
                      <ol>{summary.revise.map((r) => <li key={r}>{r}</li>)}</ol>
                    </>
                  ) : (
                    <>
                      <p>{summary.points.length} {summary.points.length === 1 ? 'topic' : 'topics'} in this unit:</p>
                      <div className="ac-tchips">{summary.points.map((p) => <span key={p.topic}>{p.topic}</span>)}</div>
                    </>
                  )}
                </div>
                <div className="ac-qs">
                  <h4>Questions <small>{questions.length}</small></h4>
                  <ul>
                    {questions.map((q, n) => {
                      const o = q.id === openQ;
                      return (
                        <li key={q.id} className={o ? 'open' : ''}>
                          <button type="button" className="ac-q" aria-expanded={o} onClick={() => toggleQ(q)}>
                            <em>{seen.has(q.id) ? <I k="check" /> : n + 1}</em>
                            <span>{q.text}</span>
                            <i>{q.marks}m</i>
                          </button>
                          {o && (
                            <div className="ac-ans">
                              <p className="ac-ans-h">{savedPack ? "Answer points" : "Answer outline"} <small>about {q.minutes} min</small></p>
                              <ol>{q.steps.map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ol>
                              <div className="ac-model">
                                {!ans[q.id] && ansBusy !== q.id && <button type="button" className="ac-mbtn" onClick={() => writeAnswer(q)} disabled={!!ansBusy || busy || packBusy}>Write full model answer</button>}
                                {ansBusy === q.id && <button type="button" className="ac-mbtn" onClick={() => ansCtl.current?.abort()}>Stop</button>}
                                {ansErr && ansBusy === null && openQ === q.id && <p className="ac-ai-error" role="alert">{ansErr}</p>}
                                {(ans[q.id] || ansBusy === q.id) && (
                                  <div className={`ac-model-body${ansBusy === q.id ? ' live' : ''}`}>
                                    {ans[q.id] ? <Markdown t={ans[q.id]} /> : <p className="ac-dots"><i /><i /><i /></p>}
                                    {ans[q.id] && ansBusy === null && <button type="button" className="ac-mbtn ghost" onClick={() => writeAnswer(q)} disabled={busy || packBusy}>Rewrite</button>}
                                  </div>
                                )}
                              </div>
                              {(() => {
                                const rel = questions.filter((r) => r.id !== q.id && r.topic === q.topic).slice(0, 3);
                                return rel.length ? (
                                  <div className="ac-rel"><small>Related</small>{rel.map((r) => <button type="button" key={r.id} onClick={() => toggleQ(r)}>{r.text}</button>)}</div>
                                ) : null;
                              })()}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
              <p className="ac-note">{savedPack ? "AI-generated practice material. Verify important facts against your syllabus." : "Local outlines work offline. Generate an AI study pack for detailed answer points, or open a question and write a full model answer."}</p>
            </section>
          )}
        </div>
        {drag && <div className="ac-dropmsg">Drop to read this syllabus</div>}
      </main>

      {/* ---------- tools ---------- */}
      <nav className="ac-tools" aria-label="Canvas tools">
        <button type="button" className={tool === 'select' ? 'on' : ''} onClick={() => setTool('select')} aria-label="Select" title="Select"><I k="select" /></button>
        <button type="button" className={tool === 'hand' ? 'on' : ''} onClick={() => setTool('hand')} aria-label="Hand, drag to move" title="Hand"><I k="hand" /></button>
        <i />
        <button type="button" onClick={() => nFrames && focus(['syl', ...units.map((u) => u.id), ...(study ? ['study'] : [])].filter((id) => id !== 'syl' || syl), 1)} aria-label="Fit to screen" title="Fit all"><I k="fit" /></button>
        <button type="button" onClick={() => zoomBtn(1.25)} aria-label="Zoom in" title="Zoom in"><I k="plus" /></button>
        <button type="button" onClick={() => zoomBtn(0.8)} aria-label="Zoom out" title="Zoom out"><I k="minus" /></button>
      </nav>
      <div className="ac-zoom" aria-live="off">{Math.round(view.k * 100)}%</div>

      {/* ---------- chat ---------- */}
      {!chatOpen && <button type="button" className="ac-chatfab" onClick={() => setChatOpen(true)} aria-label="Open chat"><I k="chat" /></button>}
      <aside className={`ac-chat${chatOpen ? '' : ' shut'}`} aria-label="KARNA chat">
        <header>
          <span className={`ac-badge${busy || packBusy || ansBusy ? ' live' : ''}`}><i />KARNA</span>
          <div className="ac-steps" aria-label={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}>
            {STEPS.map((s, i) => <b key={s} className={i === STEPS.indexOf(step) ? 'on cur' : i < STEPS.indexOf(step) ? 'on' : ''} />)}
          </div>
          <span className="ac-stepn">{STEPS.indexOf(step) + 1}/{STEPS.length} · {STEP_NAME[step]}</span>
          <button type="button" className="ac-x" onClick={() => setChatOpen(false)} aria-label="Collapse chat"><I k="collapse" /></button>
        </header>
        <div className="ac-log" ref={logRef} onScroll={onLogScroll}>
          {msgs.map((m, i) => (
            <div key={i} className={`ac-msg ${m.r}`}>
              {m.r === 'ai' ? <Markdown t={m.t} /> : <p><Rich t={m.t} /></p>}
              {m.list && <ol>{m.list.map((s) => <li key={s}>{s.replace(/^\d+\.\s/, '')}</li>)}</ol>}
              {m.chips && (
                <div className="ac-chips">{m.chips.map((c) => <button type="button" key={c.label} onClick={() => send(c.say, c.label)}>{c.label}</button>)}</div>
              )}
            </div>
          ))}
          {busy && <div className="ac-msg ai" role="status">{live ? <div className="ac-live"><Markdown t={live} /></div> : <div className="ac-think"><p className="ac-dots"><i /><i /><i /></p><span>{step === 'study' ? 'Thinking' : 'Reading your syllabus'}</span></div>}</div>}
        </div>
        <form className="ac-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <textarea
            rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={step === 'syllabus' ? 'Paste your syllabus, or press +' : 'Message KARNA'}
            aria-label="Message KARNA" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <div className="ac-in-r">
            <button type="button" className="ac-attach" disabled={busy || packBusy} onClick={() => fileRef.current?.click()} aria-label="Upload syllabus"><I k="clip" /><span>Upload</span></button>
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.csv,text/*,application/pdf" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
            {live && <button type="button" className="ac-attach" onClick={() => controller.current?.abort()}>Stop</button>}<button type="submit" className="ac-send" disabled={!text.trim() || busy || packBusy} aria-label="Send"><I k="send" /></button>
          </div>
        </form>
      </aside>
    </div>
  );
}
