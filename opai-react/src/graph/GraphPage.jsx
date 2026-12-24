import ShaderBg from '../menu/ShaderBg.jsx';
import { useEffect, useMemo, useState } from 'react';
import '../shared/page.css';
import './graph.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';
import { workspaceApi as api } from '../lib/workspaceApi.js';

initTheme();
const colors={skill:'#67b7a9',subject:'#a393dd',unit:'#a393dd',exam:'#d19baf',project:'#e4a461',paper:'#7aa6d6',topic:'#7aa6d6',document:'#a9b3ba',knowledge:'#d9b76c',professor:'#db8cab',area:'#db8cab',opportunity:'#91b87c',goal:'#e5b66f'};
export default function GraphPage(){
 const [graph,setGraph]=useState(null),[error,setError]=useState(''),[access,setAccess]=useState(null),[busy,setBusy]=useState(true),[query,setQuery]=useState(''),[kind,setKind]=useState('all'),[focus,setFocus]=useState(''),[version,setVersion]=useState(0);
 useEffect(()=>{let live=true;const owner=localStorage.getItem('opai_uid');const valid=()=>live&&owner===localStorage.getItem('opai_uid');
 (async()=>{try{const status=await api('/knowledge-graph/status');if(!valid())return;setAccess(status);if(status.available){const g=await api('/knowledge-graph');if(valid()){setGraph(g);setFocus(old=>g.nodes.some(n=>n.id===old)?old:g.edges[0]?.source||g.nodes[0]?.id||'');}}}catch(e){if(valid())setError(e.message);}finally{if(valid())setBusy(false);}})();return()=>{live=false;};},[version]);
 const nodes=graph?.nodes||[],edges=graph?.edges||[];const byId=useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes]);
 const chosen=byId.get(focus);const connected=edges.filter(e=>e.source===focus||e.target===focus);
 const neighbors=[...new Set(connected.map(e=>e.source===focus?e.target:e.source))].map(id=>byId.get(id)).filter(Boolean);
 const visible=nodes.filter(n=>(kind==='all'||n.kind===kind)&&n.label.toLowerCase().includes(query.toLowerCase()));
 function refresh(){setBusy(true);setError('');setGraph(null);setAccess(null);setVersion(v=>v+1);}
 function exportGraph(){if(!graph)return;const url=URL.createObjectURL(new Blob([JSON.stringify(graph,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='opai-private-knowledge-graph.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <div className="pg-page kg-page"><div className="pg-bg" aria-hidden="true"><ShaderBg /></div><main className="pg-wrap">
 <header className="pg-top"><a className="pg-back" href="/menu">← Menu</a><div className="pg-title">Knowledge Graph<span>KARNA · Private intelligence</span></div><ThemeToggle/></header>
 <div className="pg-hero"><h1>See how your world connects.</h1><p className="pg-lede">Explore relationships across your saved OPAI workspace. Every connection has a visible source.</p></div>
 <p className="kg-private">Private by default · No external AI requests to build your graph</p>
 {busy&&<p role="status">Loading your private records…</p>}{error&&<p role="alert" className="kg-error">{error}</p>}
 {access?.available===false&&<section className="pg-card"><h2>Graph access unavailable</h2><p>{access.reason==='disabled'?'Knowledge Graph is temporarily disabled by OPAI.':'Knowledge Graph requires an active Pro+ membership.'}</p><a href="/membership">View membership</a></section>}
 <div className="kg-actions"><button className="pg-btn ghost" disabled={busy} onClick={refresh}>Refresh saved records</button><button className="pg-btn ghost" disabled={!graph} onClick={exportGraph}>Export private graph</button><a className="pg-back" href="/karna">Open KARNA ↗</a></div>
 {graph&&<><p role="status" className="pg-sub">Connected to your private OPAI workspace.</p><div className="kg-stats">{[[nodes.length,'Records'],[edges.length,'Connections'],[new Set(nodes.map(n=>n.kind)).size,'Record types']].map(([n,l])=><section className="pg-card" key={l}><strong>{n}</strong><span>{l}</span></section>)}</div>
 <p className="pg-sub">{graph.notice} Only synced records and bounded recent lists are shown. Add records in the original workspace, then refresh.</p>
 <div className="kg-layout"><section className="pg-card kg-browser"><h2>Explore records</h2><label htmlFor="kg-search">Search</label><input id="kg-search" className="pg-input" placeholder="Search skills, papers, projects…" value={query} onChange={e=>setQuery(e.target.value)}/><label htmlFor="kg-kind">Record type</label><select id="kg-kind" className="pg-input" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All types</option>{Object.entries(graph.groups).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select><p className="pg-sub">{visible.length} records</p><div className="kg-list">{visible.map(n=><button type="button" aria-pressed={focus===n.id} className={focus===n.id?'chosen':''} key={n.id} onClick={()=>setFocus(n.id)}><i style={{background:colors[n.kind]}}/><span>{n.label}<small>{graph.groups[n.kind]}</small></span></button>)}{!visible.length&&<p>No matching records.</p>}</div></section>
 <section className="pg-card kg-network"><h2>Relationship explorer</h2>{chosen?<><p className="pg-sub">Selected: {chosen.label} · {chosen.source}</p><svg viewBox="0 0 600 400" role="img" aria-label={`Relationship map of ${chosen.label} with ${neighbors.length} connected records`}>
 {neighbors.map((n,i)=>{const a=i*2*Math.PI/Math.max(neighbors.length,1)-Math.PI/2;return <line key={n.id} x1="300" y1="200" x2={300+220*Math.cos(a)} y2={200+145*Math.sin(a)} stroke="var(--line2)" strokeWidth="2"/>;})}
 <circle cx="300" cy="200" r="36" fill={colors[chosen.kind]||'#999'}/><text x="300" y="205" fill="#191919" textAnchor="middle" fontSize="12" fontWeight="700">{chosen.kind.slice(0,10)}</text>
 {neighbors.map((n,i)=>{const a=i*2*Math.PI/Math.max(neighbors.length,1)-Math.PI/2,x=300+220*Math.cos(a),y=200+145*Math.sin(a);return <g key={n.id}><circle cx={x} cy={y} r="19" fill={colors[n.kind]||'#999'}/><text x={x} y={y+4} textAnchor="middle" fontSize="10" fill="#151515">{i+1}</text><title>{n.label}</title></g>;})}</svg>
 <h3>{connected.length} recorded relationships</h3>{connected.length? <div className="kg-links">{connected.map((e,i)=>{const other=byId.get(e.source===focus?e.target:e.source);return <button key={i} className="kg-edge" onClick={()=>setFocus(other.id)}><strong>{byId.get(e.source)?.label} → {byId.get(e.target)?.label}</strong><span>{e.relation}</span><small>{e.evidence}</small></button>;})}</div>:<p className="pg-sub">No recorded relationships for this item yet. It remains a valid private record; OPAI does not invent a link.</p>}</>:<p>No saved records yet. Start in <a href="/resume">Resume Lab</a>, <a href="/projects">Projects</a> or <a href="/research">Research Studio</a>.</p>}</section></div>
 <section className="pg-card kg-consent"><h2>Use the graph in KARNA</h2><p>Open KARNA → Second Brain → Personal Knowledge Graph → Preview context. Only explicitly selected graph excerpts are added to messages; they may be sent to the AI provider and saved with replies. Exported files are private—share carefully.</p><a className="pg-back" href="/karna">Open KARNA</a></section></>}
 </main></div>;
}
