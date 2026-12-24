/* Tiny, dependency-free Markdown parser for KARNA replies. Pure functions, no DOM, no HTML output:
   the component builds React elements from the result, so model text can never inject markup.
   It is also safe on HALF-FINISHED text, because replies are rendered while they stream. */

/* Same allow-list the old renderer used: only app-internal pages are ever clickable. */
export const LINKS = new Set(['/today', '/academics', '/programs', '/hackathons', '/resume', '/iit-mail', '/menu']);

const FENCE = /^\s*```\s*([\w+#.-]*)\s*$/;
const HEAD = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const HR = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const ITEM = /^(\s*)([-*+\u2022]|\d{1,3}[.)])\s+(.*)$/;
const SUMMARY = /^(tl;?\s?dr|summary|in short|key takeaways?|takeaways?)\b/i;

const isSep = (l) => l.includes('|') && l.includes('-') && /^[\s|:-]+$/.test(l);

function cells(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const out = [];
  let cur = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '|') { cur += '|'; i += 1; }
    else if (c === '|') { out.push(cur.trim()); cur = ''; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const align = (c) => (/^:-+:$/.test(c) ? 'center' : /^-+:$/.test(c) ? 'right' : null);

function readList(lines, start) {
  const base = ITEM.exec(lines[start])[1].replace(/\t/g, '    ').length;
  const items = [];
  let top = null;
  let last = null;
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j += 1;
      if (j < lines.length && ITEM.test(lines[j])) { i = j; continue; }
      break;
    }
    const m = ITEM.exec(line);
    if (m) {
      const ind = m[1].replace(/\t/g, '    ').length;
      const ordered = /\d/.test(m[2]);
      const it = { ordered, num: ordered ? parseInt(m[2], 10) : null, text: m[3], kids: [] };
      if (ind >= base + 2 && top) top.kids.push(it);
      else { items.push(it); top = it; }
      last = it;
      i += 1;
      continue;
    }
    if (/^\s{2,}\S/.test(line) && last) { last.text += `\n${line.trim()}`; i += 1; continue; }
    break;
  }
  return [items, i];
}

const startsBlock = (lines, i) => {
  const l = lines[i];
  return FENCE.test(l) || HEAD.test(l) || HR.test(l) || QUOTE.test(l) || ITEM.test(l) || (l.includes('|') && i + 1 < lines.length && isSep(lines[i + 1]));
};

export function parseMarkdown(src) {
  const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let callout = false;
  const push = (b) => { if (callout && b.t !== 'h') { b.callout = true; callout = false; } out.push(b); };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }

    let m = FENCE.exec(line);
    if (m) {
      const code = [];
      i += 1;
      while (i < lines.length && !FENCE.test(lines[i])) { code.push(lines[i]); i += 1; }
      i += 1; // closing fence (absent while still streaming: we just show what has arrived)
      push({ t: 'code', lang: m[1], text: code.join('\n') });
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && isSep(lines[i + 1])) {
      const head = cells(line);
      const al = cells(lines[i + 1]).map(align);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        const r = cells(lines[i]);
        rows.push(head.map((_, k) => r[k] || ''));
        i += 1;
      }
      push({ t: 'table', head, align: head.map((_, k) => al[k] || null), rows });
      continue;
    }
    if ((m = HEAD.exec(line))) {
      out.push({ t: 'h', level: Math.min(m[1].length, 4), text: m[2] });
      callout = SUMMARY.test(m[2].replace(/[*_`]/g, '').trim());
      i += 1;
      continue;
    }
    if (HR.test(line)) { out.push({ t: 'hr' }); callout = false; i += 1; continue; }
    if (QUOTE.test(line)) {
      const q = [];
      while (i < lines.length && QUOTE.test(lines[i])) { q.push(QUOTE.exec(lines[i])[1]); i += 1; }
      push({ t: 'quote', text: q.join('\n') });
      continue;
    }
    if (ITEM.test(line)) {
      const [items, next] = readList(lines, i);
      push({ t: 'list', ordered: items[0].ordered, start: items[0].num || 1, items });
      i = next;
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && (para.length === 0 || !startsBlock(lines, i))) { para.push(lines[i].trim()); i += 1; }
    push({ t: 'p', text: para.join('\n') });
  }
  return out;
}
