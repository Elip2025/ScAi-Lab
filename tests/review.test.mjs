import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sprints } from './helpers.mjs';
import { createReview } from '../js/store.js';
import { prepare } from '../js/run-source.js';
import { STATUS } from '../lib/evidence.mjs';
import { toMarkdown } from '../lib/brief.mjs';

const load = id =>
  prepare(sprints, JSON.parse(fs.readFileSync(new URL(`../data/runs/${id}-test.json`, import.meta.url))));

test('review: nothing is decided at the start', () => {
  const r = createReview(['a', 'b']);
  assert.equal(r.get('a').decision, null);
  assert.equal(r.checked(['a', 'b']), 0);
});
test('review: undo restores the decision before, step by step', () => {
  const r = createReview(['a']);
  r.edit('a', { title: 'x' });
  r.reject('a', 'It is wrong');
  assert.equal(r.undo(), 'a');
  assert.deepEqual(r.get('a'), { decision: 'edited', edit: { title: 'x' }, reason: null });
  r.undo();
  assert.equal(r.get('a').decision, null);
  assert.equal(r.undo(), null);
});
test('review: next open item wraps around and ends with null', () => {
  const r = createReview(['a', 'b', 'c']);
  r.accept('c');
  assert.equal(r.nextOpen(['a', 'b', 'c'], 'c'), 'a');
  r.accept('a');
  r.accept('b');
  assert.equal(r.nextOpen(['a', 'b', 'c'], 'b'), null);
});
test('review: unknown items are refused', () => assert.throws(() => createReview(['a']).accept('__proto__')));

test('test runs: marked as test content, no model name', () => {
  for (const id of ['S12', 'S13', 'S14']) {
    const { run } = load(id);
    assert.equal(run.test, true);
    assert.equal(run.model, null);
  }
});
test('test run S14: exactly the two planned mistakes fail the check', () => {
  const { findings } = load('S14');
  assert.deepEqual(
    findings.filter(f => f.status === STATUS.NOT_FOUND || f.status === STATUS.NONE).map(f => f.id),
    ['risk_detector-3'],
  );
  assert.deepEqual(
    findings.filter(f => f.untracedNumbers.length).map(f => f.id),
    ['process_advisor-2'],
  );
});
test('test runs S12 and S13: every quote is found', () => {
  for (const id of ['S12', 'S13'])
    for (const f of load(id).findings) {
      assert.equal(f.status, STATUS.FOUND, `${id} ${f.id}`);
      assert.deepEqual(f.untracedNumbers, []);
    }
});
test('brief: the exported file says when the content is a test', () => {
  const { sprint, metrics } = load('S14');
  assert.match(toMarkdown({ sprint, metrics, findings: [], test: true }), /not AI output/);
  assert.doesNotMatch(toMarkdown({ sprint, metrics, findings: [] }), /Test content/);
});
