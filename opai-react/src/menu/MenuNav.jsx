import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { logout } from '../lib/session.js';
import './menuNav.css';

/* ---------- menu data. Change hrefs here when the other pages are converted. ---------- */
const GROUPS = [
  {
    label: 'OPAI Space',
    items: [
      { id: 'today', label: 'Today', href: '/today' },
      { id: 'karna', label: 'KARNA', href: '/karna' },
    ],
  },
  {
    label: 'Work',
    items: [
      { id: 'internship', label: 'IIT Mail', href: '/iit-mail' },
      { id: 'hackathons', label: 'Hackathons', href: '/hackathons' },
      { id: 'programs', label: 'Programs', href: '/programs' },
      { id: 'projects', label: 'Projects', href: '/projects' },
      { id: 'resume', label: 'Resume Lab', href: '/resume' },
      { id: 'academics', label: 'Academics', href: '/academics' },
      { id: 'attendance', label: 'CGPA & Attendance', href: '/attendance' },
    ],
  },
  {
    label: 'More',
    items: [
      { id: 'passport', label: 'Student Passport', href: '/passport' },
      { id: 'feedback', label: 'Feedback', href: '/feedback' },
      { id: 'home', label: 'Home page', href: '/' },
      { id: 'logout', label: 'Log out', href: '/login?out=1', danger: true },
    ],
  },
];

/* Flat list + running index, used for the staggered entrance and arrow-key navigation. */
let n = 0;
const DATA = GROUPS.map((g, gi) => ({ ...g, gi, items: g.items.map((it) => ({ ...it, i: n++ })) }));
const ALL = DATA.flatMap((g) => g.items);

/**
 * Sidebar / mobile menu.
 *  - `initial`  id of the item that starts active
 *  - `onSelect` (item, event) => void. If given, the component does not navigate; you do.
 *  - `navigate` when true and no onSelect, links navigate normally. Default false = demo mode (just animates).
 */
export default function MenuNav({ initial = 'today', onSelect, navigate = false }) {
  const [active, setActive] = useState(initial);
  const [pill, setPill] = useState(null);
  const [ready, setReady] = useState(false);
  const rootRef = useRef(null);
  const refs = useRef({});

  /* The cream pill is one element that glides to whichever item is active (measured, so wrapping rows just work). */
  const measure = useCallback(() => {
    const el = refs.current[active];
    if (!el) return;
    setPill({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  }, [active]);

  useLayoutEffect(measure, [measure]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true)); // enable glide only after the first placement
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!rootRef.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(rootRef.current);
    document.fonts?.ready?.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const onClick = (e, item) => {
    if (item.id === 'logout') {
      e.preventDefault();
      logout();
      return;
    }
    if (item.id === 'home') return; // plain link
    if (onSelect) {
      e.preventDefault();
      onSelect(item, e);
    } else if (!navigate) {
      e.preventDefault();
    }
    setActive(item.id);
  };

  /* Cursor spotlight + a gentle 3D tilt toward the pointer (mouse only, so touch screens never wobble). */
  const onPointerMove = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.setProperty('--ry', `${(x / r.width - 0.5) * 8}deg`);
    el.style.setProperty('--rx', `${-(y / r.height - 0.5) * 8}deg`);
  };

  const onPointerLeave = (e) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  /* Tap / click: a ripple grows from the exact touch point, plus a tiny haptic tick on phones. */
  const onPointerDown = (e) => {
    const el = e.currentTarget;
    const host = el.querySelector('.mnav-ripples');
    if (!host) return;
    const r = el.getBoundingClientRect();
    const dot = document.createElement('i');
    dot.style.left = `${e.clientX - r.left}px`;
    dot.style.top = `${e.clientY - r.top}px`;
    host.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
    if (e.pointerType === 'touch') navigator.vibrate?.(8);
  };

  /* Arrow keys / Home / End move focus; up/down jump to the nearest item in the next row. */
  const onKeyDown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const nodes = ALL.map((it) => refs.current[it.id]).filter(Boolean);
    const cur = nodes.indexOf(document.activeElement);
    if (cur < 0) return;
    let next = cur;
    if (e.key === 'ArrowRight') next = Math.min(cur + 1, nodes.length - 1);
    else if (e.key === 'ArrowLeft') next = Math.max(cur - 1, 0);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = nodes.length - 1;
    else {
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      const c = nodes[cur];
      const cx = c.offsetLeft + c.offsetWidth / 2;
      let best = Infinity;
      nodes.forEach((el, i) => {
        const dy = (el.offsetTop - c.offsetTop) * dir;
        if (dy <= 0) return;
        const score = dy * 1000 + Math.abs(el.offsetLeft + el.offsetWidth / 2 - cx);
        if (score < best) { best = score; next = i; }
      });
    }
    e.preventDefault();
    nodes[next].focus();
  };

  return (
    <nav className="mnav" aria-label="Main menu" ref={rootRef} onKeyDown={onKeyDown}>
      <span
        className={`mnav-pill${ready ? ' ready' : ''}`}
        aria-hidden="true"
        style={pill ? { opacity: 1, width: pill.w, height: pill.h, transform: `translate(${pill.x}px, ${pill.y}px)` } : undefined}
      />
      {DATA.map((g) => (
        <section className="mnav-group" key={g.label} style={{ '--g': g.gi }}>
          <h3 className="mnav-label">{g.label}</h3>
          <div className="mnav-grid">
            {g.items.map((it) => (
              <a
                key={it.id}
                ref={(el) => { refs.current[it.id] = el; }}
                href={it.href}
                title={it.label}
                className={`mnav-item${active === it.id ? ' is-active' : ''}${it.danger ? ' danger' : ''}`}
                aria-current={active === it.id ? 'page' : undefined}
                style={{ '--i': it.i }}
                onClick={(e) => onClick(e, it)}
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                onPointerDown={onPointerDown}
              >
                <span className="mnav-text">{it.label}</span>
                <span className="mnav-ripples" aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>
      ))}
      <p className="mnav-hint" aria-hidden="true">
        <kbd>&larr;</kbd><kbd>&uarr;</kbd><kbd>&darr;</kbd><kbd>&rarr;</kbd> to move <span>&middot;</span> <kbd>Enter</kbd> to open
      </p>
    </nav>
  );
}
