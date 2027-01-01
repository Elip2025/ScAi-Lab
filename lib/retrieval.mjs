// Turns a sprint into citable records and ranks them with BM25. Runs in the browser and in Node.
export function toRecords(sprint) {
  const out = [{ id: `${sprint.id}:GOAL`, sprint: sprint.id, key: null, text: `Sprint goal: ${sprint.goal}` }];
  for (const i of sprint.issues) {
    const id = `${sprint.id}:${i.key}`;
    out.push({
      id,
      sprint: sprint.id,
      key: i.key,
      text: [
        `${i.key} ${i.type}: ${i.title}.`,
        `Status: ${i.status}.`,
        `Points: ${i.points ?? 'not estimated'}.`,
        `Assignee: ${i.assignee}.`,
        i.addedAfterStart ? 'Added after sprint start.' : '',
        i.carriedFrom ? `Carried over from ${i.carriedFrom}.` : '',
        i.blockedBy.length ? `Blocked by ${i.blockedBy.join(', ')}.` : '',
        i.description,
      ]
        .filter(Boolean)
        .join(' '),
    });
    for (const c of i.comments)
      out.push({
        id: `${id}#${c.id}`,
        sprint: sprint.id,
        key: i.key,
        text: `${i.key} comment, day ${c.day}, ${c.author}: ${c.text}`,
      });
  }
  return out;
}

const STOP = new Set(
  'a an and are as at be by for from has have in is it not of on or that the this to was with'.split(' '),
);
export const tokens = s =>
  (s.toLowerCase().match(/[a-z]+-\d+|[a-z]+|\d+/g) ?? [])
    .filter(t => !STOP.has(t))
    .map(t => (t.length > 4 ? t.replace(/(ing|ed|es|s)$/, '') : t));

export function search(records, query, limit = 12) {
  const docs = records.map(r => tokens(r.text));
  const avg = docs.reduce((t, d) => t + d.length, 0) / (docs.length || 1);
  const q = [...new Set(tokens(query))];
  const df = Object.fromEntries(q.map(t => [t, docs.filter(d => d.includes(t)).length]));
  return records
    .map((r, n) => {
      const d = docs[n];
      const score = q.reduce((t, term) => {
        const f = d.filter(x => x === term).length;
        if (!f) return t;
        const idf = Math.log(1 + (docs.length - df[term] + 0.5) / (df[term] + 0.5));
        return t + (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.length) / avg));
      }, 0);
      return { ...r, score };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit);
}

// Several queries, best rank wins, one shared limit.
export function retrieve(records, queries, limit = 16) {
  const best = new Map();
  for (const q of queries)
    search(records, q, limit).forEach((r, rank) => {
      if (!best.has(r.id) || rank < best.get(r.id).rank) best.set(r.id, { ...r, rank });
    });
  return [...best.values()]
    .sort((a, b) => a.rank - b.rank || b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit);
}

// What one agent reads: the ranked records, always with the sprint goal and never more than the limit.
// Nothing found stays nothing, so the caller can skip the model call.
export function recordsForAgent(records, queries, limit = 16) {
  const found = retrieve(records, queries, limit);
  const goal = records.find(r => r.id.endsWith(':GOAL'));
  if (!found.length || !goal || found.some(r => r.id === goal.id)) return found;
  return [goal, ...found.slice(0, limit - 1)];
}

// The single agent gets what the four agents got together, so the comparison is about roles only.
export function combineRecords(records, lists) {
  const ids = new Set(lists.flat().map(r => r.id));
  return records.filter(r => ids.has(r.id));
}

export function coverage(records, lists) {
  const ids = new Set(lists.flat().map(r => r.id));
  return {
    total: records.length,
    perAgent: lists.map(l => l.length),
    unread: records.filter(r => !ids.has(r.id)).map(r => r.id),
  };
}
