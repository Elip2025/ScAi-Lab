// Loads the data and one saved run. A live mode could return the same shape.
import { AGENT_STEPS, withIds } from '../lib/schema.mjs';
import { toRecords } from '../lib/retrieval.mjs';
import { sprintMetrics } from '../lib/metrics.mjs';
import { checkFinding } from '../lib/evidence.mjs';

const RUNS = { S12: 'S12-test', S13: 'S13-test', S14: 'S14-test' };

async function json(path) {
  const res = await fetch(new URL(`../data/${path}`, import.meta.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

export async function loadData() {
  const [{ sprints }, planted] = await Promise.all([json('sprints.json'), json('planted-facts.json')]);
  return { sprints, planted };
}

export async function loadSaved(sprints, sprintId, show = null) {
  if (show === 'offline') throw new Error('Simulated: offline');
  const run = applyState(await json(`runs/${RUNS[sprintId]}.json`), show);
  return prepare(sprints, run);
}

// Test runs only: ?show=... opens a state that a normal run does not reach.
function applyState(run, show) {
  if (!run.test || !show) return run;
  const s = run.steps;
  if (show === 'agent-failed') {
    s.team_dynamics = { status: 'failed' };
    const c = s.coordinator.output,
      present = o => !o.findingIds.some(id => id.startsWith('team_dynamics'));
    c.overlaps = c.overlaps.filter(present);
    c.tensions = c.tensions.filter(present);
    c.limits.push('The Team Dynamics Analyst did not answer, so its view is missing.');
  }
  if (show === 'coordinator-failed') s.coordinator = { status: 'failed' };
  if (show === 'no-findings') {
    for (const a of AGENT_STEPS) s[a].output.findings = [];
    s.coordinator = { status: 'not_run' };
  }
  return run;
}

export function prepare(sprints, run) {
  const at = sprints.findIndex(s => s.id === run.sprintId);
  const sprint = sprints[at],
    records = toRecords(sprint);
  // The check knows the numbers of every sprint that was sent, so earlier sprints can be cited.
  const allMetrics = sprints.slice(0, at + 1).flatMap(s => sprintMetrics(sprints, s.id));
  const agents = AGENT_STEPS.map(step => {
    const r = run.steps[step],
      ok = r?.status === 'ok';
    return {
      step,
      ok,
      read: r?.recordIds ?? [],
      missing: ok ? r.output.missing : [],
      findings: ok
        ? withIds(step, r.output.findings).map(f => ({ ...checkFinding(f, records, allMetrics), step }))
        : [],
    };
  });
  const read = new Set(agents.flatMap(a => a.read));
  const c = run.steps.coordinator;
  return {
    run,
    sprint,
    records,
    agents,
    allMetrics,
    metrics: sprintMetrics(sprints, sprint.id),
    findings: agents.flatMap(a => a.findings),
    coordinator: c?.status === 'ok' ? c.output : null,
    unread: records.filter(r => !read.has(r.id)),
  };
}
