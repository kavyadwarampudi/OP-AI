import Reveal from './Reveal.jsx';
import KarnaAsk from './KarnaAsk.jsx';
import HeroTerminal from './HeroTerminal.jsx';
import { HERO_SIDEBAR, HERO_CARDS } from '../data/content.js';

function Cockpit() {
  return (
    <Reveal className="cockpit" aria-label="Preview of the OPAI workspace">
      <div className="ck-top">
        <span className="chip"><span className="beacon" />KARNA online</span>
        <span className="chip">Approval before action</span>
        <span className="chip">Sample view</span>
      </div>

      <div className="ck">
        <aside className="ck-side">
          <span className="lbl">Workspaces</span>
          <ul>
            {HERO_SIDEBAR.map((item, i) => (
              <li key={item} className={i === 0 ? 'on' : ''}>{item}</li>
            ))}
          </ul>
        </aside>

        <div className="ck-main">
          <div className="ck-h">
            <div>
              <h3>Good morning. Here&rsquo;s your day.</h3>
              <p>KARNA merged your classes, deadlines and reminders into one plan.</p>
            </div>
            <span className="tagpill" style={{ '--ac': '#92510E', '--as': '#FFF1DE' }}>
              <i />Plan ready
            </span>
          </div>

          <div className="mini3">
            {HERO_CARDS.map((c) => (
              <div key={c.tag} className="mini" style={{ '--ac': c.ac, '--as': c.as }}>
                <span className="tagpill">{c.tag}</span>
                <b>{c.title}</b>
                <p>{c.text}</p>
              </div>
            ))}
          </div>

          <HeroTerminal />
        </div>
      </div>

      <div className="ck-foot">
        <span>
          <span className="beacon" style={{ display: 'inline-block', marginRight: '.5rem' }} />
          You approve every action
        </span>
        <span>Illustrative data</span>
      </div>
    </Reveal>
  );
}

export default function Hero() {
  return (
    <div className="hero">
      <div className="wrap">
        <Reveal className="badge">
          <span className="beacon" />
          <span className="lbl">Introducing OPAI &middot; Your personal operating agent</span>
        </Reveal>

        <Reveal as="h1">
          Beyond chatbots. Your <em>personal</em> operating agent.
        </Reveal>

        <Reveal as="p" className="sub">
          OPAI brings your exams, projects, internships, resume and daily plan into one workspace.
          Ask KARNA in plain language, then approve anything important before it happens.
        </Reveal>

        <KarnaAsk />

        <Reveal className="ctas">
          <a className="btn p" href="/signup">Get started free <span aria-hidden="true">&rarr;</span></a>
          <a className="btn g" href="#demo"><span aria-hidden="true">&#9654;</span> See it in action</a>
        </Reveal>

        <Reveal as="p" className="proof">
          <b>Built by students, for students.</b> <span>Sign in with Google or email.</span>
        </Reveal>

        <Cockpit />
      </div>
    </div>
  );
}