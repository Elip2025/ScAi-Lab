// Mechanical checks. They show that a source exists and contains the quoted words.
// They do NOT show that a claim is true, so nothing here is ever called "verified".
export const STATUS = {
  FOUND: 'quote_found',
  NOT_FOUND: 'quote_not_found',
  METRIC: 'metric_cited',
  NONE: 'no_valid_source',
};
export const STATUS_TEXT = {
  [STATUS.FOUND]: 'Quote found in the source',
  [STATUS.NOT_FOUND]: 'Source exists, quote not found',
  [STATUS.METRIC]: 'Based on a calculated number',
  [STATUS.NONE]: 'No valid source',
};
// The prompt asks for quotes of 3 to 20 words. Fewer words could match almost anywhere.
export const MIN_QUOTE_WORDS = 3;

const norm = s =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};
const numbers = s => {
  const t = norm(s)
    .replace(/[a-z]+-\d+/g, ' ')
    .replace(/\b(s|sprint )\d+\b/g, ' ');
  return [
    ...(t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number),
    ...(t.match(/[a-z]+/g) ?? []).filter(w => w in WORDS).map(w => WORDS[w]),
  ];
};

// Whole words only: "one no" must not match inside "done now".
const containsQuote = (text, quote) => {
  const q = norm(quote),
    t = norm(text);
  if ((q.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? []).length < MIN_QUOTE_WORDS) return false;
  const isWord = c => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  for (let at = t.indexOf(q); at >= 0; at = t.indexOf(q, at + 1)) {
    if (!(isWord(t[at - 1]) && isWord(q[0])) && !(isWord(t[at + q.length]) && isWord(q.at(-1)))) return true;
  }
  return false;
};

// Every field the visitor reads is checked for numbers, not only the observation.
const TEXT_FIELDS = ['title', 'observation', 'interpretation', 'suggestion'];

// finding: { title, observation, interpretation, suggestion, sources: [{ id, quote }] }
export function checkFinding(finding, records, metrics) {
  const rec = new Map(records.map(r => [r.id, r]));
  const met = new Map(metrics.map(m => [m.id, m]));
  const sources = (finding.sources ?? []).map(s => {
    if (met.has(s.id)) return { ...s, check: STATUS.METRIC };
    if (!rec.has(s.id)) return { ...s, check: STATUS.NONE };
    return { ...s, check: containsQuote(rec.get(s.id).text, s.quote) ? STATUS.FOUND : STATUS.NOT_FOUND };
  });
  const has = c => sources.some(s => s.check === c);
  const status = has(STATUS.NOT_FOUND)
    ? STATUS.NOT_FOUND
    : has(STATUS.FOUND)
      ? STATUS.FOUND
      : has(STATUS.METRIC)
        ? STATUS.METRIC
        : STATUS.NONE;
  const allowed = new Set(
    sources.flatMap(s => (met.has(s.id) ? [met.get(s.id).value] : rec.has(s.id) ? numbers(rec.get(s.id).text) : [])),
  );
  return {
    ...finding,
    sources,
    status,
    untracedNumbers: [...new Set(TEXT_FIELDS.flatMap(f => numbers(finding[f])))].filter(n => !allowed.has(n)),
  };
}

// A planted fact is "touched" when valid sources cover every group. Touched does not mean understood.
export const plantedTouched = (planted, checked) =>
  planted.map(p => ({
    id: p.id,
    fact: p.fact,
    touched: checked.some(f => {
      const ids = f.sources.filter(s => s.check === STATUS.FOUND || s.check === STATUS.METRIC).map(s => s.id);
      return p.groups.every(g => g.some(id => ids.includes(id)));
    }),
  }));
