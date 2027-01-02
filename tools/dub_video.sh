#!/usr/bin/env bash
# dub_video.sh — dub a video from a lines.jsonl script.
#
#   TTS (sarvam-speech tts.py --lines) -> per-line durations -> timeline
#   -> mixed voice track (ffmpeg adelay + amix, optional ducking)
#   -> mux with video (c:v copy, aac 192k, -shortest) -> SRT -> optional loudnorm.
#
# Needs only bash, ffmpeg and python3 (stdlib). No repo changes, no installs.
#
# lines.jsonl rows: id, text, gender, style, speaker, language, pace,
# and optionally "start" (seconds) or "start_frame" (frame number at --fps).
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: dub_video.sh --video IN.mp4 --lines SCRIPT.jsonl [options]

Required
  --video PATH            Source video (mp4/mov/...). Video stream is copied.
  --lines PATH            JSONL/CSV script; rows: id, text, gender, style, speaker,
                          language, pace, optional start (s) or start_frame.

Timeline
  --gap SEC               Silence between sequential lines           (default 0.35)
  --offset SEC            Start time of the first line               (default 0)
  --fps N                 Frames per second for "start_frame" rows    (default 24)

TTS
  --tts-cmd "CMD"         TTS command (space-split; extra flags appended)
                          default: python3 /scratch/skills/sarvam-speech/scripts/tts.py
  --tts-format FMT        wav | mp3 | m4a | ogg                     (default wav)
  --clips-dir DIR         Where clips live/will be written  (default <work>/clips)
  --no-tts                Reuse clips already in --clips-dir; skip TTS

Mix / mux
  --duck MODE             volume | sidechain | none                 (default volume)
  --duck-volume V         Original-audio level for --duck volume      (default 0.25)
  --loudnorm              Single-pass loudnorm to --target LUFS on the voice track
  --target LUFS           Loudness target                           (default -14)
  --out PATH              Output video                (default <video>.dub.mp4)
  --srt PATH              Caption file               (default <out>.srt)

Misc
  --work DIR              Working directory          (default a fresh temp dir)
  --keep-work             Do not delete the temp work dir (clips, logs kept)
  --dry-run               Plan only: no TTS, no ffmpeg, no files written to
                          --out/--srt. Prints timings and the ffmpeg commands.
  -h, --help              This text
EOF
}

VIDEO="" LINES="" OUT="" SRT="" WORK="" CLIPS=""
GAP=0.35 OFFSET=0 FPS=24
TTS_CMD_STR="${TTS_CMD:-python3 /scratch/skills/sarvam-speech/scripts/tts.py}"
TTS_FORMAT="${TTS_FORMAT:-wav}"
NO_TTS=0 DRY=0 DUCK="volume" DUCK_VOL=0.25 LOUDNORM=0 TARGET=-14 KEEP=0

while [ $# -gt 0 ]; do
  case "$1" in
    --video)       VIDEO="$2"; shift 2;;
    --lines)       LINES="$2"; shift 2;;
    --out)         OUT="$2"; shift 2;;
    --srt)         SRT="$2"; shift 2;;
    --work)        WORK="$2"; shift 2;;
    --clips-dir)   CLIPS="$2"; shift 2;;
    --gap)         GAP="$2"; shift 2;;
    --offset)      OFFSET="$2"; shift 2;;
    --fps)         FPS="$2"; shift 2;;
    --tts-cmd)     TTS_CMD_STR="$2"; shift 2;;
    --tts-format)  TTS_FORMAT="$2"; shift 2;;
    --no-tts)      NO_TTS=1; shift;;
    --duck)        DUCK="$2"; shift 2;;
    --duck-volume) DUCK_VOL="$2"; shift 2;;
    --loudnorm)    LOUDNORM=1; shift;;
    --target)      TARGET="$2"; shift 2;;
    --keep-work)   KEEP=1; shift;;
    --dry-run)     DRY=1; shift;;
    -h|--help)     usage; exit 0;;
    *) echo "dub_video.sh: unknown option $1" >&2; usage >&2; exit 2;;
  esac
done

[ -n "$LINES" ] || { echo "dub_video.sh: --lines is required" >&2; usage >&2; exit 2; }
[ -n "$VIDEO" ] || { echo "dub_video.sh: --video is required" >&2; usage >&2; exit 2; }
[ -f "$LINES" ] || { echo "dub_video.sh: lines file not found: $LINES" >&2; exit 2; }
case "$DUCK" in volume|sidechain|none) ;; *) echo "dub_video.sh: --duck must be volume|sidechain|none" >&2; exit 2;; esac
case "$TTS_FORMAT" in wav|mp3|m4a|ogg) ;; *) echo "dub_video.sh: bad --tts-format" >&2; exit 2;; esac

if [ "$DRY" -eq 0 ] && [ ! -f "$VIDEO" ]; then
  echo "dub_video.sh: video not found: $VIDEO" >&2; exit 2
fi

# Defaults derived from the video path.
if [ -z "$OUT" ]; then
  vdir=$(dirname "$VIDEO"); vbase=$(basename "$VIDEO"); vstem="${vbase%.*}"
  OUT="$vdir/$vstem.dub.mp4"
fi
[ -n "$SRT" ] || SRT="${OUT%.*}.srt"

CLEAN=0
if [ -z "$WORK" ]; then
  WORK=$(mktemp -d "${TMPDIR:-/tmp}/dub.XXXXXX"); CLEAN=1
else
  mkdir -p "$WORK"
fi
[ -n "$CLIPS" ] || CLIPS="$WORK/clips"
mkdir -p "$CLIPS" "$(dirname "$OUT")" "$(dirname "$SRT")" 2>/dev/null || true

cleanup() { if [ "$CLEAN" -eq 1 ] && [ "$KEEP" -eq 0 ]; then rm -rf "$WORK"; fi; }
trap cleanup EXIT

# ---------------------------------------------------------------- python helper
cat > "$WORK/dub_helper.py" <<'PY'
import sys, os, re, json, wave, subprocess

def read_lines(path):
    txt = open(path, encoding="utf-8").read()
    if path.lower().endswith(".csv"):
        import csv, io
        return [dict(r) for r in csv.DictReader(io.StringIO(txt))]
    return [json.loads(l) for l in txt.splitlines() if l.strip()]

def clip_stem(n, row):
    rid = str(row.get("id") or row.get("name") or "line")
    return f"{n:02d}_" + re.sub(r"[^\w-]+", "_", rid).strip("_")

def duration(path):
    """Seconds from the WAV header, else from ffmpeg's Duration line. None if missing."""
    if not os.path.isfile(path):
        return None
    if path.lower().endswith(".wav"):
        try:
            with wave.open(path, "rb") as w:
                return w.getnframes() / float(w.getframerate())
        except Exception:
            pass
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", path],
                         capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", err)
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    return None

def srt_ts(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def cmd_parse(lines, clips, fmt, fps, out):
    rows = read_lines(lines)
    parsed = []
    for i, row in enumerate(rows, 1):          # numbering matches tts.py --lines
        text = str(row.get("text", "")).strip()
        if not text:
            continue
        start = None
        for k in ("start", "start_sec", "start_time", "time"):
            v = row.get(k)
            if v not in (None, ""):
                start = float(v); break
        if start is None:
            sf = row.get("start_frame")
            if sf not in (None, ""):
                start = float(sf) / float(fps)
        pace = float(row["pace"]) if row.get("pace") else 1.0
        # Rough duration estimate, used only by --dry-run when a clip is absent.
        est = max(0.8, max(len(text.split()) / 2.6, len(text) / 15.0) / pace)
        parsed.append({"n": i, "id": str(row.get("id", "")), "text": text,
                       "start": start, "est": round(est, 2),
                       "clip": os.path.join(clips, clip_stem(i, row) + "." + fmt)})
    json.dump(parsed, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"script: {len(parsed)} lines from {lines}")
    return parsed

def cmd_timeline(parsed_p, out_json, srt_p, filter_p, inputs_p,
                 gap, offset, duck, duck_vol, loudnorm, target,
                 has_audio, video, dry, vid_dur):
    flag = lambda v: str(v).strip().lower() in ("1", "true", "yes", "on")
    dry, loudnorm, has_audio = flag(dry), flag(loudnorm), flag(has_audio)
    parsed = json.load(open(parsed_p, encoding="utf-8"))
    if not parsed:
        sys.exit("dub_video.sh: no lines with text in the script")
    gap, offset = float(gap), float(offset)
    timeline, cursor, missing = [], 0.0, []
    for k, r in enumerate(parsed):
        d = duration(r["clip"])
        est = False
        if d is None:
            if dry:
                d = r["est"]; est = True
            else:
                missing.append(r["clip"]); continue
        start = r["start"] if r["start"] is not None else (offset if k == 0 else cursor + gap)
        start = round(start, 3); end = round(start + d, 3)
        timeline.append({"n": r["n"], "id": r["id"], "text": r["text"], "clip": r["clip"],
                         "start": start, "dur": round(d, 3), "end": end, "est": est})
        cursor = end
    if missing:
        sys.exit("dub_video.sh: missing clip(s):\n  " + "\n  ".join(missing) +
                 "\nRun the TTS step (drop --no-tts) or fix --clips-dir/--tts-format.")
    if not timeline:
        sys.exit("dub_video.sh: empty timeline")

    # ---- SRT (written for real runs; previewed for --dry-run)
    srt = []
    for i, t in enumerate(timeline, 1):
        srt.append(f"{i}\n{srt_ts(t['start'])} --> {srt_ts(t['end'])}\n{t['text']}\n")
    if dry:
        srt_preview = "\n".join(srt)
    else:
        open(srt_p, "w", encoding="utf-8").write("\n".join(srt))
        srt_preview = None

    # ---- ffmpeg filter graph
    inputs, parts, labels = [], [], []
    idx = 0
    use_bg = (duck in ("volume", "sidechain")) and has_audio
    if use_bg:
        inputs.append(video); idx = 1
    for k, t in enumerate(timeline):
        inputs.append(t["clip"])
        ms = int(round(t["start"] * 1000))
        parts.append(f"[{idx}:a]aresample=48000,aformat=sample_fmts=fltp:"
                     f"channel_layouts=stereo,adelay={ms}:all=1[v{k}]")
        labels.append(f"[v{k}]")
        idx += 1
    voice_mix = "".join(labels) + f"amix=inputs={len(labels)}:normalize=0:duration=longest"
    if use_bg and duck == "sidechain":
        parts.append("[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[bg]")
        parts.append(voice_mix + ",asplit=2[vsc][vmix]")
        parts.append("[bg][vsc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=250[bgd]")
        parts.append("[bgd][vmix]amix=inputs=2:normalize=0:duration=longest[voice]")
    elif use_bg and duck == "volume":
        parts.append("[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
                     f"volume={float(duck_vol)}[bg]")
        parts.append("".join(labels) + f"[bg]amix=inputs={len(labels) + 1}:normalize=0:"
                     "duration=longest[voice]")
    else:
        parts.append(voice_mix + "[voice]")
    if loudnorm:
        parts.append(f"[voice]loudnorm=I={target}:TP=-1.5:LRA=11[out]")
    else:
        parts.append("[voice]anull[out]")

    open(filter_p, "w", encoding="utf-8").write(";".join(parts))
    open(inputs_p, "w", encoding="utf-8").write("\n".join(inputs) + "\n")
    json.dump({"timeline": timeline, "video": video, "video_duration": vid_dur,
               "duck": duck if use_bg else "none", "loudnorm": bool(loudnorm),
               "total_end": timeline[-1]["end"]},
              open(out_json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # ---- human-readable plan
    print("\n  n  id            start     end      dur   note  text")
    print("  -- ------------  --------  --------  ----  ----  ----")
    for t in timeline:
        note = "EST" if t["est"] else ""
        print(f"  {t['n']:<2} {t['id'][:12]:<12}  {t['start']:8.2f}  {t['end']:8.2f}  "
              f"{t['dur']:5.2f}  {note:<4}  {t['text'][:44]}")
    total = timeline[-1]["end"]
    print(f"\ntimeline: {len(timeline)} lines, voice ends at {total:.2f}s")
    if vid_dur:
        try:
            vd = float(vid_dur)
            if total > vd + 0.05:
                print(f"warning: voice track runs {total - vd:.2f}s past the {vd:.2f}s video "
                      f"(-shortest trims the tail; tighten --gap or trim lines)")
            else:
                print(f"video: {vd:.2f}s — voice fits with {vd - total:.2f}s to spare")
        except ValueError:
            pass
    else:
        print("video: duration unknown (missing file) — not checked")
    if dry and srt_preview:
        print("\nSRT preview (not written):\n")
        print(srt_preview)

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "parse":
        cmd_parse(*sys.argv[2:7])
    elif cmd == "timeline":
        cmd_timeline(*sys.argv[2:17])
    else:
        sys.exit("unknown helper command " + cmd)
PY

# ---------------------------------------------------------------- probe video
probe_duration() {
  local f="$1"
  if command -v ffprobe >/dev/null 2>&1; then
    local d
    d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" 2>/dev/null || true)
    if [ -n "$d" ]; then printf '%.3f\n' "$d"; return 0; fi
  fi
  ffmpeg -hide_banner -i "$f" 2>&1 \
    | sed -n 's/.*Duration: \([0-9][0-9:.]*\).*/\1/p' | head -1 \
    | awk -F: '{ if (NF==3) printf "%.3f\n", $1*3600+$2*60+$3; else print "" }'
}
has_audio() { { ffmpeg -hide_banner -i "$1" 2>&1 || true; } | grep -q "Audio:"; }

VID_DUR=""
HAS_AUDIO=0
if [ -f "$VIDEO" ]; then
  VID_DUR=$(probe_duration "$VIDEO" || true)
  if has_audio "$VIDEO"; then HAS_AUDIO=1; fi
fi
if [ "$DUCK" != "none" ] && [ "$HAS_AUDIO" -eq 0 ]; then
  echo "note: video has no audio stream (or is missing) — ducking skipped, voice only"
fi

# ---------------------------------------------------------------- 1. parse script
echo "== 1. script =="
python3 "$WORK/dub_helper.py" parse "$LINES" "$CLIPS" "$TTS_FORMAT" "$FPS" "$WORK/parsed.json"

# ---------------------------------------------------------------- 2. TTS
if [ "$DRY" -eq 1 ]; then
  echo
  echo "== 2. TTS skipped (--dry-run) =="
elif [ "$NO_TTS" -eq 0 ]; then
  echo
  echo "== 2. TTS =="
  read -r -a TTS_ARR <<< "$TTS_CMD_STR"
  tries=0
  while :; do
    set +e
    "${TTS_ARR[@]}" --lines "$LINES" --out-dir "$CLIPS" --format "$TTS_FORMAT"
    rc=$?
    set -e
    [ "$rc" -eq 0 ] && break
    if [ "$rc" -eq 3 ]; then           # sarvam-speech: budget pause, rerun resumes
      tries=$((tries + 1))
      [ "$tries" -lt 40 ] || { echo "dub_video.sh: TTS still unfinished after $tries resumes" >&2; exit 3; }
      echo "-- TTS hit its time budget; resuming (round $tries) --"
      continue
    fi
    echo "dub_video.sh: TTS command failed (exit $rc): ${TTS_ARR[*]}" >&2
    exit "$rc"
  done
else
  echo
  echo "== 2. TTS skipped (--no-tts), using clips in $CLIPS =="
fi

# ---------------------------------------------------------------- 3. timeline + SRT + filter
echo
echo "== 3. timeline =="
SRT_ARG="$SRT"; [ "$DRY" -eq 1 ] && SRT_ARG="-"
python3 "$WORK/dub_helper.py" timeline \
  "$WORK/parsed.json" "$WORK/timeline.json" "$SRT_ARG" \
  "$WORK/mix_filter.txt" "$WORK/mix_inputs.txt" \
  "$GAP" "$OFFSET" "$DUCK" "$DUCK_VOL" "$LOUDNORM" "$TARGET" \
  "$HAS_AUDIO" "$VIDEO" "$DRY" "$VID_DUR"

if [ "$DRY" -eq 1 ]; then
  echo
  echo "== DRY RUN — no TTS, no ffmpeg, nothing written to --out/--srt =="
  echo "TTS would run: ${TTS_CMD_STR} --lines ${LINES} --out-dir ${CLIPS} --format ${TTS_FORMAT}"
  echo "clips: $(tr '\n' ' ' < "$WORK/mix_inputs.txt")"
  echo "mix filter: $(cat "$WORK/mix_filter.txt")"
  echo "mix: ffmpeg -y <inputs> -filter_complex <above> -map '[out]' -c:a pcm_s16le -ar 48000 voice.wav"
  echo "mux: ffmpeg -y -i ${VIDEO} -i voice.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest ${OUT}"
  echo "srt: ${SRT}"
  exit 0
fi

# ---------------------------------------------------------------- 4. mix voice track
echo
echo "== 4. mix =="
mapfile -t MIX_IN < "$WORK/mix_inputs.txt"
mix_args=()
for f in "${MIX_IN[@]}"; do mix_args+=(-i "$f"); done
FILTER=$(cat "$WORK/mix_filter.txt")
ffmpeg -y -hide_banner -loglevel error "${mix_args[@]}" \
  -filter_complex "$FILTER" -map "[out]" -c:a pcm_s16le -ar 48000 "$WORK/voice.wav"
[ -s "$WORK/voice.wav" ] || { echo "dub_video.sh: mix produced no audio" >&2; exit 1; }
echo "voice track: $WORK/voice.wav ($(python3 -c 'import wave,sys;w=wave.open(sys.argv[1]);print(round(w.getnframes()/w.getframerate(),2))' "$WORK/voice.wav")s)"

# ---------------------------------------------------------------- 5. mux
echo
echo "== 5. mux =="
ffmpeg -y -hide_banner -loglevel error -i "$VIDEO" -i "$WORK/voice.wav" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest \
  -movflags +faststart "$OUT"
[ -s "$OUT" ] || { echo "dub_video.sh: mux failed, no output" >&2; exit 1; }

# ---------------------------------------------------------------- 6. report
echo
echo "== done =="
echo "video: $OUT ($(probe_duration "$OUT")s)"
echo "srt:   $SRT"
echo "lines: $(python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))["timeline"]))' "$WORK/timeline.json")"
echo "duck:  $([ "$HAS_AUDIO" -eq 1 ] && echo "$DUCK" || echo none)  loudnorm: $([ "$LOUDNORM" -eq 1 ] && echo "${TARGET} LUFS" || echo off)"
if [ "$CLEAN" -eq 1 ] && [ "$KEEP" -eq 1 ]; then echo "work:  $WORK"; fi
