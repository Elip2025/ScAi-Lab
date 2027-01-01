// Words used on more than one screen.
export const AGENTS = {
  sprint_analyst: { name: 'Sprint Analyst', looks: 'Goal, finished and open work, scope change' },
  risk_detector: { name: 'Risk Detector', looks: 'Blockers, dependencies, unresolved problems' },
  team_dynamics: { name: 'Team Dynamics Analyst', looks: 'How work is spread and handed over' },
  process_advisor: { name: 'Process Improvement Advisor', looks: 'Follow-ups and decisions' },
};
export const KIND = {
  goal: 'Goal',
  progress: 'Progress',
  scope: 'Scope',
  blocker: 'Blocker',
  dependency: 'Dependency',
  risk: 'Risk',
  workload: 'Workload',
  handover: 'Handover',
  ownership: 'Ownership',
  follow_up: 'Follow-up',
  decision: 'Decision',
  practice: 'Practice',
};
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const recordName = id => {
  if (id.startsWith('M:')) return 'Calculated number';
  const rest = id.split(':')[1] ?? id;
  if (rest === 'GOAL') return 'Sprint goal';
  const [key, comment] = rest.split('#');
  return comment ? `${key}, comment ${comment.slice(1)}` : key;
};
