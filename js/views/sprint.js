import { h, button, part, tip } from '../dom.js';
import { trend } from '../../lib/metrics.mjs';
import { plural } from '../labels.js';

const STORY = {
  S12: 'Goes well, but tests stay open',
  S13: 'Goal met, but a dependency starts to slip',
  S14: 'Goal missed, with several reasons to find',
};
const points = i => (i.points === null ? 'no estimate' : plural(i.points, 'point'));

const TILES = [
  {
    m: 'done_count',
    of: 'item_count',
    label: 'items done',
    what: 'Tickets with the status Done at the end of the sprint.',
    pick: i => i.status === 'Done',
  },
  {
    m: 'done_points',
    of: 'total_points',
    label: 'points done',
    what: 'Points are the team’s estimate of effort. Tickets without an estimate are left out.',
    pick: i => i.status === 'Done',
  },
  {
    m: 'added_count',
    label: 'added after the start',
    what: 'Tickets that joined the sprint after it had begun.',
    pick: i => i.addedAfterStart,
  },
  {
    m: 'carried_in_count',
    label: 'carried in',
    what: 'Tickets that were not finished in the sprint before.',
    pick: i => i.carriedFrom,
  },
  {
    m: 'blocked_count',
    label: 'blocked',
    what: 'Tickets that cannot move until something else is solved.',
    pick: i => i.status === 'Blocked',
  },
];
const CHARTS = {
  done_ratio: ['Items done', '%'],
  done_points: ['Points done', ''],
  added_count: ['Items added after the start', ''],
};

const ticketRow = i =>
  h(
    'li',
    { class: 'tk' },
    h('span', { class: 'tk-k' }, i.key),
    h('span', { class: 'tk-t' }, i.title),
    h('span', { class: `sc-chip st-${i.status.toLowerCase().replace(/\s/g, '-')}` }, i.status),
    h(
      'span',
      { class: 'tk-m' },
      [
        i.type,
        points(i),
        i.assignee,
        i.addedAfterStart && 'added after the start',
        i.carriedFrom && `from ${i.carriedFrom}`,
      ]
        .filter(Boolean)
        .join(' · '),
    ),
  );

function chart(sprints, name, current) {
  const [title, unit] = CHARTS[name],
    series = trend(sprints, [name])[0].points,
    max = Math.max(1, ...series.map(p => p.value));
  return h(
    'figure',
    { class: 'sc-ch' },
    h('figcaption', {}, title),
    h(
      'ul',
      { class: 'bars' },
      series.map(p => {
        const bar = h('span', { class: 'sc-bar', 'aria-hidden': 'true' });
        bar.style.setProperty('--v', p.value / max);
        return h(
          'li',
          { class: p.sprint === current ? 'now' : '' },
          h('b', {}, `${p.value}${unit}`),
          bar,
          h('span', { class: 'bl' }, p.sprint),
        );
      }),
    ),
  );
}

export function sprintView(ctx) {
  const { sprints, sprint, metrics } = ctx.current;
  const val = n => metrics.find(m => m.name === n).value;
  const detail = h('div', {
    class: 'tile-d',
    id: 'tile-detail',
    role: 'region',
    'aria-label': 'Tickets behind the number',
    hidden: true,
  });
  const tiles = TILES.map(t =>
    h(
      'button',
      {
        type: 'button',
        class: 'tile',
        'aria-expanded': 'false',
        'aria-controls': 'tile-detail',
        onclick: e => open(t, e.currentTarget),
      },
      h('b', {}, String(val(t.m)), t.of && h('small', {}, ` of ${val(t.of)}`)),
      h('span', {}, t.label),
    ),
  );
  function open(t, el) {
    const show = el.getAttribute('aria-expanded') !== 'true',
      list = sprint.issues.filter(t.pick);
    tiles.forEach(x => x.setAttribute('aria-expanded', String(show && x === el)));
    detail.hidden = !show;
    detail.replaceChildren(
      h('p', {}, h('b', {}, `${t.label[0].toUpperCase()}${t.label.slice(1)}. `), t.what),
      list.length
        ? h('ul', { class: 'tks' }, list.map(ticketRow))
        : h('p', { class: 'small-note' }, 'No tickets in this sprint.'),
    );
  }
  return h(
    'div',
    {},
    h('h3', { class: 'sl-h', 'data-focus': true, tabindex: -1 }, 'Choose a sprint'),
    h(
      'p',
      { class: 'sl-p' },
      'Team Kestrel builds Lumen Parcel, an app for parcel pickups. The team, the app and all records are fictional.',
    ),
    h(
      'div',
      { class: 'modes', role: 'group', 'aria-label': 'Sprint' },
      sprints.map(s =>
        h(
          'button',
          {
            type: 'button',
            class: 'mode',
            'aria-pressed': String(s.id === sprint.id),
            'data-sprint': s.id,
            onclick: () => ctx.choose(s.id),
          },
          h('b', {}, s.name),
          h('span', { class: 'd' }, STORY[s.id]),
          s.id === 'S14' && h('span', { class: 'cnt' }, 'Best place to start'),
        ),
      ),
    ),
    h('p', { class: 'goal' }, h('span', {}, 'Sprint goal'), sprint.goal),
    part(
      1,
      'The numbers',
      'calculated by code',
      tip(
        'a calculated number',
        'The page counts the tickets itself. The AI is not allowed to count, it can only point to these numbers.',
      ),
    ),
    h('div', { class: 'tiles' }, tiles),
    detail,
    h(
      'p',
      { class: 'small-note' },
      'Select a number to see the tickets behind it.',
      metrics.find(m => m.name === 'unestimated_count').value > 0 &&
        ' Point totals leave out tickets without an estimate.',
    ),
    part(2, 'Over these three sprints'),
    h(
      'div',
      { class: 'charts' },
      Object.keys(CHARTS).map(n => chart(sprints, n, sprint.id)),
    ),
    h(
      'details',
      { class: 'mini' },
      h('summary', {}, `See all ${sprint.issues.length} tickets`),
      h('ul', { class: 'tks' }, sprint.issues.map(ticketRow)),
    ),
    h(
      'div',
      { class: 'next-row' },
      button('Show the findings', () => ctx.go('findings'), { kind: 'btn-primary', iconAfter: 'arrow' }),
    ),
  );
}
