// All sprint numbers are calculated here. The model never counts.
const sum = list => list.reduce((t, i) => t + (i.points ?? 0), 0);
const ratio = (a, b) => (b === 0 ? null : Math.round((a / b) * 100));

export function sprintMetrics(sprints, sprintId) {
  const at = sprints.findIndex(s => s.id === sprintId);
  if (at < 0) throw new Error(`Unknown sprint: ${sprintId}`);
  const { issues } = sprints[at];
  const done = issues.filter(i => i.status === 'Done');
  const open = issues.filter(i => i.status !== 'Done');

  const load = {};
  for (const i of open) load[i.assignee] = (load[i.assignee] ?? 0) + (i.points ?? 0);
  const topLoad = Math.max(
    0,
    ...Object.entries(load)
      .filter(([n]) => n !== 'Unassigned')
      .map(([, p]) => p),
  );

  // Carried over at least twice: present in this sprint and in the two before it.
  const before = sprints.slice(Math.max(0, at - 2), at);
  const repeat =
    before.length < 2
      ? []
      : issues.filter(i => i.carriedFrom && before.every(s => s.issues.some(x => x.key === i.key)));

  const m = {
    item_count: [issues.length, 'items in the sprint'],
    done_count: [done.length, 'items done'],
    open_count: [open.length, 'items not done'],
    blocked_count: [issues.filter(i => i.status === 'Blocked').length, 'items blocked'],
    done_ratio: [ratio(done.length, issues.length), '% of items done'],
    total_points: [sum(issues), 'points in the sprint (estimated items only)'],
    done_points: [sum(done), 'points done'],
    open_points: [sum(open), 'points not done (estimated items only)'],
    done_points_ratio: [ratio(sum(done), sum(issues)), '% of points done'],
    added_count: [issues.filter(i => i.addedAfterStart).length, 'items added after the sprint started'],
    carried_in_count: [issues.filter(i => i.carriedFrom).length, 'items carried in from an earlier sprint'],
    repeat_carryover_count: [repeat.length, 'items carried over at least twice'],
    unestimated_count: [issues.filter(i => i.points === null).length, 'items without an estimate'],
    top_open_load_share: [ratio(topLoad, sum(open)), '% of open points held by the largest single queue'],
  };
  return Object.entries(m).map(([name, [value, label]]) => ({ id: `M:${sprintId}:${name}`, name, value, label }));
}

export const trend = (
  sprints,
  names = ['done_ratio', 'done_points', 'added_count', 'carried_in_count', 'blocked_count'],
) =>
  names.map(name => ({
    name,
    points: sprints.map(s => {
      const m = sprintMetrics(sprints, s.id).find(x => x.name === name);
      return { sprint: s.id, id: m.id, value: m.value };
    }),
  }));
