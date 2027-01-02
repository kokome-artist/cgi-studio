#!/usr/bin/env node
/**
 * audio_lab_tests.mjs — standalone validator for the CGI Studio Audio Lab artifacts.
 * No dependencies. Node 18+ (ESM).
 *
 * Usage:
 *   node tests/audio_lab.mjs [ROOT]
 *   node /scratch/output/audio_lab_tests.mjs /scratch/output
 *
 * ROOT defaults to /scratch/output. Expected layout under ROOT:
 *   audio_lab.py
 *   VOICE_PROFILES.json        -> profiles with gender/style/pace/pitch
 *   audio_lab_example.json     -> { lines: [ { id, text, character } ] }
 *   audio_lab_samples/*.mp3|*.wav
 *
 * Missing artifacts are SKIPped, not failed. Exit code 1 if any check FAILs.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(process.argv[2] || "/scratch/output");

const results = [];
const record = (status, name, detail = "") => {
  results.push({ status, name, detail });
  const line = detail ? `${status}  ${name} — ${detail}` : `${status}  ${name}`;
  console.log(line);
};
const pass = (n, d) => record("PASS", n, d);
const fail = (n, d) => record("FAIL", n, d);
const skip = (n, d) => record("SKIP", n, d);

const exists = (p) => {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
};

const run = (cmd, args, opts = {}) =>
  spawnSync(cmd, args, { encoding: "utf8", timeout: 120000, ...opts });

// ---------------------------------------------------------------- tooling
function haveTool(cmd) {
  const r = run(cmd, ["-version"]);
  return !r.error && r.status !== null;
}

// ---------------------------------------------------------------- json
function loadJson(file) {
  const raw = fs.readFileSync(file, "utf8");
  return JSON.parse(raw);
}

/** Accepts an array, or an object with a `profiles`/`voices` array, or a keyed map. */
function normaliseList(value, keys = ["profiles", "voices", "items"]) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    for (const k of keys) if (Array.isArray(value[k])) return value[k];
    return Object.values(value).filter((v) => v && typeof v === "object");
  }
  return null;
}

const isFilled = (v) =>
  v !== undefined && v !== null && (typeof v === "number" ? Number.isFinite(v) : String(v).trim() !== "");

function checkProfiles() {
  const file = path.join(ROOT, "VOICE_PROFILES.json");
  if (!exists(file)) return skip("json: VOICE_PROFILES.json", "not found");

  let data;
  try {
    data = loadJson(file);
  } catch (e) {
    return fail("json: VOICE_PROFILES.json", `does not parse: ${e.message}`);
  }
  pass("json: VOICE_PROFILES.json parses");

  const list = normaliseList(data);
  if (!list || list.length === 0) {
    return fail("shape: VOICE_PROFILES.json", "no profiles found (expected array or {profiles:[...]})");
  }
  pass("shape: VOICE_PROFILES.json", `${list.length} profile(s)`);

  const required = ["gender", "style", "pace", "pitch"];
  const bad = [];
  list.forEach((p, i) => {
    const label = (p && (p.id || p.name)) || `#${i}`;
    const missing = required.filter((k) => !isFilled(p?.[k]));
    if (missing.length) bad.push(`${label} missing ${missing.join("/")}`);
  });
  if (bad.length) return fail("shape: profiles have gender/style/pace/pitch", bad.join("; "));
  pass("shape: profiles have gender/style/pace/pitch", `all ${list.length} ok`);
}

function checkExample() {
  const file = path.join(ROOT, "audio_lab_example.json");
  if (!exists(file)) return skip("json: audio_lab_example.json", "not found");

  let data;
  try {
    data = loadJson(file);
  } catch (e) {
    return fail("json: audio_lab_example.json", `does not parse: ${e.message}`);
  }
  pass("json: audio_lab_example.json parses");

  const lines = Array.isArray(data) ? data : data?.lines;
  if (!Array.isArray(lines) || lines.length === 0) {
    return fail("shape: audio_lab_example.json", "missing non-empty lines[]");
  }
  pass("shape: audio_lab_example.json", `${lines.length} line(s)`);

  const required = ["id", "text", "character"];
  const bad = [];
  lines.forEach((l, i) => {
    const label = (l && l.id) || `#${i}`;
    const missing = required.filter((k) => !isFilled(l?.[k]));
    if (missing.length) bad.push(`${label} missing ${missing.join("/")}`);
  });
  if (bad.length) return fail("shape: lines[] have id/text/character", bad.join("; "));
  pass("shape: lines[] have id/text/character", `all ${lines.length} ok`);
}

function checkOtherJson() {
  const known = new Set(["VOICE_PROFILES.json", "audio_lab_example.json"]);
  let names = [];
  try {
    names = fs.readdirSync(ROOT).filter((f) => f.toLowerCase().endsWith(".json") && !known.has(f));
  } catch {
    return;
  }
  if (names.length === 0) return skip("json: other *.json files", "none present");
  for (const f of names) {
    const file = path.join(ROOT, f);
    try {
      loadJson(file);
      pass(`json: ${f} parses`);
    } catch (e) {
      fail(`json: ${f} parses`, e.message);
    }
  }
}

// ---------------------------------------------------------------- python
function checkPython() {
  const src = path.join(ROOT, "audio_lab.py");
  if (!exists(src)) return skip("py: audio_lab.py present", "not found");
  pass("py: audio_lab.py present", `${fs.statSync(src).size} bytes`);

  if (!haveTool("python3")) return skip("py: compiles (py_compile)", "python3 not available");

  // Compile a copy in a temp dir so we never write __pycache__ into the repo/output.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "audio-lab-tests-"));
  const copy = path.join(tmp, "audio_lab.py");
  try {
    fs.copyFileSync(src, copy);
    const r = run("python3", ["-m", "py_compile", copy], { cwd: tmp });
    if (r.status === 0) pass("py: compiles (py_compile)");
    else fail("py: compiles (py_compile)", (r.stderr || r.stdout || "compiler error").trim().split("\n").slice(0, 3).join(" | "));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // --dry-run
  const d = run("python3", [path.basename(src), "--dry-run"], { cwd: ROOT });
  if (d.error) return fail("py: --dry-run exits 0", d.error.message);
  if (d.status === 0) {
    pass("py: --dry-run exits 0", `${(d.stdout || "").trim().split("\n").length} line(s) of output`);
  } else {
    const err = (d.stderr || d.stdout || "").trim().split("\n").slice(0, 3).join(" | ");
    fail("py: --dry-run exits 0", `exit ${d.status}${err ? `: ${err}` : ""}`);
  }
}

// ---------------------------------------------------------------- audio
function parseDuration(text) {
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function parsePeak(text) {
  const m = /max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/.exec(text);
  return m ? Number(m[1]) : null;
}

function checkAudio() {
  const dir = path.join(ROOT, "audio_lab_samples");
  if (!exists(dir)) return skip("audio: audio_lab_samples/", "not found");

  let files = [];
  try {
    files = fs
      .readdirSync(dir)
      .filter((f) => /\.(mp3|wav)$/i.test(f))
      .sort();
  } catch (e) {
    return fail("audio: audio_lab_samples/ readable", e.message);
  }
  if (files.length === 0) return skip("audio: samples", "no .mp3/.wav files in audio_lab_samples/");
  pass("audio: samples found", `${files.length} file(s)`);

  if (!haveTool("ffmpeg")) {
    return skip("audio: volumedetect checks", "ffmpeg not available");
  }

  for (const f of files) {
    const file = path.join(dir, f);
    const r = run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "volumedetect", "-f", "null", "-"]);
    const out = `${r.stderr || ""}\n${r.stdout || ""}`;

    const dur = parseDuration(out);
    if (dur === null) {
      fail(`audio: ${f} duration > 0.5s`, "could not read duration from ffmpeg");
    } else if (dur > 0.5) {
      pass(`audio: ${f} duration > 0.5s`, `${dur.toFixed(2)}s`);
    } else {
      fail(`audio: ${f} duration > 0.5s`, `${dur.toFixed(2)}s`);
    }

    const peak = parsePeak(out);
    if (peak === null) {
      fail(`audio: ${f} peak <= -1 dBFS`, "max_volume not reported");
    } else if (peak <= -1) {
      pass(`audio: ${f} peak <= -1 dBFS`, `${peak} dB`);
    } else {
      fail(`audio: ${f} peak <= -1 dBFS`, `${peak} dB (too hot)`);
    }
  }
}

// ---------------------------------------------------------------- main
console.log(`audio lab tests — root: ${ROOT}`);
if (!exists(ROOT)) {
  console.log(`FAIL  root directory exists — ${ROOT} not found`);
  console.log("\nSummary: 0 passed, 1 failed, 0 skipped");
  process.exit(1);
}
console.log("");

checkProfiles();
checkExample();
checkOtherJson();
checkPython();
checkAudio();

const passed = results.filter((r) => r.status === "PASS").length;
const failed = results.filter((r) => r.status === "FAIL").length;
const skipped = results.filter((r) => r.status === "SKIP").length;

console.log("");
console.log(`Summary: ${passed} passed, ${failed} failed, ${skipped} skipped`);
process.exit(failed > 0 ? 1 : 0);
