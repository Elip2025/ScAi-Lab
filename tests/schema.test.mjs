import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_STEPS, KINDS, MAX_FINDINGS, STEPS, outputSchema, parseOutput, withIds } from '../lib/schema.mjs';
import { agentAnswer, finding } from './helpers.mjs';

const summary = { summary: 'Short.', questions: ['Who decides?'], limits: ['No test data.'] };
const coordinator = (over = {}) => ({ ...summary, overlaps: [], tensions: [], ...over });
const ids = { findingIds: ['risk_detector-1', 'sprint_analyst-1'] };

test('a correct answer passes as text and as an object', () => {
  assert.deepEqual(parseOutput('risk_detector', agentAnswer()), agentAnswer());
  assert.deepEqual(parseOutput('risk_detector', JSON.stringify(agentAnswer())), agentAnswer());
});
test('empty findings are allowed', () => {
  assert.deepEqual(parseOutput('risk_detector', { findings: [], missing: [] }).findings, []);
});
test('text instead of JSON is refused', () => {
  for (const bad of ['Here are my findings:', '```json\n{}\n```', '', '[]', 'null', '42'])
    assert.throws(() => parseOutput('risk_detector', bad), bad);
  assert.throws(() => parseOutput('risk_detector', undefined));
});
test('every missing field is refused', () => {
  for (const k of ['findings', 'missing']) {
    const a = agentAnswer();
    delete a[k];
    assert.throws(() => parseOutput('risk_detector', a), k);
  }
  for (const k of Object.keys(finding())) {
    const f = finding();
    delete f[k];
    assert.throws(() => parseOutput('risk_detector', agentAnswer({ findings: [f] })), k);
  }
  for (const k of ['id', 'quote']) {
    const s = { id: 'A', quote: 'b' };
    delete s[k];
    assert.throws(() => parseOutput('risk_detector', agentAnswer({ findings: [finding({ sources: [s] })] })), k);
  }
});
test('wrong types and blank text are refused', () => {
  for (const over of [{ title: 5 }, { title: '  ' }, { suggestion: '' }, { sources: {} }, { sources: ['S14:GOAL'] }]) {
    assert.throws(() => parseOutput('risk_detector', agentAnswer({ findings: [finding(over)] })), JSON.stringify(over));
  }
  assert.throws(() => parseOutput('risk_detector', agentAnswer({ findings: [null] })));
});
test('extra fields are dropped at every level', () => {
  const extra = agentAnswer({
    confidence: 0.9,
    findings: [{ ...finding(), id: 'x', verified: true, sources: [{ id: 'A', quote: null, score: 1 }] }],
  });
  const out = parseOutput('risk_detector', extra);
  assert.deepEqual(out, agentAnswer({ findings: [finding({ sources: [{ id: 'A', quote: null }] })] }));
});
test('a kind from another agent is refused, but the single agent may use all', () => {
  assert.throws(() => parseOutput('sprint_analyst', agentAnswer()));
  for (const kind of KINDS.single)
    parseOutput('single', { ...agentAnswer({ findings: [finding({ kind })] }), ...summary });
});
test('too many findings are refused, not cut', () => {
  for (const step of [...AGENT_STEPS, 'single']) {
    const make = n => ({
      ...agentAnswer({ findings: Array.from({ length: n }, () => finding({ kind: KINDS[step][0] })) }),
      ...(step === 'single' ? summary : {}),
    });
    assert.equal(parseOutput(step, make(MAX_FINDINGS[step])).findings.length, MAX_FINDINGS[step]);
    assert.throws(() => parseOutput(step, make(MAX_FINDINGS[step] + 1)), step);
  }
});
test('the coordinator may only name findings it was given', () => {
  const overlaps = [{ findingIds: ids.findingIds, note: 'Same blocker.' }];
  assert.deepEqual(parseOutput('coordinator', coordinator({ overlaps }), ids).overlaps, overlaps);
  assert.throws(() =>
    parseOutput('coordinator', coordinator({ overlaps: [{ findingIds: ['risk_detector-9'], note: 'x' }] }), ids),
  );
  assert.throws(() => parseOutput('coordinator', coordinator({ tensions: [{ findingIds: [], note: 'x' }] }), ids));
  assert.throws(() => parseOutput('coordinator', coordinator({ overlaps })));
});
test('the coordinator is limited to four questions', () => {
  assert.throws(() => parseOutput('coordinator', coordinator({ questions: ['a', 'b', 'c', 'd', 'e'] }), ids));
});
test('unknown steps are refused', () => {
  assert.throws(() => parseOutput('toString', {}));
  assert.throws(() => outputSchema('other'));
});
test('provider schemas close every object and require every field', () => {
  const walk = s => {
    if (s.type === 'object') {
      assert.equal(s.additionalProperties, false);
      assert.deepEqual(s.required, Object.keys(s.properties));
      Object.values(s.properties).forEach(walk);
    }
    if (s.type === 'array') walk(s.items);
  };
  STEPS.forEach(s => walk(outputSchema(s)));
});
test('code gives findings their IDs', () => {
  assert.deepEqual(
    withIds('risk_detector', [finding(), finding()]).map(f => f.id),
    ['risk_detector-1', 'risk_detector-2'],
  );
});
