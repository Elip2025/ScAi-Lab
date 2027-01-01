import { h, icon, button, tip } from '../dom.js';
import { AGENTS, KIND, recordName } from '../labels.js';
import { STATUS, STATUS_TEXT } from '../../lib/evidence.mjs';

const REASONS = ['It is wrong', 'It is not useful', 'We already know it', 'Another reason'];
const DONE = { accepted: 'Accepted', edited: 'Edited by you', rejected: 'Rejected' };
const FIELDS = [
  ['title', 'Title'],
  ['observation', 'The records say'],
  ['interpretation', 'This may mean'],
  ['suggestion', 'You could'],
];
const statusIcon = {
  [STATUS.FOUND]: 'check',
  [STATUS.METRIC]: 'hash',
  [STATUS.NOT_FOUND]: 'alert',
  [STATUS.NONE]: 'alert',
};
const failed = f => f.status === STATUS.NOT_FOUND || f.status === STATUS.NONE;
const statusLine = check =>
  h(
    'p',
    { class: `ck ${check === STATUS.FOUND || check === STATUS.METRIC ? 'ck-ok' : 'ck-no'}` },
    icon(statusIcon[check]),
    STATUS_TEXT[check],
  );

// Marks the quoted words in the original text. Same tolerance as the check: case, spaces and curly quotes.
function withMark(text, quote) {
  const words = quote
    .trim()
    .split(/\s+/)
    .map(w =>
      w
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/['‘’]/g, "['‘’]")
        .replace(/["“”]/g, '["“”]'),
    );
  const m = text.match(new RegExp(words.join('\\s+'), 'i'));
  return m ? [text.slice(0, m.index), h('mark', {}, m[0]), text.slice(m.index + m[0].length)] : [text];
}

export function reviewView(ctx) {
  const { findings, records, sprint, allMetrics, coordinator } = ctx.current,
    review = ctx.review;
  const ids = findings.map(f => f.id),
    questions = coordinator?.questions ?? [];
  let mode = 'read'; // read | edit | reject | confirm
  const root = h('div', { class: 'rv', onkeydown: keys });
  const at = () => ctx.at ?? ids[0];

  function show(id, { focus = true } = {}) {
    ctx.at = id;
    mode = 'read';
    draw(focus);
  }
  function advance(from, message) {
    const next = review.nextOpen(ids, from);
    show(next ?? (questions.length ? 'questions' : 'end'));
    ctx.say(`${message} ${review.checked(ids)} of ${ids.length} checked.`, undo);
  }
  function undo() {
    const id = review.undo();
    if (id) {
      show(id.startsWith('q-') ? 'questions' : id);
      ctx.say('Undone.');
    }
  }
  const current = () => findings.find(f => f.id === at());
  const accept = sure => {
    const f = current();
    if (!sure && (failed(f) || f.untracedNumbers.length)) {
      mode = 'confirm';
      draw(false);
      root.querySelector('[data-first]').focus();
      return;
    }
    review.accept(f.id);
    advance(f.id, 'Accepted.');
  };
  const open = m => {
    mode = m;
    ctx.hush();
    draw(false);
    root.querySelector('[data-first]')?.focus();
  };
  const close = () => {
    mode = 'read';
    draw(true);
  };
  const step = d => {
    const n = ids.indexOf(at()) + d;
    if (n >= 0 && n < ids.length) show(ids[n]);
  };

  function keys(e) {
    if (e.key === 'Escape' && mode !== 'read' && !e.defaultPrevented) {
      close();
      return;
    }
    if (
      !ctx.shortcuts ||
      mode !== 'read' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest('input, textarea') ||
      !current()
    )
      return;
    const act = {
      a: () => accept(false),
      e: () => open('edit'),
      r: () => open('reject'),
      s: skip,
      ArrowRight: () => step(1),
      ArrowLeft: () => step(-1),
    }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (act) {
      e.preventDefault();
      act();
    }
  }
  function skip() {
    const next = review.nextOpen(ids, at());
    if (next) show(next);
    else show(questions.length ? 'questions' : 'end');
  }

  const dots = () =>
    h(
      'ol',
      { class: 'sc-dots', 'aria-label': 'Findings' },
      findings.map((f, n) => {
        const d = review.get(f.id).decision;
        return h(
          'li',
          {},
          h(
            'button',
            {
              type: 'button',
              class: `sc-dot ${d ?? ''}`,
              'aria-current': f.id === at() ? 'step' : null,
              'aria-label': `Finding ${n + 1}: ${f.title}. ${d ? DONE[d] : 'Not checked'}`,
              onclick: () => show(f.id),
            },
            d === 'rejected' ? icon('x') : d ? icon('check') : String(n + 1),
          ),
        );
      }),
      questions.length > 0 &&
        h(
          'li',
          {},
          h(
            'button',
            {
              type: 'button',
              class: 'sc-dot dot-q',
              'aria-current': at() === 'questions' ? 'step' : null,
              'aria-label': 'Open questions',
              onclick: () => show('questions'),
            },
            'Q',
          ),
        ),
    );

  function sourceCard(s) {
    if (s.check === STATUS.NONE)
      return h(
        'li',
        { class: 'sc-src' },
        h('p', { class: 'src-h' }, s.id),
        h('p', {}, 'This source does not exist in the records.'),
        statusLine(s.check),
      );
    if (s.check === STATUS.METRIC) {
      const m = allMetrics.find(x => x.id === s.id);
      return h(
        'li',
        { class: 'sc-src' },
        h('p', { class: 'src-h' }, 'Calculated number'),
        h('p', { class: 'src-n' }, h('b', {}, String(m.value)), m.label.startsWith('%') ? m.label : ` ${m.label}`),
        statusLine(s.check),
      );
    }
    const r = records.find(x => x.id === s.id),
      issue = sprint.issues.find(i => i.key === r.key),
      found = s.check === STATUS.FOUND;
    return h(
      'li',
      { class: 'sc-src' },
      h('p', { class: 'src-h' }, recordName(r.id)),
      r.id.includes('#') && h('p', { class: 'src-on' }, `On “${issue.title}”, ${issue.status}`),
      h('blockquote', {}, found ? withMark(r.text, s.quote) : r.text),
      !found && h('p', { class: 'src-q' }, h('b', {}, 'The AI quoted: '), s.quote ? `“${s.quote}”` : 'nothing'),
      statusLine(s.check),
    );
  }

  function editForm(f) {
    const old = { ...f, ...review.get(f.id).edit };
    const inputs = Object.fromEntries(
      FIELDS.map(([k, label], n) => [
        k,
        h('textarea', { id: `ed-${k}`, rows: k === 'title' ? 1 : 3, 'data-first': n === 0 }, old[k] ?? ''),
      ]),
    );
    const err = h(
      'p',
      { class: 'sc-warn', role: 'alert', hidden: true },
      'Title, “The records say” and “This may mean” need some text.',
    );
    return h(
      'form',
      {
        class: 'ed',
        onsubmit: e => {
          e.preventDefault();
          const v = Object.fromEntries(FIELDS.map(([k]) => [k, inputs[k].value.trim()]));
          const empty = ['title', 'observation', 'interpretation'].filter(k => !v[k]);
          FIELDS.forEach(([k]) => inputs[k].setAttribute('aria-invalid', String(empty.includes(k))));
          if (empty.length) {
            err.hidden = false;
            inputs[empty[0]].focus();
            return;
          }
          review.edit(f.id, { ...v, suggestion: v.suggestion || null });
          advance(f.id, 'Saved as edited by you.');
        },
      },
      FIELDS.map(([k, label]) =>
        h(
          'div',
          {},
          h('label', { for: `ed-${k}` }, label, k === 'suggestion' && h('small', {}, ' (optional)')),
          inputs[k],
        ),
      ),
      err,
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save'),
        button('Cancel', close),
      ),
    );
  }

  function panel(f) {
    if (mode === 'reject')
      return h(
        'div',
        { class: 'ask', role: 'group', 'aria-label': 'Why do you reject it?' },
        h('p', {}, h('b', {}, 'Why do you reject it?')),
        h(
          'div',
          { class: 'row' },
          REASONS.map((r, n) =>
            button(
              r,
              () => {
                review.reject(f.id, r);
                advance(f.id, 'Rejected.');
              },
              { 'data-first': n === 0 },
            ),
          ),
          button('Cancel', close, { kind: 'plain' }),
        ),
      );
    if (mode === 'confirm')
      return h(
        'div',
        { class: 'ask', role: 'group', 'aria-label': 'Accept anyway?' },
        h(
          'p',
          {},
          h(
            'b',
            {},
            failed(f)
              ? 'The quote was not found in the source. Accept anyway?'
              : `A number in this finding is not in its source: ${f.untracedNumbers.join(', ')}. Accept anyway?`,
          ),
        ),
        h(
          'div',
          { class: 'row' },
          button('Go back', close, { kind: 'btn-primary', 'data-first': true }),
          button('Accept anyway', () => accept(true)),
        ),
      );
    return h(
      'div',
      { class: 'acts' },
      button('Accept', () => accept(false), { kind: 'btn-primary', iconBefore: 'check' }),
      button('Edit', () => open('edit'), { iconBefore: 'pen' }),
      button('Reject', () => open('reject'), { iconBefore: 'x' }),
      button('Skip', skip, { kind: 'plain' }),
    );
  }

  function findingScreen(f) {
    const { decision, edit, reason } = review.get(f.id),
      shown = { ...f, ...edit };
    return h(
      'div',
      { class: 'rv-grid' },
      h(
        'article',
        { class: 'fd', 'aria-labelledby': 'fd-t' },
        h(
          'p',
          { class: 'fd-k' },
          h('b', {}, KIND[f.kind]),
          AGENTS[f.step].name,
          decision &&
            h(
              'span',
              { class: `sc-chip d-${decision}` },
              reason ? `${DONE[decision]}: ${reason.toLowerCase()}` : DONE[decision],
            ),
        ),
        h('h3', { id: 'fd-t', 'data-focus': true, tabindex: -1 }, shown.title),
        mode === 'edit'
          ? editForm(f)
          : [
              h(
                'dl',
                {},
                h('div', { class: 'f-obs' }, h('dt', {}, 'The records say'), h('dd', {}, shown.observation)),
                h(
                  'div',
                  { class: 'f-int' },
                  h(
                    'dt',
                    {},
                    'This may mean',
                    tip(
                      'the difference',
                      'The first part should repeat the records. This part is the AI’s interpretation, and it can be wrong even when the quote is right.',
                    ),
                  ),
                  h('dd', {}, shown.interpretation),
                ),
                shown.suggestion && h('div', {}, h('dt', {}, 'You could'), h('dd', {}, shown.suggestion)),
              ),
              h(
                'div',
                { class: 'fd-s' },
                statusLine(f.status),
                f.untracedNumbers.length > 0 &&
                  h('p', { class: 'ck ck-no' }, icon('alert'), `Check this number: ${f.untracedNumbers.join(', ')}`),
                edit && h('p', { class: 'small-note' }, 'The checks are about the AI’s draft, not your edit.'),
              ),
            ],
      ),
      h(
        'aside',
        { class: 'srcs', 'aria-label': 'Sources of this finding' },
        h('h4', {}, f.sources.length === 1 ? 'The source' : `The ${f.sources.length} sources`),
        f.sources.length ? h('ul', {}, f.sources.map(sourceCard)) : h('p', {}, 'The AI gave no source.'),
      ),
      mode !== 'edit' && h('div', { class: 'rv-actions' }, panel(f)),
    );
  }

  function questionScreen() {
    return h(
      'div',
      { class: 'qs' },
      h('h3', { 'data-focus': true, tabindex: -1 }, 'Which open questions do you want to keep?'),
      h('p', { class: 'sl-p' }, 'The AI drafted these too, so they only go into the brief if you choose them.'),
      h(
        'ul',
        {},
        questions.map((q, n) => {
          const id = `q-${n + 1}`;
          return h(
            'li',
            {},
            h(
              'label',
              {},
              h('input', {
                type: 'checkbox',
                checked: Boolean(review.get(id).decision),
                onchange: e => (e.target.checked ? review.accept(id) : review.clear(id)),
              }),
              h('span', {}, q),
            ),
          );
        }),
      ),
      endRow(),
    );
  }
  const endRow = () => {
    const left = ids.length - review.checked(ids);
    return h(
      'div',
      { class: 'next-row' },
      left > 0 &&
        h(
          'p',
          { class: 'small-note' },
          `${left} of ${ids.length} findings are not checked. They will not be in the brief.`,
        ),
      button('See your brief', () => ctx.go('brief'), { kind: 'btn-primary', iconAfter: 'arrow' }),
    );
  };
  const endScreen = () =>
    h('div', { class: 'qs' }, h('h3', { 'data-focus': true, tabindex: -1 }, 'That was the last finding'), endRow());

  function draw(focus) {
    const f = current();
    root.replaceChildren(
      ...[
        h(
          'div',
          { class: 'rv-top' },
          h('p', { class: 'rv-n' }, h('b', {}, `${review.checked(ids)} of ${ids.length} checked`)),
          dots(),
          review.canUndo() && h('button', { type: 'button', class: 'pill-btn', onclick: undo }, icon('undo'), 'Undo'),
        ),
        h(
          'div',
          { class: 'rv-body', 'data-at': at() },
          f ? findingScreen(f) : at() === 'questions' ? questionScreen() : endScreen(),
        ),
        f &&
          h(
            'details',
            { class: 'mini kb' },
            h('summary', {}, 'Keyboard'),
            h(
              'p',
              {},
              h('kbd', {}, 'A'),
              ' accept, ',
              h('kbd', {}, 'E'),
              ' edit, ',
              h('kbd', {}, 'R'),
              ' reject, ',
              h('kbd', {}, 'S'),
              ' skip, ',
              h('kbd', {}, '←'),
              ' ',
              h('kbd', {}, '→'),
              ' move between findings. They work while the focus is in this step.',
            ),
            h(
              'label',
              { class: 'kb-l' },
              h('input', {
                type: 'checkbox',
                checked: ctx.shortcuts,
                onchange: e => {
                  ctx.shortcuts = e.target.checked;
                },
              }),
              ' Use these shortcuts',
            ),
          ),
        h('p', { class: 'small-note' }, 'Your decisions stay on this page. Reloading starts over.'),
      ].filter(Boolean),
    );
    if (focus) ctx.focus(root);
  }
  if (at() !== 'questions' && at() !== 'end' && !current()) ctx.at = ids[0];
  draw(false);
  return root;
}
