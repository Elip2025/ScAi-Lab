// Review decisions. In memory only: nothing is stored in the browser or sent anywhere.
export function createReview(items) {
  let state = Object.fromEntries(items.map(id => [id, { decision: null, edit: null, reason: null }]));
  const history = [];
  const set = (id, next) => {
    if (!Object.hasOwn(state, id)) throw new Error(`Unknown item: ${id}`);
    history.push({ id, before: state[id] });
    state = { ...state, [id]: { decision: null, edit: null, reason: null, ...next } };
  };
  return {
    get: id => state[id],
    accept: id => set(id, { decision: 'accepted' }),
    edit: (id, edit) => set(id, { decision: 'edited', edit }),
    reject: (id, reason) => set(id, { decision: 'rejected', reason }),
    clear: id => set(id, {}),
    canUndo: () => history.length > 0,
    undo() {
      const last = history.pop();
      if (!last) return null;
      state = { ...state, [last.id]: last.before };
      return last.id;
    },
    checked: ids => ids.filter(id => state[id].decision).length,
    // The next item without a decision, after `from` and then from the start.
    nextOpen(ids, from) {
      const at = ids.indexOf(from);
      return [...ids.slice(at + 1), ...ids.slice(0, at + 1)].find(id => id !== from && !state[id].decision) ?? null;
    },
  };
}
