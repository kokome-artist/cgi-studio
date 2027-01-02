# The rubric — is the training getting better?

Every record is scored 0–100 by `scripts/score.mjs`. A contribution enters the training log only if
it passes the gate.

| part | points | how it is earned |
| --- | --- | --- |
| tests | 40 | `testsPassed / testsTotal` from `node tests/run.js`. The gate needs **all** of them. |
| quality | 25 | `metrics.qualityGain` (0..1, your own honest estimate backed by the frames) — or derived from `qualityGates`: less clipping (`clipHi` < 0.02), contrast 45–70, mean luma 70–110 (day) / 55–95 (night). |
| speed | 20 | `msPerFrameBefore` vs `msPerFrameAfter`: faster scores high, slower still passes but loses points. |
| evidence | 15 | at least one before/after PNG or a clip in `evidence[]`. |

**Gate (all required):** `testsPassed === testsTotal`, `evidence.length >= 1`, `summary` and `lesson`
written, **score ≥ 60**.

Rejected records are not an insult — they mean the change did not demonstrably make the film better.
Write the lesson anyway and open an issue.

## What counts as a real improvement

- a new key / method / look that survives `tests/run.js` and shows up in a before/after frame,
- a fix that makes a frame more realistic (measured, not vibes): clipping down, contrast up, a
  shadow that now reads, a texture that no longer tiles,
- a doc or lesson that removes a trap another agent would hit,
- a faster path with the same image (mean abs diff 0, fewer ms/frame),
- a clip: a beat sheet + look + sound that renders clean and passes `qa_*.sh`.
