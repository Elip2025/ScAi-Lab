import { h, icon, button } from '../dom.js';
import { TOPICS, kept, reviewCounts, toMarkdown } from '../../lib/brief.mjs';
import { plantedTouched, STATUS_TEXT } from '../../lib/evidence.mjs';
import { recordName } from '../labels.js';

export function briefView(ctx) {
  const { run, sprint, metrics, findings, coordinator, planted } = ctx.current,
    review = ctx.review;
  const items = findings.map(finding => ({ finding, ...review.get(finding.id) }));
  const questions = (coordinator?.questions ?? []).map((text, n) => ({ text, ...review.get(`q-${n + 1}`) }));
  const used = items.filter(kept),
    asked = questions.filter(kept),
    c = reviewCounts(items);
  const val = n => metrics.find(m => m.name === n).value;
  const markdown = () => toMarkdown({ sprint, metrics, findings: items, questions, test: run.test === true });

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown());
      ctx.say('Copied.');
    } catch {
      ctx.say('Your browser did not allow copying. Use Download instead.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([markdown()], { type: 'text/markdown' }));
    h('a', { href: url, download: `sprint-review-brief-${sprint.id.toLowerCase()}.md` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const finding = i => {
    const f = { ...i.finding, ...i.edit };
    return h(
      'li',
      {},
      h('h6', {}, f.title),
      h('p', {}, f.observation),
      h('p', { class: 'may' }, h('b', {}, 'This may mean: '), f.interpretation),
      f.suggestion && h('p', {}, h('b', {}, 'You could: '), f.suggestion),
      h(
        'p',
        { class: 'sc-from' },
        i.decision === 'edited' ? 'Edited by you' : 'AI draft, accepted by you',
        ' · ',
        i.finding.sources.map(s => `${recordName(s.id)} (${STATUS_TEXT[s.check].toLowerCase()})`).join(', '),
        i.finding.untracedNumbers.length > 0 &&
          ` · AI draft had a number without a source: ${i.finding.untracedNumbers.join(', ')}`,
      ),
    );
  };
  const facts = planted[sprint.id]
    ? plantedTouched(
        planted[sprint.id],
        used.map(i => i.finding),
      )
    : [];

  return h(
    'div',
    {},
    h('h3', { class: 'sl-h', 'data-focus': true, tabindex: -1 }, 'Your Sprint Review brief'),
    h('p', { class: 'sl-p' }, 'One page, with only what you kept.'),
    h(
      'article',
      { class: 'brief' },
      h(
        'header',
        {},
        h('h4', {}, `${sprint.name}, Team Kestrel`),
        h('p', {}, h('b', {}, 'Goal: '), sprint.goal),
        h(
          'p',
          { class: 'sc-from' },
          run.test
            ? 'Fictional team and data. The findings are test content written by hand, not AI output.'
            : 'Fictional team and data',
        ),
      ),
      h(
        'section',
        {},
        h('h5', {}, 'Numbers, calculated by code'),
        h(
          'ul',
          { class: 'b-nums' },
          [
            [`${val('done_count')} of ${val('item_count')}`, 'items done'],
            [`${val('done_points')} of ${val('total_points')}`, 'points done'],
            [val('added_count'), 'added after the start'],
            [val('carried_in_count'), 'carried in'],
            [val('blocked_count'), 'blocked'],
          ].map(([n, l]) => h('li', {}, h('b', {}, String(n)), l)),
        ),
      ),
      used.length
        ? TOPICS.map(([topic, kinds]) => {
            const list = used.filter(i => kinds.includes(i.finding.kind));
            return (
              list.length > 0 && h('section', {}, h('h5', {}, topic), h('ul', { class: 'b-f' }, list.map(finding)))
            );
          })
        : h(
            'section',
            { class: 'empty' },
            h(
              'p',
              {},
              h(
                'b',
                {},
                c.rejected === items.length && items.length
                  ? 'You rejected every finding.'
                  : 'You have not kept any findings yet.',
              ),
            ),
            h('p', {}, 'The numbers above are still correct, because code calculated them.'),
            c.notChecked > 0 && button('Check the findings', () => ctx.go('review')),
          ),
      asked.length > 0 &&
        h(
          'section',
          {},
          h('h5', {}, 'Open questions'),
          h(
            'ul',
            { class: 'b-q' },
            asked.map(q => h('li', {}, q.text)),
          ),
        ),
      h(
        'section',
        {},
        h('h5', {}, 'Limits'),
        h(
          'p',
          {},
          'The source check compares words, not meaning. A real quote can still support a wrong claim. Point totals leave out tickets without an estimate.',
        ),
      ),
      h(
        'footer',
        {},
        `${c.accepted} accepted, ${c.edited} edited, ${c.rejected} rejected, ${c.notChecked} not checked. Unchecked findings are not included.`,
      ),
    ),
    h(
      'div',
      { class: 'row b-acts' },
      button('Copy', copy, { kind: 'btn-primary', iconBefore: 'copy' }),
      button('Download Markdown', download, { iconBefore: 'down' }),
      button('Print', () => window.print(), { iconBefore: 'print' }),
    ),
    facts.length > 0 &&
      h(
        'details',
        { class: 'mini hid' },
        h('summary', {}, 'See what was hidden in this sprint'),
        h(
          'p',
          {},
          'I put these eight facts into the records on purpose. A fact counts as “in your brief” when a finding you kept cites the right records. That does not prove the finding describes it well.',
        ),
        h(
          'ul',
          {},
          facts.map(f =>
            h(
              'li',
              { class: f.touched ? 'in' : '' },
              h(
                'span',
                { class: 'sc-chip' },
                f.touched && icon('check'),
                f.touched ? 'In your brief' : 'Not in your brief',
              ),
              h('span', {}, f.fact),
            ),
          ),
        ),
      ),
    h(
      'div',
      { class: 'next-row' },
      button('Try another sprint', () => ctx.go('sprint')),
    ),
  );
}
