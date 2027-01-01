// Search phrases per agent. The prompts are in prompts.mjs.
export const AGENT_QUERIES = {
  sprint_analyst: [
    'sprint goal done merged confirmation',
    'status in progress to do not finished',
    'added after sprint start carried over',
  ],
  risk_detector: [
    'blocked by waiting escalated no answer',
    'bug reopened customers reported',
    'cannot missing dependency not run yet',
  ],
  team_dynamics: [
    'assignee unassigned nobody owns',
    'in progress blocked points',
    'carried over paused priority more time',
  ],
  process_advisor: [
    'decision needed owner',
    'not estimated check has not been run',
    'carried over tests missing escalated',
  ],
};
export const PER_AGENT_LIMIT = 16;
