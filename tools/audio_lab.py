#!/usr/bin/env python3
"""audio_lab.py - build a multi-character dialogue track from a JSON script.

Pure stdlib (no pip installs). Takes a JSON script and produces:
  clips/<id>.wav      one TTS clip per line (via a configurable TTS command)
  timeline.json       per line: id, character, start, end, file, text
  captions.srt        SRT captions from the same timeline
  dialogue.wav        one assembled track (ffmpeg: adelay + amix, optional
                      background music / SFX / loudness normalisation)

Usage:
  python3 audio_lab.py script.json [--out-dir DIR] [--dry-run]
         [--tts-cmd "python3 /path/to/tts.py"] [--force]
         [--music FILE] [--music-gain -18] [--sfx FILE --sfx-at 1.0 --sfx-gain -6]
         [--loudnorm] [--sample-rate 48000] [--ffmpeg ffmpeg] [--est-cps 13]

--dry-run prints the plan (estimated clip durations and times) and calls no TTS.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import shlex
import subprocess
import sys
import wave
from pathlib import Path

DEFAULT_TTS_CMD = "python3 /scratch/skills/sarvam-speech/scripts/tts.py"
DEFAULT_GAP = 0.25          # seconds of silence after a line when gap_after is absent
DEFAULT_SAMPLE_RATE = 48000
DEFAULT_EST_CPS = 13.0      # characters per second used for --dry-run estimates
DEFAULTS = {"gender": "female", "style": "narration", "pace": 1.0, "pitch": 0.0, "speaker": None}

LANGS = {"hi": "hi-IN", "en": "en-IN", "bn": "bn-IN", "gu": "gu-IN", "kn": "kn-IN", "ml": "ml-IN",
         "mr": "mr-IN", "or": "od-IN", "od": "od-IN", "pa": "pa-IN", "ta": "ta-IN", "te": "te-IN"}


# ---------------------------------------------------------------- helpers
def die(msg: str, code: int = 2):
    print(f"audio_lab: {msg}", file=sys.stderr)
    raise SystemExit(code)


def lang_code(lang: str | None) -> str | None:
    """'hi' -> 'hi-IN'. Returns None for auto/empty."""
    if not lang or str(lang).lower() == "auto":
        return None
    lang = str(lang)
    if lang in LANGS.values():
        return lang
    return LANGS.get(lang.lower(), lang)


def slug(text: str) -> str:
    s = re.sub(r"[^\w-]+", "_", str(text)).strip("_")
    return s or "line"


def wav_duration(path: Path) -> float:
    """Duration in seconds from the WAV header (stdlib only)."""
    with wave.open(str(path), "rb") as w:
        rate = w.getframerate()
        return w.getnframes() / float(rate) if rate else 0.0


def probe_duration(path: Path, ffmpeg: str) -> float:
    """WAV header first; fall back to parsing `ffmpeg -i` for other formats."""
    try:
        return wav_duration(path)
    except Exception:
        pass
    proc = subprocess.run([ffmpeg, "-hide_banner", "-i", str(path)],
                          capture_output=True, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
    if not m:
        die(f"cannot read duration of {path}")
    h, mi, s = m.groups()
    return int(h) * 3600 + int(mi) * 60 + float(s)


def estimate_duration(text: str, pace: float, cps: float) -> float:
    n = len(re.sub(r"\s+", "", text))
    return max(0.6, n / max(cps, 0.1)) / max(pace, 0.1)


def srt_time(t: float) -> str:
    ms = int(round(max(0.0, t) * 1000))
    h, ms = divmod(ms, 3600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


# ---------------------------------------------------------------- script model
def load_script(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        die(f"cannot read script {path}: {exc}")
    if not isinstance(data, dict) or not isinstance(data.get("lines"), list) or not data["lines"]:
        die("script must be a JSON object with a non-empty 'lines' array")
    chars = data.get("characters") or {}
    if not isinstance(chars, dict):
        die("'characters' must be an object keyed by character name")
    return data


def resolve_lines(script: dict) -> list[dict]:
    """Merge character defaults with per-line overrides; assign ids."""
    chars = script.get("characters") or {}
    out, seen = [], set()
    for i, raw in enumerate(script["lines"], 1):
        if not isinstance(raw, dict) or not str(raw.get("text", "")).strip():
            die(f"line {i} has no text")
        char = str(raw.get("character") or "narrator")
        cdef = chars.get(char) or {}
        if chars and char not in chars:
            print(f"audio_lab: warning: character '{char}' not in 'characters'; using defaults",
                  file=sys.stderr)
        lid = slug(raw.get("id") or f"l{i}")
        base, n = lid, 2
        while lid in seen:
            lid = f"{base}_{n}"
            n += 1
        seen.add(lid)
        line = {
            "id": lid,
            "character": char,
            "text": str(raw["text"]).strip(),
            "gender": raw.get("gender") or cdef.get("gender") or DEFAULTS["gender"],
            "style": raw.get("style") or cdef.get("style") or DEFAULTS["style"],
            "speaker": raw.get("speaker") or cdef.get("speaker") or DEFAULTS["speaker"],
            "pace": float(raw.get("pace", cdef.get("pace", DEFAULTS["pace"]))),
            "pitch": float(raw.get("pitch", cdef.get("pitch", DEFAULTS["pitch"]))),
            "gap_after": float(raw.get("gap_after", cdef.get("gap_after", DEFAULT_GAP))),
            "start": raw.get("start"),
        }
        if line["start"] is not None:
            line["start"] = float(line["start"])
        out.append(line)
    return out


# ---------------------------------------------------------------- TTS
def tts_command(args, line: dict, text_file: Path, clips_dir: Path) -> list[str]:
    cmd = shlex.split(args.tts_cmd)
    cmd += [
        "--text-file", str(text_file),
        "--out-dir", str(clips_dir),
        "--name", line["id"],
        "--format", args.format,
        "--gender", line["gender"],
        "--style", line["style"],
        "--pace", f"{line['pace']:g}",
        "--pitch", f"{line['pitch']:g}",
    ]
    if line.get("speaker"):
        cmd += ["--speaker", line["speaker"]]
    if args.language:
        cmd += ["--language", args.language]
    return cmd


def make_clip(args, line: dict, clips_dir: Path, text_dir: Path) -> Path:
    """Run the TTS command for one line and return the clip path."""
    stem = line["id"]
    clip = clips_dir / f"{stem}.{args.format}"
    if clip.exists() and clip.stat().st_size > 0 and not args.force:
        return clip
    text_dir.mkdir(parents=True, exist_ok=True)
    clips_dir.mkdir(parents=True, exist_ok=True)
    text_file = text_dir / f"{stem}.txt"
    text_file.write_text(line["text"], encoding="utf-8")
    cmd = tts_command(args, line, text_file, clips_dir)
    print(f"  tts {line['id']} ({line['character']}): {' '.join(shlex.quote(c) for c in cmd)}",
          file=sys.stderr)
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        die(f"TTS failed for line '{line['id']}' (exit {proc.returncode}):\n"
            f"{(proc.stderr or proc.stdout or '').strip()[-800:]}")
    if not clip.exists():
        cands = sorted(clips_dir.glob(f"{stem}.*"))
        if not cands:
            die(f"TTS produced no file for line '{line['id']}' in {clips_dir}")
        clip = cands[0]
    if clip.stat().st_size == 0:
        die(f"TTS produced an empty file for line '{line['id']}': {clip}")
    return clip


# ---------------------------------------------------------------- timeline
def lay_out(lines: list[dict], durations: list[float]) -> tuple[list[dict], float]:
    """Assign start/end per line. A line's 'start' is an absolute anchor;
    otherwise it follows the previous line's end plus gap_after."""
    items, cursor, total = [], 0.0, 0.0
    for line, dur in zip(lines, durations):
        start = line["start"] if line["start"] is not None else cursor
        start = max(0.0, start)
        end = start + dur
        items.append({**line, "start": round(start, 3), "end": round(end, 3), "duration": round(dur, 3)})
        cursor = end + line["gap_after"]
        total = max(total, end)
    return items, round(total, 3)


# ---------------------------------------------------------------- assembly
def assemble(args, items: list[dict], total: float, out_wav: Path, music: dict | None,
             sfx: list[dict]) -> None:
    """ffmpeg: adelay each clip, amix them, optionally add music/SFX + loudnorm."""
    inputs, filters, labels = [], [], []
    idx = 0
    sr = args.sample_rate
    fmt = f"aresample={sr},aformat=sample_fmts=fltp:sample_rates={sr}:channel_layouts=stereo"

    for it in items:
        inputs += ["-i", str(it["file"])]
        ms = int(round(it["start"] * 1000))
        filters.append(f"[{idx}:a]{fmt},adelay={ms}|{ms}[a{idx}]")
        labels.append(f"[a{idx}]")
        idx += 1

    for ev in sfx:
        inputs += ["-i", str(ev["file"])]
        ms = int(round(max(0.0, ev["at"]) * 1000))
        filters.append(f"[{idx}:a]{fmt},volume={ev['gain_db']}dB,adelay={ms}|{ms}[s{idx}]")
        labels.append(f"[s{idx}]")
        idx += 1

    if len(labels) == 1:
        filters.append(f"{labels[0]}anull[mix]")
    else:
        filters.append(f"{''.join(labels)}amix=inputs={len(labels)}:duration=longest:normalize=0[mix]")

    final = "mix"
    if music:
        inputs += ["-stream_loop", "-1", "-i", str(music["file"])]
        filters.append(f"[{idx}:a]{fmt},volume={music['gain_db']}dB,atrim=0:{total:.3f},"
                       f"asetpts=PTS-STARTPTS[bg]")
        filters.append(f"[mix][bg]amix=inputs=2:duration=first:normalize=0[withbg]")
        final = "withbg"

    chain = f"[{final}]apad=whole_dur={total:.3f},atrim=0:{total:.3f}"
    if args.loudnorm:
        chain += ",loudnorm=I=-14:TP=-1.5:LRA=11"
    chain += "[out]"
    filters.append(chain)

    cmd = [args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", *inputs,
           "-filter_complex", ";".join(filters), "-map", "[out]",
           "-c:a", "pcm_s16le", "-ar", str(sr), str(out_wav)]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        die(f"ffmpeg failed:\n{(proc.stderr or proc.stdout).strip()[-1200:]}")


# ---------------------------------------------------------------- main
def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="Build a multi-character dialogue track from JSON.")
    ap.add_argument("script", help="dialogue script JSON")
    ap.add_argument("--out-dir", help="output folder (default: <script dir>/audio_lab_out)")
    ap.add_argument("--dry-run", action="store_true", help="print the plan, call no TTS, write nothing")
    ap.add_argument("--tts-cmd", default=DEFAULT_TTS_CMD,
                    help=f"TTS command prefix (default: {DEFAULT_TTS_CMD})")
    ap.add_argument("--format", default="wav", help="clip format passed to TTS (default wav)")
    ap.add_argument("--force", action="store_true", help="re-run TTS even if the clip exists")
    ap.add_argument("--music", help="background music file")
    ap.add_argument("--music-gain", type=float, default=-18.0, help="music gain in dB (default -18)")
    ap.add_argument("--sfx", action="append", default=[], help="SFX file (repeatable)")
    ap.add_argument("--sfx-at", type=float, default=0.0, help="SFX start time in seconds (default 0)")
    ap.add_argument("--sfx-gain", type=float, default=-6.0, help="SFX gain in dB (default -6)")
    ap.add_argument("--loudnorm", action="store_true", help="apply ffmpeg loudnorm I=-14")
    ap.add_argument("--sample-rate", type=int, default=DEFAULT_SAMPLE_RATE)
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--est-cps", type=float, default=DEFAULT_EST_CPS,
                    help="chars/second for dry-run estimates")
    ap.add_argument("--no-assemble", action="store_true", help="skip the final ffmpeg mix")
    return ap.parse_args(argv)


def main(argv=None) -> int:
    args = parse_args(argv)
    script_path = Path(args.script)
    script = load_script(script_path)
    out_dir = Path(args.out_dir) if args.out_dir else script_path.resolve().parent / "audio_lab_out"
    clips_dir, text_dir = out_dir / "clips", out_dir / "text"
    args.language = lang_code(script.get("language"))

    lines = resolve_lines(script)
    title = script.get("title") or script_path.stem

    music = None
    m_in = script.get("music")
    if isinstance(m_in, dict) and m_in.get("file"):
        music = {"file": m_in["file"], "gain_db": float(m_in.get("gain_db", args.music_gain))}
    if args.music:
        music = {"file": args.music, "gain_db": args.music_gain}
    if music and not Path(music["file"]).exists():
        die(f"music file not found: {music['file']}")

    sfx = []
    for s_in in (script.get("sfx") or []):
        if isinstance(s_in, dict) and s_in.get("file"):
            sfx.append({"file": s_in["file"], "at": float(s_in.get("at", 0.0)),
                        "gain_db": float(s_in.get("gain_db", args.sfx_gain))})
    for f in args.sfx:
        sfx.append({"file": f, "at": args.sfx_at, "gain_db": args.sfx_gain})
    for ev in sfx:
        if not Path(ev["file"]).exists():
            die(f"SFX file not found: {ev['file']}")
    args.loudnorm = bool(args.loudnorm) or bool(script.get("loudnorm"))

    # ---- plan / durations
    print(f"audio_lab: {title}  ({len(lines)} lines, language={args.language or 'auto'})")
    if args.dry_run:
        print(f"{'id':<10} {'character':<12} {'start':>7} {'end':>7} {'dur':>6}  voice")
        durations = [estimate_duration(l["text"], l["pace"], args.est_cps) for l in lines]
        items, total = lay_out(lines, durations)
        for it, src in zip(items, lines):
            voice = f"{it['gender']}/{it['style']} pace={it['pace']:g} pitch={it['pitch']:g}"
            if it["speaker"]:
                voice += f" speaker={it['speaker']}"
            anchor = " [anchored]" if src["start"] is not None else ""
            print(f"{it['id']:<10} {it['character']:<12} {it['start']:>7.2f} {it['end']:>7.2f} "
                  f"{it['duration']:>6.2f}  {voice}{anchor}")
        print(f"total (estimated): {total:.2f}s")
        print(f"would write: {out_dir}/timeline.json, {out_dir}/captions.srt, "
              f"{out_dir}/clips/*.{args.format}, {out_dir}/dialogue.wav")
        if music:
            print(f"music: {music['file']} at {music['gain_db']:g} dB")
        for ev in sfx:
            print(f"sfx: {ev['file']} at {ev['at']:.2f}s, {ev['gain_db']:g} dB")
        if args.loudnorm:
            print("loudnorm: I=-14")
        print("dry run: no TTS called, nothing written.")
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)
    durations, files = [], []
    for i, line in enumerate(lines, 1):
        print(f"[{i}/{len(lines)}] {line['id']} ({line['character']})", file=sys.stderr)
        clip = make_clip(args, line, clips_dir, text_dir)
        files.append(str(clip))
        durations.append(probe_duration(clip, args.ffmpeg))

    items, total = lay_out(lines, durations)
    for it, f in zip(items, files):
        it["file"] = f

    timeline = {
        "title": title,
        "language": args.language or "auto",
        "sample_rate": args.sample_rate,
        "total_duration": total,
        "lines": [{k: it[k] for k in ("id", "character", "start", "end", "file", "text")} for it in items],
    }
    (out_dir / "timeline.json").write_text(
        json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    srt = []
    for n, it in enumerate(items, 1):
        srt += [str(n), f"{srt_time(it['start'])} --> {srt_time(it['end'])}",
                f"[{it['character']}] {it['text']}", ""]
    (out_dir / "captions.srt").write_text("\n".join(srt), encoding="utf-8")

    if not args.no_assemble:
        out_wav = out_dir / "dialogue.wav"
        assemble(args, items, total, out_wav, music, sfx)
        print(f"assembled: {out_wav} ({total:.2f}s)")

    print(f"timeline: {out_dir / 'timeline.json'}")
    print(f"captions: {out_dir / 'captions.srt'}")
    print(f"clips:    {clips_dir} ({len(items)} files)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
