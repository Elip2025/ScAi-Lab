# ScAi Lab

A demo for preparing a Sprint Review with AI support. Each finding sits next to its source, and a person decides what goes into the brief.

**[Try it live](https://elpiro.design/work/scai/#demo)**

![ScAi Lab: a finding, its source and the buttons to accept, edit or reject it](docs/screenshot.png)

> The team and all sprint data are fictional. The findings are test content written by hand, not AI output. The prompts in this repository have not been run with a model yet.

## The problem

Preparing a Sprint Review means reading many tickets and comments. An AI summary can save time, but a wrong claim in it looks just like a right one. The person presenting needs to see where each claim comes from.

## Who it is for

Scrum Masters, Product Owners and teams who prepare Sprint Reviews.

## How it works

1. Pick one of three sprints and see what the team planned and finished.
2. Read the findings from four views: sprint progress, risks, team workload and process.
3. Compare each finding with its source, then accept, edit or reject it.
4. Take away a one-page brief with only what you kept.

In a real run, four AI agents would draft the findings and a coordinator would combine them. Here, hand-written content takes that place, and some of it is wrong on purpose.

## Key decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Code calculates every number | Language models can miscount | Each new number needs code |
| Every finding needs a source | The reader can check the claim | The check compares words, not meaning |
| No "verified" label and no confidence score | A matching quote does not prove a claim | The reader has to do more work |
| Nothing enters the brief until a person accepts or edits it | The person stays responsible for the result | It is slower than an automatic summary |
| Four separate views | Each has a narrow task and its own search phrases | More model calls, and I have not shown that it beats a single prompt |

## Limits

- It shows the review process. It does not show how well an AI model would do the task.
- A real quote can still support a wrong claim.
- Three short fictional sprints are simpler than real project data.
- I have no user data to report.

## What I would test next

Whether people notice the wrong findings when the source is beside them, and whether four views find more than one prompt does.

## How it relates to my thesis

ScAi was also the subject of my Master's thesis. This demo is a new build with fictional data. It contains no code, prompts, data or results from the thesis version. The [case study](https://elpiro.design/work/scai/) describes the background.

## Where to look in the code

| File | What it does |
| --- | --- |
| [`lib/metrics.mjs`](lib/metrics.mjs) | Calculates all sprint numbers |
| [`lib/evidence.mjs`](lib/evidence.mjs) | Checks quotes and flags numbers without a source |
| [`lib/retrieval.mjs`](lib/retrieval.mjs) | Finds the records for each view |
| [`lib/prompts.mjs`](lib/prompts.mjs) | Builds the prompts for a future model run |
| [`js/`](js) | The interface |

## Built with

Plain HTML, CSS and JavaScript, no framework and no dependencies. I built it with AI assistance (Claude Code): I set the problem, scope and limits, and reviewed the result.

## Run it

The page loads its data from files, so it needs a small local server. With Node.js 20 or newer and Python 3:

```sh
npm start
```

Then open <http://localhost:8000>. To run the checks:

```sh
npm test
```

The checks cover the calculations, the quote check, the prompts, the review decisions and the brief.

## Copyright

© 2026 Ellie Piroozi. All rights reserved. The code is here to read and review; please [ask me](https://elpiro.design/contact/) before reusing it. Fonts and icons keep their own licences, see [THIRD_PARTY.md](THIRD_PARTY.md).

---

Made by [Ellie Piroozi](https://elpiro.design). Looking for (AI) Product Manager, Product Owner, AI Enablement or Scrum Master roles. [LinkedIn](https://www.linkedin.com/in/elnaz-piroozi-elliep007)
