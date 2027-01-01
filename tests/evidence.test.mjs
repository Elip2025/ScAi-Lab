import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFinding, STATUS, STATUS_TEXT } from '../lib/evidence.mjs';
import { recordsForAgent, combineRecords, coverage, toRecords } from '../lib/retrieval.mjs';
import { AGENT_QUERIES, PER_AGENT_LIMIT } from '../lib/agents-config.mjs';
import { finding, metrics, records, s14 } from './helpers.mjs';

const quote = (id, q, recs = records) =>
  checkFinding(finding({ observation: 'x', sources: [{ id, quote: q }] }), recs, metrics).status;

test('a correct three-word quote is found, even under 12 characters', () => {
  assert.equal(quote('S14:KES-136#c1', 'SMS or push'), STATUS.FOUND);
});
test('one or two words are not enough', () => {
  assert.equal(quote('S14:KES-133#c1', 'accessibility check'), STATUS.NOT_FOUND);
  assert.equal(quote('S14:KES-133#c1', ''), STATUS.NOT_FOUND);
  assert.equal(quote('S14:KES-133#c1', null), STATUS.NOT_FOUND);
});
test('a quote must match whole words', () => {
  assert.equal(quote('S14:KES-133#c1', 'ccessibility check has not been ru'), STATUS.NOT_FOUND);
});
test('curly quotes, case and line breaks do not matter', () => {
  const recs = [{ id: 'X', text: `It's "ready for test" now.` }];
  assert.equal(quote('X', 'IT’S “ready\nfor test”', recs), STATUS.FOUND);
});
test('a right quote with the wrong record ID is not found', () => {
  assert.equal(quote('S14:KES-130', 'accessibility check has not been run'), STATUS.NOT_FOUND);
});
test('numbers are checked in every text field', () => {
  for (const field of ['title', 'observation', 'interpretation', 'suggestion']) {
    const f = checkFinding(finding({ [field]: 'About 77 items' }), records, metrics);
    assert.deepEqual(f.untracedNumbers, [77], field);
  }
});
test('number words count and repeats are listed once', () => {
  const f = checkFinding(
    finding({
      title: 'Nine items',
      observation: '9 items were added',
      sources: [{ id: 'M:S14:added_count', quote: null }],
    }),
    records,
    metrics,
  );
  assert.deepEqual(f.untracedNumbers, [9]);
});
test('no status text claims truth', () => {
  for (const s of Object.values(STATUS)) assert.ok(STATUS_TEXT[s]);
  assert.doesNotMatch(Object.values(STATUS_TEXT).join(' '), /verified|accurate|confidence|%/i);
});

test('every agent reads the sprint goal and stays within the limit', () => {
  for (const q of Object.values(AGENT_QUERIES))
    for (const limit of [3, PER_AGENT_LIMIT]) {
      const got = recordsForAgent(records, q, limit);
      assert.ok(got.some(r => r.id === 'S14:GOAL'));
      assert.ok(got.length <= limit);
      assert.equal(new Set(got.map(r => r.id)).size, got.length);
    }
});
test('nothing found stays empty, so no model call is made', () => {
  assert.deepEqual(recordsForAgent(records, ['zebra']), []);
});
test('the single agent gets exactly what the four agents got together', () => {
  const lists = Object.values(AGENT_QUERIES).map(q => recordsForAgent(records, q, PER_AGENT_LIMIT));
  const all = combineRecords(records, lists),
    c = coverage(records, lists);
  assert.deepEqual(new Set(all.map(r => r.id)), new Set(lists.flat().map(r => r.id)));
  assert.equal(c.total, 22);
  assert.equal(c.unread.length, 22 - all.length);
});
test('a false record ID inside a comment does not become a source', () => {
  const sprint = structuredClone(s14);
  sprint.issues[0].comments[0].text = 'See [S14:KES-999] for the real status of this work.';
  assert.equal(quote('S14:KES-999', 'the real status of this work', toRecords(sprint)), STATUS.NONE);
});
