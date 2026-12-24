import { useEffect, useRef, useState } from 'react';
import '../shared/page.css';
import './karna.css';
import Preferences from './Preferences.jsx';
import Markdown from './Markdown.jsx';
import SecondBrain, { localDate } from './SecondBrain.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import Wordmark from '../components/Wordmark.jsx';
import ShaderBg from '../menu/ShaderBg.jsx';
import { api } from '../lib/api.js';
import { stream } from '../lib/stream.js';
import { initTheme } from '../lib/theme.js';

initTheme();

const normalize = (m) => ({ id: m.id, r: m.role === 'assistant' ? 'ai' : 'me', t: m.content, rating: m.rating, sources: m.sources || [] });

const Ic = ({ d, children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d ? <path d={d} /> : children}</svg>
);

const SUGGEST = [
  'What should I work on today?',
  'Which programs can a first year join?',
  'Help me plan revision for my exams',
  'Write a short mail to an IIT professor',
];

export default function KarnaPage() {
  const [chats, setChats] = useState([]);
  const [cur, setCur] = useState(null); // id of open chat; null = new chat screen
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(null); // { id, full, shown }
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(null);
  const scroller = useRef(null);
  const ta = useRef(null);

  const [library, setLibrary] = useState([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [knowledge, setKnowledge] = useState(true);
  const [memory, setMemory] = useState(false);
  const [brainOpen, setBrainOpen] = useState(false);
  const [context, setContext] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [libraryError, setLibraryError] = useState('');
  const fileRef = useRef(null);
  const loadLibrary = async () => { try { setLibrary(await api('/karna/knowledge')); } catch(e) { setLibraryError(e.message); } };
  const addSource = async (body) => {
    setBusy(true); setLibraryError('');
    try { await api('/karna/knowledge', {method:'POST',body,timeout:120000}); await loadLibrary(); setNote(''); setTitle(''); }
    catch(e) { setLibraryError(e.message); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    if (!file || busy) return;
    if (file.size > 5*1024*1024) { setLibraryError('Maximum file size is 5 MB.'); return; }
    try { const raw = await new Promise((resolve,reject)=>{const r=new FileReader(); r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file);}); await addSource({title:file.name,file_base64:raw}); } catch(e) { setLibraryError('Could not read file.'); }
  };
  const deleteSource = async (id) => { setBusy(true); setLibraryError(''); try { await api('/karna/knowledge/'+id,{method:'DELETE'}); await loadLibrary(); } catch(e) { setLibraryError(e.message); } finally { setBusy(false); } };
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const active = useRef(null);
  const refresh = async () => {
    setLoading(true); setError('');
    try { setChats((await api('/karna/conversations')).map(c => ({ ...c, msgs: [] }))); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); loadLibrary(); return () => active.current?.abort(); }, []);

  const chat = chats.find((c) => c.id === cur);
  const msgs = chat ? chat.msgs : [];

  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length, typing?.shown, cur]);

  /* grow the textarea with its content */
  useEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  const [preferences, setPreferences] = useState(false);
  const [webQuery, setWebQuery] = useState(null);
  const [voting, setVoting] = useState(false);
  async function vote(m, choice) {
    const rating = m.rating === choice ? null : choice;
    setVoting(true);
    try {
      await api(`/karna/conversations/${cur}/feedback/${m.id}`, { method: 'PUT', body: { rating } });
      setChats(prev => prev.map(chat => chat.id === cur ? {
        ...chat, msgs: chat.msgs.map(row => row.id === m.id ? { ...row, rating } : row),
      } : chat));
    } catch (e) { setError(e.message); }
    finally { setVoting(false); }
  }

  const send = async (q) => {
    const v = (q ?? text).trim();
    if (!v || active.current || loading) return;
    if (v.length > 8000) { setError('Message is too long (8,000 characters maximum).'); return; }
    const controller = new AbortController(); active.current = controller;
    const id = cur;
    if (q == null) { setText(''); setWebQuery(null); }
    setError('');
    setTyping({ id, question: v, full: '', shown: 0 });
    try {
      const path = id ? `/karna/conversations/${id}/stream` : '/karna/conversations/stream';
      const result = await stream(path, {
        content: v, web_query: q == null ? webQuery?.trim() : undefined, knowledge, memory, workspace_context: context, local_date: localDate(),
        last_message_id: msgs.at(-1)?.id ?? null,
      }, chunk => {
        setTyping(p => p ? { ...p, full: p.full + chunk, shown: p.shown + chunk.length } : p);
      }, controller.signal);
      const pair = result.messages.map(normalize);
      if (!id) {
        const created = { id: result.conversation_id, title: Array.from(v).slice(0, 60).join(''), msgs: pair };
        setChats(p => [created, ...p]);
        setCur(created.id);
      } else {
        setChats(p => p.map(c => c.id === id ? { ...c, msgs: [...c.msgs, ...pair] } : c));
      }
    } catch (e) {
      setText(draft => draft || v);
      setError(controller.signal.aborted ? 'Reply stopped. Refresh to check whether it finished saving.' : e.message);
    } finally { active.current = null; setTyping(null); }
  };
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !active.current) { e.preventDefault(); send(); } };
  const newChat = () => { if (active.current || loading) return; setCur(null); setWebQuery(null); setText(''); setError(''); setOpen(false); ta.current?.focus(); };
  const pick = async (id) => {
    if (active.current || loading) return;
    setLoading(true); setError(''); setCur(id); setWebQuery(null); setOpen(false);
    try { const rows = await api(`/karna/conversations/${id}/messages`); setChats(p => p.map(c => c.id === id ? { ...c, msgs: rows.map(normalize) } : c)); }
    catch (e) { setError(e.message); setCur(null); }
    finally { setLoading(false); }
  };
  const del = async (id) => {
    if (active.current || loading) return;
    setLoading(true);
    try { await api(`/karna/conversations/${id}`, { method: 'DELETE' }); setChats(p => p.filter(c => c.id !== id)); if (cur === id) setCur(null); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  const copy = async (m) => { try { await navigator.clipboard.writeText(m.t); setCopied(m.id); setTimeout(() => setCopied(null), 1400); } catch {} };
  const regen = (i) => { const q = msgs.slice(0, i).reverse().find(x => x.r === 'me'); if (q) send(q.t); };

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  /* A prompt typed on the landing page before logging in: send it once the chat list has loaded. */
  useEffect(() => {
    if (loading) return;
    let q = null;
    try { q = sessionStorage.getItem('karna-pending'); sessionStorage.removeItem('karna-pending'); } catch { /* storage blocked */ }
    if (q) send(q);
  }, [loading]);

  const showTyping = typing && typing.id === cur;

  return (
    <div className="pg-page" style={{ overflow: 'hidden' }}>
      <div className="pg-bg kr-bg" aria-hidden="true"><ShaderBg boost /></div>
      <div className="kr">
        <div className={`kr-scrim${open ? ' open' : ''}`} onClick={() => setOpen(false)} />
        <aside className={`kr-side${open ? ' open' : ''}`} aria-label="Chats">
          <div className="kr-brand"><span>KARNA</span><ThemeToggle /></div>
          <button type="button" className="kr-new" onClick={newChat}><Ic d="M12 5v14M5 12h14" />New chat</button>
          <button className="kr-new kr-library-btn" type="button" onClick={()=>{setLibraryOpen(true);setOpen(false);loadLibrary();}}>Knowledge library <span>{library.length}</span></button>
          <input className="kr-search" placeholder="Search chats" aria-label="Search chats" value={query} onChange={e=>setQuery(e.target.value)}/>
          <div className="kr-hist">
            {chats.length > 0 && <h3>Recent</h3>}
            {chats.filter(c=>c.title.toLowerCase().includes(query.toLowerCase())).map((c) => (
              <div key={c.id} className={`kr-chat${c.id === cur ? ' on' : ''}`}>
                <button type="button" className="t" onClick={() => pick(c.id)}>{c.title}</button>
                <button type="button" className="pg-x" aria-label={`Delete chat ${c.title}`} onClick={() => del(c.id)}>&times;</button>
              </div>
            ))}
          </div>
          <div className="kr-foot"><a className="kr-back" href="/menu">&larr; OPAI Space</a></div>
        </aside>

        <section className="kr-main">
          <div className="kr-bar">
            <button type="button" className="kr-menu" aria-label="Chat history" aria-expanded={open} onClick={() => setOpen(true)}><Ic d="M4 7h16M4 12h16M4 17h16" /><span>History</span></button>
            <button type="button" className="kr-menu" aria-label="New chat" onClick={newChat}><Ic d="M12 5v14M5 12h14" /></button>
            <h1>{chat ? chat.title : 'New chat'}</h1><span className="kr-status"><i />{loading ? 'Loading' : typing ? 'Generating' : 'Groq · KARNA'}</span><a className="kr-space" href="/menu">OPAI Space</a>
          </div>

          <div className="kr-scroll" ref={scroller}>
            <div className="kr-col">
              {!chat && !showTyping ? (
                <div className="kr-empty">
                  <span className="kr-hero-brand" role="img" aria-label="OPAI"><img src="/assets/opai-emblem.png" alt="" width="34" height="31" decoding="async" /><Wordmark height={14} /></span>
                  <h2>What can I help with?</h2>
                  <p>Your AI study and career companion. Ask a question, explore an idea, or plan your next move.</p>
                  <div className="kr-sug">{SUGGEST.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}</div>
                </div>
              ) : (
                <>
                  {msgs.map((m, i) => (
                    <div key={m.id} className={`kr-msg ${m.r}`}>
                      {m.r === 'ai' && <span className="kr-av"><img src="/assets/opai-emblem.png" alt="OPAI" width="34" height="31" decoding="async" /></span>}
                      <div className="b-wrap" style={{ flex: m.r === 'ai' ? 1 : undefined, minWidth: 0 }}>
                        <div className="b">{m.r === 'ai' ? <Markdown t={m.t} /> : m.t}</div>
                        {m.r === 'ai' && m.sources?.length > 0 && <div className="kr-sources"><span>Retrieved sources</span>{m.sources.map(s=><details key={s.label}><summary>[{s.label}] {s.title}{s.page ? ` · p. ${s.page}` : s.kind === 'memory' ? ' · past chat' : ''}</summary><p>{s.excerpt}</p>
                          {s.kind === 'web' && s.url?.startsWith('https://') &&
                            <a target="_blank" rel="noopener noreferrer" href={s.url}>Open source ↗</a>}</details>)}</div>}
                        {m.r === 'ai' && (
                          <div className="kr-acts">
                            <button type="button" onClick={() => copy(m)}>{copied === m.id ? 'Copied' : 'Copy'}</button>
                            {['up', 'down'].map(choice => <button key={choice} type="button" disabled={voting}
                              aria-pressed={m.rating === choice} onClick={() => vote(m, choice)}>
                              {choice === 'up' ? 'Helpful' : 'Not helpful'}
                            </button>)}
                            {i === msgs.length - 1 && !typing && <button type="button" onClick={() => regen(i)}>Ask again</button>}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {showTyping && <div className="kr-msg me"><div className="b-wrap"><div className="b">{typing.question}</div></div></div>}
                  {showTyping && (
                    <div className="kr-msg ai">
                      <span className="kr-av kr-av-generating"><img src="/assets/opai-emblem.png" alt="OPAI" width="34" height="31" decoding="async" /></span>
                      <div className="b kr-cur">{typing.full ? <Markdown t={typing.full} /> : <span className="kr-thinking"><i/><i/><i/> Thinking</span>}</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="kr-comp">
            {error && <div className="kr-error" role="alert">{error} <button type="button" onClick={() => setError('')}>Dismiss</button></div>}
            {preferences && <Preferences close={() => setPreferences(false)} />}
            {webQuery !== null && <label className="kr-web">
              Only these keywords go to Brave Search on your next manual send. Results are saved in chat.
              <input className="kr-search" value={webQuery} maxLength={250} placeholder="Public search keywords"
                onChange={e => setWebQuery(e.target.value)} />
            </label>}
            <div className="kr-box">
              <textarea ref={ta} rows={1} value={text} placeholder="Message KARNA" aria-label="Message KARNA"
                onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
              {typing ? <button type="button" className="kr-send" aria-label="Stop reply" onClick={() => active.current?.abort()}><Ic d="M7 7h10v10H7z" /></button> : <button type="button" className="kr-send" aria-label="Send" onClick={() => send()} disabled={!text.trim() || loading}><Ic d="M12 19V5M5 12l7-7 7 7" /></button>}
            </div>
            <div className="kr-tools">
              <button type="button" onClick={() => setPreferences(true)}>Personalize</button>
              <button type="button" aria-pressed={webQuery !== null} onClick={() => setWebQuery(webQuery === null ? '' : null)}>
                {webQuery === null ? 'Search web' : '× Web search'}
              </button>
              <button type="button" onClick={()=>{setLibraryOpen(true);loadLibrary();}}>＋ Add knowledge</button><label><input type="checkbox" checked={knowledge} onChange={e=>setKnowledge(e.target.checked)}/> Documents</label><label><input type="checkbox" checked={memory} onChange={e=>setMemory(e.target.checked)}/> Past chats</label><button type="button" className={context.length?"sb-active":""} onClick={()=>setBrainOpen(true)}>Second Brain{context.length?` · ${context.length} selected`:""}</button>{context.length>0&&<button type="button" onClick={()=>setContext([])} aria-label="Turn off Second Brain">× Context</button>}</div>
            <p className="kr-fine">Private account history · Relevant excerpts are sent to Groq. Verify important information.</p>
          </div>
        </section>
      </div>
      {brainOpen && <SecondBrain selected={context} onApply={setContext} onClose={()=>setBrainOpen(false)}/>}
      {libraryOpen && <div className="kr-modal-bg" onClick={()=>setLibraryOpen(false)}><section className="kr-library" role="dialog" aria-modal="true" aria-label="Knowledge library" onClick={e=>e.stopPropagation()}><header><div><small>YOUR PRIVATE WORKSPACE</small><h2>Knowledge library</h2></div><button type="button" onClick={()=>setLibraryOpen(false)} aria-label="Close knowledge library">×</button></header><p>Upload notes, syllabi, or documents. KARNA retrieves relevant passages when you ask a question.</p><input ref={fileRef} type="file" hidden accept=".pdf,.docx,.txt,.md,.csv,.json,.py,.java,.js,.ts,.html,.css,.sql" onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}}/><button type="button" className="kr-upload" disabled={busy} onClick={()=>fileRef.current?.click()}>{busy?'Indexing…':'＋ Upload a file'}<small>PDF, DOCX, text, code · up to 5 MB</small></button><input className="kr-search" value={title} placeholder="Note title" onChange={e=>setTitle(e.target.value)}/><textarea value={note} placeholder="Or paste a note here…" onChange={e=>setNote(e.target.value)} maxLength={150000}/><button className="kr-upload" disabled={busy||!note.trim()||!title.trim()} onClick={()=>addSource({title,text:note})}>Index note</button>{libraryError&&<p role="alert" className="kr-error">{libraryError}</p>}<h3>Indexed sources · {library.length}/30</h3>{library.length===0&&<p>No sources yet.</p>}{library.map(s=><div className="kr-source-row" key={s.id}><div><strong>{s.title}</strong><small>{s.chunks} passages · {s.semantic?'Hybrid':'Keyword'}</small></div><button disabled={busy} onClick={()=>deleteSource(s.id)}>Remove</button></div>)}<p className="kr-fine">Removing a source stops future retrieval. Previously saved answers and excerpts remain in chat history until those chats are deleted.</p></section></div>}
    </div>
  );
}