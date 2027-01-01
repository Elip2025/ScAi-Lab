// The exported brief. Only what the visitor accepted or edited gets in.
import { STATUS_TEXT } from './evidence.mjs';

export const TOPICS = [
  ['Progress and scope', ['goal', 'progress', 'scope']],
  ['Risks and dependencies', ['blocker', 'dependency', 'risk']],
  ['How open work is spread', ['workload', 'handover', 'ownership']],
  ['Decisions and follow-ups', ['follow_up', 'decision', 'practice']],
];
const KEPT = ['accepted', 'edited'];
export const kept = item => KEPT.includes(item.decision);

// Model and visitor text must not become HTML, a link or a heading in the exported file.
export function escapeMarkdown(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`*_[\]|~]/g, '\\$&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/:(?=\/\/)/g, '\\:')
    .replace(/\bwww\./gi, m => `${m.slice(0, -1)}\\.`)
    .replace(/@/g, '\\@')
    .replace(/^([#+=-])/, '\\$1')
    .replace(/^(\d+)([.)])/, '$1\\$2');
}
const md = escapeMarkdown;

export function reviewCounts(findings) {
  const n = d => findings.filter(f => f.decision === d).length;
  const accepted = n('accepted'),
    edited = n('edited'),
    rejected = n('rejected');
  return { accepted, edited, rejected, notChecked: findings.length - accepted - edited - rejected };
}

function findingBlock(item) {
  const f = item.decision === 'edited' ? { ...item.finding, ...item.edit } : item.finding;
  const { status, sources, untracedNumbers = [] } = item.finding;
  return [
    `#### ${md(f.title)}`,
    '',
    `- The records say: ${md(f.observation)}`,
    `- This may mean: ${md(f.interpretation)}`,
    ...(f.suggestion ? [`- You could: ${md(f.suggestion)}`] : []),
    `- Origin: ${item.decision === 'edited' ? 'AI draft, edited by you' : 'AI draft, accepted by you'}`,
    // Per source, so one good quote cannot hide a source that does not exist.
    `- Source check of the AI draft: ${sources.map(s => `${md(s.id)} (${STATUS_TEXT[s.check]})`).join(', ') || STATUS_TEXT[status]}`,
    ...(untracedNumbers.length ? [`- Numbers in the AI draft without a source: ${untracedNumbers.join(', ')}`] : []),
    '',
  ];
}

// review: {
//   sprint: { id, name, goal }, metrics,
//   findings: [{ finding, decision: 'accepted' | 'edited' | 'rejected' | null, edit: { title, observation, ... } }],
//   questions: [{ text, decision }],  also AI text, so it needs a decision too
//   test: true when the run is hand-written test content
// }
export function toMarkdown({ sprint, metrics, findings, questions = [], test = false }) {
  const value = name => metrics.find(m => m.name === name)?.value ?? 'not available';
  const used = findings.filter(kept);
  const openQuestions = questions.filter(kept);
  const c = reviewCounts(findings);
  return [
    `# Sprint Review brief: ${md(sprint.name)}`,
    '',
    'Fictional team and data. Made with ScAi Lab.',
    ...(test ? ['', 'Test content: the findings were written by hand to test the page. They are not AI output.'] : []),
    '',
    '## Goal and state of the work',
    '',
    `Goal: ${md(sprint.goal)}`,
    '',
    `${value('done_count')} of ${value('item_count')} items are done.`,
    '',
    '## Numbers calculated by code',
    '',
    ...metrics.map(m => `- ${m.value ?? 'not available'}: ${md(m.label)}`),
    '',
    '## Findings',
    '',
    ...(used.length ? [] : ['No findings were kept.', '']),
    ...TOPICS.flatMap(([topic, kinds]) => {
      const items = used.filter(i => kinds.includes(i.finding.kind));
      return items.length ? [`### ${topic}`, '', ...items.flatMap(findingBlock)] : [];
    }),
    '## Open questions',
    '',
    ...(openQuestions.length ? openQuestions.map(q => `- ${md(q.text)}`) : ['None kept.']),
    '',
    '## Limits',
    '',
    '- The findings are AI drafts that a person accepted or edited.',
    '- The source check compares words, not meaning. A real quote can still support a wrong claim.',
    '- Point totals leave out items without an estimate.',
    '',
    `${c.accepted} accepted, ${c.edited} edited, ${c.rejected} rejected, ${c.notChecked} not checked. Unchecked findings are not included.`,
    '',
  ].join('\n');
}
