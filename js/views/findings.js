import { h, button, part, tip } from '../dom.js';
import { AGENTS, plural, recordName } from '../labels.js';

export function findingsView(ctx) {
  const { run, agents, coordinator, findings, records, unread, sprint } = ctx.current;
  const titleOf = id => findings.find(f => f.id === id)?.title ?? id;
  const notes = (title, list, empty, help) =>
    h(
      'div',
      { class: 'co' },
      h('h5', {}, title, help),
      list.length ? h('ul', {}, list) : h('p', { class: 'muted' }, empty),
    );
  const link = o => h('li', {}, o.note, h('span', { class: 'refs' }, o.findingIds.map(titleOf).join(' + ')));
  const date = new Date(`${run.createdAt.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return h(
    'div',
    {},
    h(
      'p',
      { class: 'run-l' },
      run.test ? `Test content, written by hand · ${date}` : `Saved run · ${run.model} · ${date}`,
    ),
    h('h3', { class: 'sl-h', 'data-focus': true, tabindex: -1 }, `What the agents drafted for ${sprint.name}`),
    h('p', { class: 'sl-p' }, 'These are drafts. Nothing here is in your brief yet.'),
    part(
      1,
      'The combined view',
      null,
      tip(
        'the combined view',
        'A coordinator sees only the findings of the four agents, not the records. It brings them together and adds nothing new.',
      ),
    ),
    coordinator
      ? h(
          'div',
          { class: 'coord' },
          h('p', { class: 'sum' }, coordinator.summary),
          h(
            'div',
            { class: 'cos' },
            notes('Said more than once', coordinator.overlaps.map(link), 'No overlaps.'),
            notes('Pulling in different directions', coordinator.tensions.map(link), 'No tensions found.'),
            notes(
              'Open questions',
              coordinator.questions.map(q => h('li', {}, q)),
              'No open questions.',
            ),
            notes(
              'What the agents could not see',
              coordinator.limits.map(q => h('li', {}, q)),
              'Nothing reported.',
            ),
          ),
        )
      : h(
          'p',
          { class: 'sc-warn' },
          findings.length
            ? 'The combined view is missing because the coordinator did not answer. The findings below are complete.'
            : 'There is no combined view, because there are no findings to combine.',
        ),
    part(2, 'Four agents, one set of records'),
    h(
      'ul',
      { class: 'agents' },
      agents.map(a =>
        h(
          'li',
          { class: a.ok ? '' : 'off' },
          h('div', { class: 'ag-t' }, h('b', {}, AGENTS[a.step].name), h('span', {}, AGENTS[a.step].looks)),
          a.ok
            ? h(
                'div',
                { class: 'ag-b' },
                h(
                  'p',
                  { class: 'ag-m' },
                  `Read ${a.read.length} of ${records.length} records · ${a.findings.length ? plural(a.findings.length, 'finding') : 'no findings'}`,
                ),
                a.findings.length > 0 &&
                  h(
                    'ul',
                    {},
                    a.findings.map(f => h('li', {}, f.title)),
                  ),
                a.missing.length > 0 && h('p', { class: 'muted' }, `Not in the records: ${a.missing.join(' ')}`),
              )
            : h('p', { class: 'sc-warn' }, 'This agent did not answer, so its view is missing.'),
        ),
      ),
    ),
    h(
      'p',
      { class: 'small-note' },
      unread.length
        ? `No agent read: ${unread.map(r => recordName(r.id)).join(', ')}.`
        : 'Every record was read by at least one agent.',
    ),
    h(
      'div',
      { class: 'next-row' },
      findings.length
        ? button('Check the findings', () => ctx.go('review'), { kind: 'btn-primary', iconAfter: 'arrow' })
        : [
            h('p', { class: 'small-note' }, 'There is nothing to check in this run.'),
            button('Choose another sprint', () => ctx.go('sprint'), { kind: 'btn-primary' }),
          ],
    ),
  );
}
