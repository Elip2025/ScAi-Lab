import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sprintMetrics, trend } from '../lib/metrics.mjs';
import { toRecords, search, retrieve } from '../lib/retrieval.mjs';
import { checkFinding, plantedTouched, STATUS } from '../lib/evidence.mjs';
import { AGENT_QUERIES, PER_AGENT_LIMIT } from '../lib/agents-config.mjs';
const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const { sprints } = read('sprints.json'),
  planted = read('planted-facts.json').S14;
const s14 = sprints[2],
  records = toRecords(s14),
  metrics = sprintMetrics(sprints, 'S14');
const val = (id, n) => sprintMetrics(sprints, id).find(m => m.name === n).value;
const check = (observation, sources) => checkFinding({ observation, sources }, records, metrics);

test('metrics match the hand count for S14', () => {
  const want = {
    item_count: 12,
    done_count: 5,
    open_count: 7,
    blocked_count: 2,
    done_ratio: 42,
    total_points: 40,
    done_points: 12,
    open_points: 28,
    done_points_ratio: 30,
    added_count: 3,
    carried_in_count: 2,
    repeat_carryover_count: 1,
    unestimated_count: 1,
    top_open_load_share: 57,
  };
  for (const [k, v] of Object.entries(want)) assert.equal(val('S14', k), v, k);
});
test('unknown sprint is refused', () => assert.throws(() => sprintMetrics(sprints, 'S99')));
test('carry-over links are consistent', () => {
  for (const [n, s] of sprints.entries())
    for (const i of s.issues)
      if (i.carriedFrom) {
        assert.equal(i.carriedFrom, sprints[n - 1].id);
        const old = sprints[n - 1].issues.find(x => x.key === i.key);
        assert.ok(old && old.status !== 'Done');
      }
});
test('trend has one value per sprint', () => assert.ok(trend(sprints).every(t => t.points.length === 3)));
test('record ids are unique', () => assert.equal(new Set(records.map(r => r.id)).size, records.length));
test('search never returns another sprint and returns nothing for nonsense', () => {
  assert.ok(search(records, 'blocked').every(r => r.sprint === 'S14'));
  assert.equal(search(records, 'zebra').length, 0);
});
test('every planted record is retrieved by at least one agent', () => {
  const got = new Set(Object.values(AGENT_QUERIES).flatMap(q => retrieve(records, q, PER_AGENT_LIMIT).map(r => r.id)));
  for (const p of planted)
    for (const g of p.groups)
      assert.ok(
        g.some(id => id.startsWith('M:') || got.has(id)),
        p.id,
      );
});
test('quote found', () =>
  assert.equal(
    check('x', [{ id: 'S14:KES-133#c1', quote: 'accessibility check has not been run' }]).status,
    STATUS.FOUND,
  ));
test('invented quote', () =>
  assert.equal(check('x', [{ id: 'S14:KES-133#c1', quote: 'everything was fully tested' }]).status, STATUS.NOT_FOUND));
test('one bad quote is not hidden by a good one', () =>
  assert.equal(
    check('x', [
      { id: 'S14:KES-133#c1', quote: 'accessibility check has not been run' },
      { id: 'S14:KES-130', quote: 'everything was fully tested' },
    ]).status,
    STATUS.NOT_FOUND,
  ));
test('unknown source', () =>
  assert.equal(check('x', [{ id: 'S14:KES-999', quote: 'long enough quote' }]).status, STATUS.NONE));
test('wrong number is flagged, right number is not', () => {
  assert.deepEqual(check('9 items were added', [{ id: 'M:S14:added_count' }]).untracedNumbers, [9]);
  assert.deepEqual(
    check('Three items were added to KES-131 in Sprint 14', [{ id: 'M:S14:added_count' }]).untracedNumbers,
    [],
  );
});
test('planted fact needs every group', () => {
  const half = check('x', [{ id: 'S14:KES-131#c1', quote: 'I cannot connect it until KES-128' }]);
  assert.equal(plantedTouched(planted, [half])[0].touched, false);
  const full = check('x', [
    { id: 'S14:KES-131#c1', quote: 'I cannot connect it until KES-128' },
    { id: 'S14:KES-128#c2', quote: 'Still no answer' },
  ]);
  assert.equal(plantedTouched(planted, [full])[0].touched, true);
});
