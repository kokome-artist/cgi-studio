#!/usr/bin/env node
// Score a training record (0-100) and decide the gate. See training/rubric.md.
// Usage: node scripts/score.mjs training/records/*.json
import fs from 'node:fs';

export function scoreRecord(r) {
  const m = r.metrics || {};
  const reasons = [];
  const total = +m.testsTotal || 0, passed = +m.testsPassed || 0;
  const tests = total > 0 ? Math.max(0, Math.min(1, passed / total)) : 1;
  if (total > 0 && passed < total) reasons.push(`tests ${passed}/${total}`);

  let quality = typeof m.qualityGain === 'number' ? Math.max(0, Math.min(1, m.qualityGain)) : 0.5;
  const g = m.qualityGates || {};
  if (typeof m.qualityGain !== 'number' && (g.clipHi !== undefined || g.contrast !== undefined || g.meanLuma !== undefined)) {
    let q = 0.5;
    if (g.clipHi !== undefined) q += g.clipHi < 0.02 ? 0.2 : -0.2;
    if (g.contrast !== undefined) q += (g.contrast >= 45 && g.contrast <= 70) ? 0.2 : -0.1;
    if (g.meanLuma !== undefined) q += (g.meanLuma >= 55 && g.meanLuma <= 110) ? 0.1 : -0.1;
    quality = Math.max(0, Math.min(1, q));
  }

  let speed = 0.5;
  const b = +m.msPerFrameBefore || 0, a = +m.msPerFrameAfter || 0;
  if (b > 0 && a > 0) speed = Math.max(0, Math.min(1, 0.5 + (b - a) / b * 0.5));

  const ev = Array.isArray(r.evidence) ? r.evidence.filter(Boolean).length : 0;
  const evidence = Math.min(1, ev / 2);

  const score = Math.round(40 * tests + 25 * quality + 20 * speed + 15 * evidence);
  if (ev < 1) reasons.push('no evidence');
  if (!r.summary || r.summary.length < 10) reasons.push('summary missing');
  if (!r.lesson || r.lesson.length < 20) reasons.push('lesson missing');
  const gate = reasons.length === 0 && score >= 60;
  return { score, gate, parts: { tests: +(40 * tests).toFixed(1), quality: +(25 * quality).toFixed(1), speed: +(20 * speed).toFixed(1), evidence: +(15 * evidence).toFixed(1) }, reasons };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('usage: node scripts/score.mjs <record.json> ...'); process.exit(2); }
  let bad = 0;
  for (const f of files) {
    try {
      const r = JSON.parse(fs.readFileSync(f, 'utf8'));
      const s = scoreRecord(r);
      console.log(`${s.gate ? 'PASS' : 'FAIL'}  ${String(s.score).padStart(3)}  ${r.id || f}  ${JSON.stringify(s.parts)}${s.reasons.length ? '  (' + s.reasons.join('; ') + ')' : ''}`);
      if (!s.gate) bad++;
    } catch (e) { console.log('ERROR', f, e.message); bad++; }
  }
  process.exit(bad ? 1 : 0);
}
