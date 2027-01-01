import test from 'node:test';
import assert from 'node:assert/strict';
import { toMarkdown, reviewCounts, escapeMarkdown } from '../lib/brief.mjs';
import { checkFinding } from '../lib/evidence.mjs';
import { finding, metrics, records, s14 } from './helpers.mjs';

const item = (title, decision, over = {}, edit) => ({
  finding: checkFinding(finding({ title, ...over }), records, metrics),
  decision,
  edit,
});
const brief = (findings, questions) => toMarkdown({ sprint: s14, metrics, findings, questions });

test('only accepted and edited findings are included, and the counts match', () => {
  const list = [
    item('Kept one', 'accepted'),
    item('Old title', 'edited', {}, { title: 'New title' }),
    item('Rejected one', 'rejected'),
    item('Open one', null),
  ];
  const out = brief(list);
  assert.match(out, /Kept one/);
  assert.match(out, /New title/);
  for (const t of ['Old title', 'Rejected one', 'Open one']) assert.ok(!out.includes(t), t);
  assert.match(out, /1 accepted, 1 edited, 1 rejected, 1 not checked\. Unchecked findings are not included\./);
  assert.deepEqual(reviewCounts(list), { accepted: 1, edited: 1, rejected: 1, notChecked: 1 });
  assert.match(out, /AI draft, accepted by you/);
  assert.match(out, /AI draft, edited by you/);
});
test('all rejected and nothing checked are said plainly', () => {
  assert.match(brief([item('A', 'rejected')]), /No findings were kept/);
  const none = brief([item('A', null), item('B', null)]);
  assert.match(none, /No findings were kept/);
  assert.match(none, /0 accepted, 0 edited, 0 rejected, 2 not checked/);
});
test('open questions need a decision too', () => {
  const out = brief(
    [],
    [
      { text: 'Who owns the channel?', decision: 'accepted' },
      { text: 'Unseen question', decision: null },
    ],
  );
  assert.match(out, /Who owns the channel\?/);
  assert.ok(!out.includes('Unseen question'));
});
test('findings are grouped by topic', () => {
  const out = brief([item('Second', 'accepted'), item('First', 'accepted', { kind: 'goal' })]);
  assert.ok(out.indexOf('### Progress and scope') < out.indexOf('#### First'));
  assert.ok(out.indexOf('#### First') < out.indexOf('### Risks and dependencies'));
  assert.ok(!out.includes('### How open work is spread'));
});
test('a failed check stays visible after accepting', () => {
  const out = brief([
    item('A', 'accepted', {
      observation: '9 items',
      sources: [{ id: 'S14:KES-133#c1', quote: 'everything was fully tested' }],
    }),
  ]);
  assert.match(out, /Source exists, quote not found/);
  assert.match(out, /without a source: 9/);
});
test('special characters cannot create HTML, links, headings or lists', () => {
  assert.equal(escapeMarkdown('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeMarkdown('[click](https://evil.example)'), '\\[click\\](https\\://evil.example)');
  assert.equal(escapeMarkdown('see www.evil.example or a@evil.example'), 'see www\\.evil.example or a\\@evil.example');
  assert.equal(escapeMarkdown('# Heading'), '\\# Heading');
  assert.equal(escapeMarkdown('1. Item'), '1\\. Item');
  const out = brief([item('Fine\n# Forged heading', 'accepted', { interpretation: '<script>x</script>' })]);
  assert.ok(!/^# Forged/m.test(out));
  assert.ok(!out.includes('<script>'));
});
test('the brief labels the data as fictional and never claims truth', () => {
  const out = brief([item('A', 'accepted')]);
  assert.match(out, /Fictional team and data/);
  assert.doesNotMatch(out, /verified|accurate|confidence/i);
});
test('one good quote does not hide a source that does not exist', () => {
  const out = brief([
    item('A', 'accepted', {
      sources: [
        { id: 'S14:KES-131#c1', quote: 'I cannot connect it until KES-128' },
        { id: 'S14:KES-999', quote: 'not a real source' },
      ],
    }),
  ]);
  assert.match(out, /KES-131#c1 \(Quote found in the source\), S14:KES-999 \(No valid source\)/);
});
