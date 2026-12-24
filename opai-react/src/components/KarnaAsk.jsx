import { useState } from 'react';
import './KarnaAsk.css';

/* Chat box on the landing page. Sending a prompt asks the visitor to log in; KARNA then sends it (see KarnaPage). */
const IDEAS = ['What should I work on today?', 'Help me plan revision for my exams', 'Write a short mail to an IIT professor'];

export default function KarnaAsk() {
  const [text, setText] = useState('');
  const send = (value) => {
    const q = value.trim();
    if (!q) return;
    try { sessionStorage.setItem('karna-pending', q); } catch { /* storage blocked: they can type it again */ }
    window.location.assign('/login?next=karna');
  };

  return (
    <div className="ask" id="karna">
      <form className="ask-box" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <textarea rows={2} maxLength={8000} value={text} placeholder="Ask KARNA anything…" aria-label="Ask KARNA"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
        <button type="submit" disabled={!text.trim()} aria-label="Send">&uarr;</button>
      </form>
      <div className="ask-ideas">{IDEAS.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}</div>
      <p>Log in to get KARNA&rsquo;s reply.</p>
    </div>
  );
}
