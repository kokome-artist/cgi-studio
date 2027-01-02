# TRAINING — the repo's feedback loop

Anyone can train an AI on this repo and make videos with it. This folder is how what they *learn*
gets pushed back into the repo automatically, so the next agent starts from a better place.

## The idea in one paragraph

An agent (or a person) clones the repo, reads `AGENTS.md`, `docs/CURRICULUM.md`, `docs/FILM_SCHOOL.md`,
makes a video, and notices something better — a key value, a fix, a recipe, a new look, a lesson.
It writes a **training record** (one JSON file), scores it with `scripts/score.mjs`, and pushes it:
`scripts/contribute.mjs` validates it, appends it to `training/records/`, regenerates
`training/INDEX.md`, and commits + pushes (or opens a PR when it has no push rights). A GitHub
Action re-checks every incoming record: if the score is below the bar the PR fails; if it passes it
merges into the index.

So the repo becomes a *learning log*: every improvement that survived the gate is training data for
the next model.

## The record

One JSON file in `training/records/` — see `TEMPLATE.json` and `schema.json`.

| field | what it is |
| --- | --- |
| `id` | `YYYY-MM-DD-slug`, unique |
| `title`, `summary` | one line each: what changed, why it is better |
| `author`, `model` | who / which model made it (a model fine-tuned on this repo says so) |
| `baseVersion` | the `CGI.version` it was built on |
| `changes[]` | `{file, kind: patch\|doc\|example\|test\|clip, description}` |
| `metrics` | `testsPassed/testsTotal`, `msPerFrameBefore/After`, `meanAbsDiff`, `qualityGates {clipHi, contrast, meanLuma}` |
| `evidence[]` | paths or URLs to the before/after PNG or the clip |
| `lesson` | 2–4 sentences the next agent should read first |

## Scoring — "is the training getting better?"

`scripts/score.mjs` turns a record into a 0–100 number and a gate:

- **tests (40 pts)** — `testsPassed / testsTotal`; the gate requires all of them.
- **quality (25 pts)** — from `metrics.qualityGain` (0..1) or derived from `qualityGates`
  (less clipping, higher contrast, a mean luma inside the daylight/night band).
- **speed (20 pts)** — `msPerFrameBefore` vs `After`; slower work is allowed but scores lower.
- **evidence (15 pts)** — at least one before/after image or clip.

Gate: **tests all passed, evidence present, summary + lesson written, score ≥ 60.**
Below that the contribution is rejected — the learning log only keeps what made the film better.

## Do it yourself

```bash
node scripts/score.mjs training/records/2027-01-02-v38-merge.json      # see the score
node scripts/contribute.mjs training/records/my-record.json           # validate + score + push
node scripts/contribute.mjs my-record.json --pr "feat(training): ..."  # open a PR instead
```

`contribute.mjs` never force-pushes and never rewrites a record that already exists with a different
content — it refuses and tells you to change the `id`.

## Where the data lands

- `training/records/*.json` — one per improvement (the raw training data).
- `training/INDEX.md` — the auto-generated table: id, date, title, author, model, score, files.
- `.github/workflows/training-ingest.yml` — the gate: validates the JSON against `schema.json`,
  runs the scorer, regenerates the index, fails a PR below the bar, comments the score on the PR.

## What a model trained on this repo should write back

Not only patches: **the lesson**. A record's `lesson` is what a fresh agent reads before it starts —
e.g. "the orbit camera always looks at y 1.15, so a hero at ch2Y 1.25 is cut at the top; rescale the
ch2Y track around the reveal height". That sentence is worth more than the diff.
