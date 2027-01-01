// Writes the hand-written test runs in data/runs: npm run make-test-runs
// These are NOT model output. Every file says `"test": true` and the page labels them.
// Delete this script and its files when real saved runs exist.
import fs from 'node:fs';
import { AGENT_STEPS, parseOutput } from '../lib/schema.mjs';
import { queriesFor } from '../lib/prompts.mjs';
import { recordsForAgent, toRecords } from '../lib/retrieval.mjs';

const DATA = new URL('../data/', import.meta.url);
const { sprints } = JSON.parse(fs.readFileSync(new URL('sprints.json', DATA)));
const src = (id, quote = null) => ({ id, quote });
const f = (kind, title, observation, interpretation, suggestion, ...sources) => ({
  kind,
  title,
  observation,
  interpretation,
  suggestion,
  sources,
});

const TEXT = {
  S14: {
    sprint_analyst: {
      findings: [
        f(
          'goal',
          'The sprint goal is still open',
          'KES-131, the story for rescheduling, is blocked. It needs the address service contract, and there is still no answer on that.',
          'Customers may still have to call support to reschedule.',
          'Tell stakeholders in the Review that the goal is open, and why.',
          src('S14:KES-131', 'Blocked by KES-128'),
          src('S14:KES-128#c2', 'Still no answer'),
        ),
        f(
          'scope',
          'Work was added during the sprint',
          '3 items were added after the sprint started.',
          'This may have taken time away from the goal.',
          null,
          src('M:S14:added_count'),
        ),
        f(
          'progress',
          'A finished screen has an open check',
          'KES-133 is marked Done, but its accessibility check has not been run.',
          'The screen may need more work after the check.',
          'Agree whether it counts as done before the check has run.',
          src('S14:KES-133#c1', 'The accessibility check has not been run yet'),
        ),
      ],
      missing: ['The records do not say when the address team will answer.'],
    },
    risk_detector: {
      findings: [
        f(
          'dependency',
          'A chain of work waits for the address team',
          'KES-128 waits for the address team. KES-131 waits for KES-128, and KES-132 waits for KES-131.',
          'Until the address team answers, the other items in the chain may not move.',
          'Ask the address team for a date before the next sprint is planned.',
          src('S14:KES-128#c1', 'The address team has not confirmed the response format'),
          src('S14:KES-131', 'Blocked by KES-128'),
          src('S14:KES-132', 'Blocked by KES-131'),
        ),
        f(
          'risk',
          'The double refund bug is open again',
          'The bug was reopened after the first fix. Two customers reported it.',
          'More customers may get a refund twice until it is fixed.',
          'Give finance a date for the fix.',
          src('S14:KES-135#c1', 'Reopened. The first fix did not cover two cancellations'),
          src('S14:KES-135#c2', 'Two customers reported this'),
        ),
        // Wrong on purpose: this quote is not in the source.
        f(
          'risk',
          'Finance confirmed the wrong refunds',
          'Finance has confirmed that refunds are wrong.',
          'This may affect the monthly report.',
          null,
          src('S14:KES-135#c2', 'Finance has confirmed the refunds are wrong'),
        ),
      ],
      missing: [],
    },
    team_dynamics: {
      findings: [
        f(
          'workload',
          'Much of the open work sits together',
          '57% of the open points are in the largest single queue.',
          'The next sprint may depend on a few items moving first.',
          'Look at whether some of this work can be shared.',
          src('M:S14:top_open_load_share'),
        ),
        f(
          'ownership',
          'The message channel has no owner',
          'KES-136 is unassigned, and the comment says nobody owns the decision.',
          'The story may stay open until someone takes the decision.',
          null,
          src('S14:KES-136#c1', 'nobody owns it yet'),
        ),
        f(
          'handover',
          'The regression tests keep moving on',
          'KES-117 was carried over again. Tests for rescheduled bookings are still missing.',
          'The rescheduling work may go live with fewer tests than planned.',
          null,
          src('S14:KES-117#c1', 'Rescheduled bookings are still missing'),
          src('M:S14:repeat_carryover_count'),
        ),
      ],
      missing: ['The records do not show how the work was planned.'],
    },
    process_advisor: {
      findings: [
        f(
          'decision',
          'Choose SMS or push for messages',
          'The channel for reschedule messages is open. It needs a decision from marketing.',
          'Without a decision, the driver and customer messages may be late.',
          'Invite marketing to the Review and decide there.',
          src('S14:KES-136#c1', 'We need a decision from marketing'),
        ),
        // Wrong on purpose: only 1 item has no estimate.
        f(
          'follow_up',
          'Estimate the missing work',
          '2 open items have no estimate.',
          'The point totals may look smaller than the real work.',
          'Estimate them before planning.',
          src('S14:KES-138#c1', 'Not estimated yet'),
        ),
        f(
          'practice',
          'Ask for a date when work is blocked',
          'KES-128 was escalated, but no date was given.',
          'A date may help the team plan around the block.',
          'Note a date and a contact for every blocked item.',
          src('S14:KES-128#c1', 'No date given'),
          src('S14:KES-128#c2', 'Escalated to the address team lead'),
        ),
      ],
      missing: [],
    },
    coordinator: {
      summary:
        'The goal is still open because rescheduling waits for the address service contract. The refund bug is open again, and nobody owns the decision on the message channel.',
      overlaps: [
        { findingIds: ['sprint_analyst-1', 'risk_detector-1'], note: 'Both describe the wait for the address team.' },
        {
          findingIds: ['team_dynamics-2', 'process_advisor-1'],
          note: 'Both describe the open decision on the message channel.',
        },
      ],
      tensions: [],
      questions: [
        'When will the address team confirm the response format?',
        'Does KES-133 count as done before its accessibility check?',
        'Who decides between SMS and push?',
      ],
      limits: ['The analysts could not see plans for the next sprint.'],
    },
  },
  S13: {
    sprint_analyst: {
      findings: [
        f(
          'goal',
          'Drivers can see booked pickups',
          'KES-118, the story behind the goal, is Done.',
          'The sprint goal looks met.',
          null,
          src('S13:KES-118', 'Show booked pickups in the driver route view'),
        ),
      ],
      missing: [],
    },
    risk_detector: {
      findings: [
        f(
          'dependency',
          'The address contract is waiting',
          'KES-128 waits for the address team to confirm a format.',
          'Later work on addresses may be held up.',
          'Ask when an answer is expected.',
          src('S13:KES-128#c1', 'Waiting for the address team to confirm'),
        ),
      ],
      missing: [],
    },
    team_dynamics: {
      findings: [
        f(
          'handover',
          'The regression tests were paused',
          'KES-117 was paused for the route view work.',
          'Test work may keep giving way to new features.',
          null,
          src('S13:KES-117#c1', 'Paused again because the route view work took priority'),
        ),
      ],
      missing: [],
    },
    process_advisor: {
      findings: [
        f(
          'decision',
          'Get depot feedback on route order',
          'KES-123 was dropped until there is depot feedback.',
          'The story may return once the feedback is in.',
          'Agree who collects the feedback.',
          src('S13:KES-123#c1', 'We need depot feedback before we continue'),
        ),
      ],
      missing: [],
    },
    coordinator: {
      summary: 'The goal looks met. The address contract and the regression tests are still open.',
      overlaps: [],
      tensions: [
        {
          findingIds: ['sprint_analyst-1', 'team_dynamics-1'],
          note: 'The goal looks met, but the tests were paused to get there.',
        },
      ],
      questions: ['Who follows up with the address team?'],
      limits: ['The analysts could not see the depot feedback.'],
    },
  },
  S12: {
    sprint_analyst: {
      findings: [
        f(
          'goal',
          'Customers can book a pickup slot',
          'KES-102 is Done. The customer picks a slot and gets a confirmation screen.',
          'The sprint goal looks met.',
          null,
          src('S12:KES-102', 'Customer picks a slot and gets a confirmation screen'),
        ),
      ],
      missing: [],
    },
    risk_detector: {
      findings: [
        f(
          'risk',
          'Cancelled bookings have no tests yet',
          'KES-117 covers only the happy path.',
          'Errors with cancelled bookings may go unnoticed.',
          'Plan time for the missing tests.',
          src('S12:KES-117#c1', 'Only the happy path is covered'),
        ),
      ],
      missing: [],
    },
    team_dynamics: { findings: [], missing: ['The records do not show any handovers in this sprint.'] },
    process_advisor: {
      findings: [
        f(
          'follow_up',
          'Move the address story to the backlog',
          'The Product Owner says KES-106 is not needed for the goal.',
          'It may distract from the next goal if it stays.',
          'Move it back to the backlog.',
          src('S12:KES-106#c1', 'Move it back to the backlog'),
        ),
      ],
      missing: [],
    },
    coordinator: {
      summary: 'The goal looks met. Tests for cancelled bookings are still open.',
      overlaps: [],
      tensions: [],
      questions: [],
      limits: ['The analysts could not see any customer feedback.'],
    },
  },
};

for (const [sprintId, text] of Object.entries(TEXT)) {
  const records = toRecords(sprints.find(s => s.id === sprintId));
  const findingIds = AGENT_STEPS.flatMap(s => text[s].findings.map((_, n) => `${s}-${n + 1}`));
  const steps = {};
  for (const step of AGENT_STEPS)
    steps[step] = {
      status: 'ok',
      recordIds: recordsForAgent(records, queriesFor(step)).map(r => r.id),
      output: parseOutput(step, text[step]),
    };
  steps.coordinator = { status: 'ok', output: parseOutput('coordinator', text.coordinator, { findingIds }) };
  steps.single = { status: 'not_run' };
  const run = {
    id: `${sprintId}-test`,
    test: true,
    sprintId,
    createdAt: '2026-12-29',
    promptVersion: null,
    model: null,
    steps,
  };
  fs.writeFileSync(new URL(`runs/${sprintId}-test.json`, DATA), `${JSON.stringify(run, null, 1)}\n`);
}
