import { h, button } from './dom.js';
import { loadData, loadSaved } from './run-source.js';
import { createReview } from './store.js';
import { sprintMetrics } from '../lib/metrics.mjs';
import { guideView } from './views/guide.js';
import { sprintView } from './views/sprint.js';
import { findingsView } from './views/findings.js';
import { reviewView } from './views/review.js';
import { briefView } from './views/brief.js';

const STEPS = ['sprint', 'findings', 'review', 'brief'];
const NAMES = { guide: 'Guide', sprint: 'Sprint', findings: 'Findings', review: 'Review', brief: 'Brief' };
const VIEWS = { guide: guideView, sprint: sprintView, findings: findingsView, review: reviewView, brief: briefView };
const $ = id => document.getElementById(id);
const show = new URLSearchParams(location.search).get('show');

let data = null,
  step = 'guide',
  sprintId = 'S14',
  reached = 0,
  toastTimer = 0;
const sessions = {}; // one per sprint: { prepared, review, at }, so switching sprints loses nothing
const settings = { shortcuts: true };

function say(text, undo) {
  clearTimeout(toastTimer);
  $('sc-live').textContent = text;
  $('sc-toast').replaceChildren(
    h('div', { class: 'toast' }, h('span', {}, text), undo && h('button', { type: 'button', onclick: undo }, 'Undo')),
  );
  toastTimer = setTimeout(() => $('sc-toast').replaceChildren(), 6000);
}
const hush = () => $('sc-toast').replaceChildren();
const focus = root => root.querySelector('[data-focus]')?.focus({ preventScroll: true });

function context() {
  const s = sessions[sprintId],
    sprint = data?.sprints.find(x => x.id === sprintId);
  return {
    current: data && {
      sprints: data.sprints,
      planted: data.planted,
      sprint,
      metrics: sprintMetrics(data.sprints, sprintId),
      ...s?.prepared,
    },
    review: s?.review,
    get at() {
      return s?.at;
    },
    set at(v) {
      s.at = v;
    },
    get shortcuts() {
      return settings.shortcuts;
    },
    set shortcuts(v) {
      settings.shortcuts = v;
    },
    go,
    say,
    hush,
    focus,
    choose(id) {
      sprintId = id;
      reached = sessions[id] ? sessions[id].reached : 0;
      draw({ scroll: false, focusFirst: false });
      $('sc-body').querySelector(`[data-sprint="${id}"]`).focus({ preventScroll: true });
    },
  };
}

async function go(next) {
  try {
    if (next !== 'guide' && !data) {
      busy();
      data = await loadData();
    }
    if (STEPS.indexOf(next) > 0 && !sessions[sprintId]) {
      busy();
      const prepared = await loadSaved(data.sprints, sprintId, show);
      sessions[sprintId] = {
        prepared,
        reached: 0,
        review: createReview([
          ...prepared.findings.map(f => f.id),
          ...(prepared.coordinator?.questions ?? []).map((_, n) => `q-${n + 1}`),
        ]),
      };
    }
  } catch (e) {
    console.error(e);
    return problem(next);
  }
  hush();
  step = next;
  reached = Math.max(reached, STEPS.indexOf(next));
  if (sessions[sprintId]) sessions[sprintId].reached = reached;
  draw();
}

const busy = () => $('sc-body').setAttribute('aria-busy', 'true');
function problem(next) {
  $('sc-body').removeAttribute('aria-busy');
  $('sc-body').replaceChildren(
    h(
      'div',
      { class: 'problem' },
      h('h3', { 'data-focus': true, tabindex: -1 }, 'The records could not be loaded'),
      h('p', {}, 'Check your connection and try again. Your decisions so far are still here.'),
      h(
        'div',
        { class: 'row' },
        button('Try again', () => go(next), { kind: 'btn-primary' }),
        button('Back', () => draw()),
      ),
    ),
  );
  focus($('sc-body'));
}

function draw({ scroll = true, focusFirst = true } = {}) {
  const body = $('sc-body'),
    n = STEPS.indexOf(step),
    hasFindings = sessions[sprintId]?.prepared.findings.length !== 0;
  body.removeAttribute('aria-busy');
  body.replaceChildren(h('div', { class: 'sc-fade-in' }, VIEWS[step](context())));
  $('sc-step').textContent = n < 0 ? 'Guide' : `Step ${n + 1} of 4 · ${NAMES[step]}`;
  $('sc-back').disabled = step === 'guide';
  $('sc-guide').hidden = step === 'guide';
  $('sc-steps').replaceChildren(
    ...STEPS.map((s, i) =>
      h(
        'li',
        {},
        h(
          'button',
          {
            type: 'button',
            'aria-current': s === step ? 'step' : null,
            disabled: i > reached || (i > 1 && !hasFindings),
            onclick: () => go(s),
          },
          NAMES[s],
        ),
      ),
    ),
  );
  $('sc-test-note').hidden = !(sessions[sprintId]?.prepared.run.test ?? true) || step === 'guide' || step === 'sprint';
  if (scroll && $('sc-frame').getBoundingClientRect().top < 0) $('sc-frame').scrollIntoView({ block: 'start' });
  if (focusFirst && started) focus(body);
}

let started = false;
$('sc-back').addEventListener('click', () => {
  const n = STEPS.indexOf(step);
  if (n <= 0) {
    step = 'guide';
    draw();
  } else go(STEPS[n - 1]);
});
$('sc-guide').addEventListener('click', () => {
  step = 'guide';
  draw();
});
draw();
started = true;
