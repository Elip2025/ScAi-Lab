import fs from 'node:fs';
import { sprintMetrics } from '../lib/metrics.mjs';
import { toRecords } from '../lib/retrieval.mjs';

const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
export const { sprints } = read('sprints.json');
export const planted = read('planted-facts.json').S14;
export const s14 = sprints[2];
export const records = toRecords(s14);
export const metrics = sprintMetrics(sprints, 'S14');

// Invented model answers. They test the software, not the AI.
export const finding = (over = {}) => ({
  kind: 'blocker',
  title: 'Rescheduling is blocked',
  observation: 'KES-131 is blocked by KES-128.',
  interpretation: 'The goal may not be reached.',
  suggestion: null,
  sources: [{ id: 'S14:KES-131#c1', quote: 'I cannot connect it until KES-128' }],
  ...over,
});
export const agentAnswer = (over = {}) => ({ findings: [finding()], missing: [], ...over });
