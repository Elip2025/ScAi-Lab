import { h, button, tip } from '../dom.js';

export function guideView(ctx) {
  const step = (title, text) => h('li', {}, h('b', {}, title), ' ', text);
  const who = (label, text) =>
    h('li', {}, h('span', { class: `who who-${label.toLowerCase()}` }, label), h('span', {}, text));
  return h(
    'div',
    { class: 'guide' },
    h('h3', { 'data-focus': true, tabindex: -1 }, 'How it works, in one minute'),
    h(
      'p',
      { class: 'guide-p' },
      'A Scrum team works in short rounds called sprints. At the end, the team and its stakeholders look at the result together. That meeting is the Sprint Review, and someone has to prepare it.',
    ),
    h(
      'div',
      { class: 'g-grid' },
      h(
        'ol',
        { class: 'g-steps' },
        step('Sprint.', 'Look at what the team planned and finished.'),
        step('Findings.', 'See what four AI agents drafted from the same records.'),
        step('Review.', 'Read each finding next to its source. Accept, edit or reject it.'),
        step('Brief.', 'Take away one page with only what you kept.'),
      ),
      h(
        'div',
        { class: 'g-box' },
        h(
          'p',
          { class: 'g-h' },
          'Who does what',
          tip(
            'an AI agent',
            'Here, an agent is one request to an AI model with its own task. The agents do not talk to each other, remember or learn.',
          ),
        ),
        h(
          'ul',
          { class: 'whos' },
          who('Code', 'counts everything and checks if quotes exist.'),
          who('AI', 'drafts the findings.'),
          who('You', 'decide what is right and what goes in.'),
        ),
      ),
    ),
    h(
      'div',
      { class: 'next-row' },
      h(
        'p',
        { class: 'small-note' },
        'The findings are test content written by hand, and some are wrong on purpose. See if you catch them.',
      ),
      button('Start with a sprint', () => ctx.go('sprint'), { kind: 'btn-primary', iconAfter: 'arrow' }),
    ),
  );
}
