// The shape of every model answer. outputSchema() asks the provider for it, parseOutput() checks it again.
export const AGENT_STEPS = ['sprint_analyst', 'risk_detector', 'team_dynamics', 'process_advisor'];
export const STEPS = [...AGENT_STEPS, 'coordinator', 'single'];

export const KINDS = {
  sprint_analyst: ['goal', 'progress', 'scope'],
  risk_detector: ['blocker', 'dependency', 'risk'],
  team_dynamics: ['workload', 'handover', 'ownership'],
  process_advisor: ['follow_up', 'decision', 'practice'],
};
KINDS.single = AGENT_STEPS.flatMap(s => KINDS[s]);

export const MAX_FINDINGS = { sprint_analyst: 4, risk_detector: 4, team_dynamics: 3, process_advisor: 4, single: 12 };
export const MAX_QUESTIONS = 4;

const requireStep = step => {
  if (!STEPS.includes(step)) throw new Error(`Unknown step: ${step}`);
};

// --- JSON Schema for the provider. List lengths are checked in parseOutput instead. ---
const str = { type: 'string' };
const strOrNull = { type: ['string', 'null'] };
const list = items => ({ type: 'array', items });
const obj = properties => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export function outputSchema(step) {
  requireStep(step);
  if (step === 'coordinator') {
    const note = obj({ findingIds: list(str), note: str });
    return obj({ summary: str, overlaps: list(note), tensions: list(note), questions: list(str), limits: list(str) });
  }
  const finding = obj({
    kind: { type: 'string', enum: KINDS[step] },
    title: str,
    observation: str,
    interpretation: str,
    suggestion: strOrNull,
    sources: list(obj({ id: str, quote: strOrNull })),
  });
  const agent = { findings: list(finding), missing: list(str) };
  return obj(step === 'single' ? { ...agent, summary: str, questions: list(str), limits: list(str) } : agent);
}

// --- Our own check. It drops unknown fields and throws on anything else, it never repairs. ---
const fail = (where, what) => {
  throw new Error(`${where}: ${what}`);
};
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v, where) => (typeof v === 'string' && v.trim() ? v : fail(where, 'expected text'));
const textOrNull = (v, where) => (v === null ? null : text(v, where));
const array = (v, where, read, max = Infinity) => {
  if (!Array.isArray(v)) fail(where, 'expected a list');
  if (v.length > max) fail(where, `expected at most ${max}, got ${v.length}`);
  return v.map((item, n) => read(item, `${where}[${n}]`));
};
const object = (v, where) => (isObject(v) ? v : fail(where, 'expected an object'));

const source = (v, w) => {
  object(v, w);
  return { id: text(v.id, `${w}.id`), quote: textOrNull(v.quote, `${w}.quote`) };
};

const finding = step => (v, w) => {
  object(v, w);
  if (!KINDS[step].includes(v.kind)) fail(`${w}.kind`, `not allowed for ${step}`);
  return {
    kind: v.kind,
    title: text(v.title, `${w}.title`),
    observation: text(v.observation, `${w}.observation`),
    interpretation: text(v.interpretation, `${w}.interpretation`),
    suggestion: textOrNull(v.suggestion, `${w}.suggestion`),
    // An empty list is a valid shape. checkFinding then reports "no valid source".
    sources: array(v.sources, `${w}.sources`, source),
  };
};

// findingIds: the IDs the coordinator was given. It may not refer to any other.
export function parseOutput(step, json, { findingIds = [] } = {}) {
  requireStep(step);
  let data = json;
  if (typeof json === 'string') {
    try {
      data = JSON.parse(json);
    } catch {
      fail(step, 'not valid JSON');
    }
  }
  object(data, step);

  if (step === 'coordinator') {
    const known = new Set(findingIds);
    const id = (v, w) => (known.has(v) ? v : fail(w, 'unknown finding ID'));
    const note = (v, w) => {
      object(v, w);
      const ids = array(v.findingIds, `${w}.findingIds`, id);
      if (!ids.length) fail(`${w}.findingIds`, 'expected at least one');
      return { findingIds: ids, note: text(v.note, `${w}.note`) };
    };
    return {
      summary: text(data.summary, 'summary'),
      overlaps: array(data.overlaps, 'overlaps', note),
      tensions: array(data.tensions, 'tensions', note),
      questions: array(data.questions, 'questions', text, MAX_QUESTIONS),
      limits: array(data.limits, 'limits', text),
    };
  }

  const out = {
    findings: array(data.findings, 'findings', finding(step), MAX_FINDINGS[step]),
    missing: array(data.missing, 'missing', text),
  };
  if (step !== 'single') return out;
  return {
    ...out,
    summary: text(data.summary, 'summary'),
    questions: array(data.questions, 'questions', text),
    limits: array(data.limits, 'limits', text),
  };
}

// Code gives findings their IDs, the model does not.
export const withIds = (step, findings) => findings.map((f, n) => ({ ...f, id: `${step}-${n + 1}` }));
