// Small DOM helpers. Text always goes in as text, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg'),
    use = document.createElementNS(SVG, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#sc-i-${name}`);
  svg.append(use);
  return svg;
}

export const button = (label, onclick, { kind = '', iconAfter, iconBefore, ...props } = {}) =>
  h(
    'button',
    { type: 'button', class: `btn ${kind}`.trim(), onclick, ...props },
    iconBefore && icon(iconBefore),
    label,
    iconAfter && icon(iconAfter),
  );

// "?" help, markup as help-tips.js expects it.
let tips = 0;
export function tip(about, text) {
  const id = `tip-${++tips}`;
  return h(
    'span',
    { class: 'tipw' },
    h(
      'button',
      { type: 'button', class: 'qm', 'aria-expanded': 'false', 'aria-controls': id },
      h('span', { 'aria-hidden': 'true' }, '?'),
      h('span', { class: 'vh' }, `What is ${about}?`),
    ),
    h('span', { class: 'bubble', id, role: 'note', hidden: true }, text),
  );
}

export const part = (n, title, note, help) =>
  h('h4', { class: 'part-h' }, h('span', { class: 'pn' }, String(n)), title, note && h('em', {}, note), help);
