import { useEffect, useRef, useState } from 'react';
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
const KEYS = OPTIONS.map(([key]) => key);
const MAX_NOTE = 4000;
const CHAT_LIMIT = 1000;

export function localDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function SecondBrain({ selected = [], onApply, onClose }) {
  const [draft, setDraft] = useState(() => selected.filter(k => KEYS.includes(k)));
  const [note, setNote] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const [available, setAvailable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [preview, setPreview] = useState(null);
  const closeButton = useRef(null);
  const unsaved = note !== savedNote;

  useEffect(() => {
    let live = true;
    setError('');
    api('/karna/second-brain')
      .then(r => {
        if (!live) return;
        setNote(r.notes ?? '');
        setSavedNote(r.notes ?? '');
        setAvailable(Boolean(r.available));
        setLoaded(true);
      })
      .catch(e => { if (live) setError(e.message || 'Could not load your workspace.'); });
    return () => { live = false; };
  }, [attempt]);

  // Move focus into the dialog, and give it back when the dialog closes.
  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus();
    return () => previous?.focus?.();
  }, []);

  const canDiscard = () => !unsaved || window.confirm('Discard your unsaved memory changes?');
  const close = () => { if (!busy && canDiscard()) onClose(); };
  const apply = categories => {
    if (!canDiscard()) return;
    onApply(categories);
    onClose();
  };

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function run(action) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const saveNote = () => run(async () => {
    const r = await api('/karna/second-brain/notes', { method: 'PUT', body: { notes: note } });
    const stored = r?.notes ?? note;
    setNote(stored);
    setSavedNote(stored);
    setPreview(null);
    setStatus('Memory saved.');
  });

  const clearNote = () => {
    if (!window.confirm('Permanently clear your saved memory?')) return;
    run(async () => {
      await api('/karna/second-brain/notes', { method: 'DELETE' });
      setNote('');
      setSavedNote('');
      setPreview(null);
      setStatus('Memory cleared.');
    });
  };

  const showPreview = () => run(async () => {
    const r = await api('/karna/second-brain/preview', {
      method: 'POST',
      body: { categories: draft, local_date: localDate() },
    });
    setPreview(r?.sources ?? []);
  });

  const toggle = key => {
    setDraft(p => (p.includes(key) ? p.filter(x => x !== key) : [...p, key]));
    setPreview(null);
  };

  return (
    <div className="kr-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <section className="kr-library sb-panel" role="dialog" aria-modal="true" aria-label="Second Brain">
        <header>
          <div><small>KARNA · PRIVATE CONTEXT</small><h2>Second Brain</h2></div>
          <button ref={closeButton} type="button" onClick={close} aria-label="Close Second Brain">×</button>
        </header>
        <p>Connect selected parts of your OPAI workspace to your messages until you turn context off. No new workspace excerpts are retrieved unless you select them and send a message.</p>

        {!loaded && !error && <p role="status">Loading your workspace…</p>}
        {!loaded && error && <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button>}
        {loaded && !available && <p>Context is unavailable on your current membership or deployment. You can still manage your saved notes. <a href="/membership">View membership</a>.</p>}

        <h3>Personal memory</h3>
        <label htmlFor="sb-note">Goals, preferences and useful facts (first {CHAT_LIMIT.toLocaleString()} characters used in chat; do not enter secrets)</label>
        <textarea
          id="sb-note"
          rows={4}
          maxLength={MAX_NOTE}
          value={note}
          disabled={!loaded || busy}
          onChange={e => { setNote(e.target.value); setPreview(null); setStatus(''); }}
          placeholder="I am learning Java. I prefer short study sessions…"
        />
        <p className="kr-fine">
          {note.length}/{MAX_NOTE} characters
          {note.length > CHAT_LIMIT && ` (only the first ${CHAT_LIMIT} reach chat)`}
          {unsaved && ' · Unsaved changes'}
        </p>
        <div className="sb-actions">
          <button type="button" disabled={!loaded || busy || !unsaved} onClick={saveNote}>Save memory</button>
          <button type="button" disabled={!loaded || busy || (!note && !savedNote)} onClick={clearNote}>Clear memory</button>
        </div>

        <h3>Choose context</h3>
        <div className="sb-options">
          {OPTIONS.map(([key, title, description]) => (
            <label key={key}>
              <input type="checkbox" checked={draft.includes(key)} disabled={!available || busy} onChange={() => toggle(key)} />
              <span><strong>{title}</strong><small>{description}</small></span>
            </label>
          ))}
        </div>
        <p className="kr-fine">Selected excerpts may be sent to Groq and saved alongside replies. Preview reflects saved server records at preview time; records may change before sending and unsynced edits may not appear. Clear memory stops future note retrieval; prior chat history and responses can still contain previous context.</p>

        {error && <p role="alert" className="kr-error">{error}</p>}
        {status && <p role="status">{status}</p>}

        <div className="sb-actions">
          <button type="button" disabled={!available || busy || !draft.length} onClick={showPreview}>Preview context</button>
          <button type="button" disabled={!available || busy || !draft.length} onClick={() => apply(draft)}>Use selected context</button>
          <button type="button" disabled={busy} onClick={() => apply([])}>Turn off</button>
        </div>

        {preview && (
          <div className="kr-sources">
            <span>Saved context preview</span>
            {preview.length === 0 && <p>Nothing saved yet for the selected items.</p>}
            {preview.map(s => (
              <details key={s.source_id}><summary>{s.title}</summary><p>{s.excerpt}</p></details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
