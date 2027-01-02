#!/usr/bin/env bash
# audio_qc.sh — audio QC gate for the audio lab (bash + ffmpeg + python3 stdlib)
#
# Reports, per input file: duration, sample rate, channels, codec, peak
# (volumedetect max_volume), mean volume, EBU R128 integrated loudness +
# true peak, clipped-sample count, silence gaps (silencedetect), and a
# PASS/FAIL verdict against the targets below.
#
# Targets (defaults):
#   peak              <= -1.0 dBFS
#   integrated        -16 .. -12 LUFS (web)  |  -24 .. -22 LUFS (broadcast, --profile broadcast)
#   true peak         <= -1.0 dBFS
#   duration          > 0.5 s
#   clipped samples   == 0
#   max silence gap   <= --max-silence SECONDS (only checked when the flag is given)
#
# Usage:
#   audio_qc.sh [options] FILE [FILE ...]
#
# Options:
#   --profile web|broadcast   loudness target profile (default: web)
#   --max-silence SECONDS     fail if any silence gap is longer than this
#   --silence-noise THRESH    silencedetect noise floor, e.g. -35dB (default -35dB)
#   --silence-min SECONDS     silencedetect minimum gap length (default 0.5)
#   --lines-index CSV         also check per-line durations from lines_index.csv
#   --line-min SECONDS        minimum allowed line duration (with --lines-index)
#   --line-max SECONDS        maximum allowed line duration (with --lines-index)
#   -h, --help                show this help
#
# Exit codes: 0 = all files PASS, 1 = at least one FAIL, 2 = usage/runtime error.

set -u -o pipefail

readonly PROG="${0##*/}"
VERSION="1.0.0"

# ---- targets ---------------------------------------------------------------
PEAK_MAX="-1.0"          # dBFS
TP_MAX="-1.0"            # dBFS true peak
DUR_MIN="0.5"            # seconds
CLIP_MAX="0"
LUFS_MIN="-16"; LUFS_MAX="-12"   # web profile

# ---- options ---------------------------------------------------------------
PROFILE="web"
MAX_SILENCE=""
SIL_NOISE="-35dB"
SIL_MIN="0.5"
LINES_INDEX=""
LINE_MIN=""
LINE_MAX=""
FILES=()

usage() {
  awk 'NR==1{next} /^#/{sub(/^# ?/,""); print; next} {exit}' "$0"
}

die() { printf '%s: error: %s\n' "$PROG" "$*" >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --profile)       [ $# -ge 2 ] || die "--profile needs a value"; PROFILE="$2"; shift 2 ;;
    --max-silence)   [ $# -ge 2 ] || die "--max-silence needs a value"; MAX_SILENCE="$2"; shift 2 ;;
    --silence-noise) [ $# -ge 2 ] || die "--silence-noise needs a value"; SIL_NOISE="$2"; shift 2 ;;
    --silence-min)   [ $# -ge 2 ] || die "--silence-min needs a value"; SIL_MIN="$2"; shift 2 ;;
    --lines-index)   [ $# -ge 2 ] || die "--lines-index needs a value"; LINES_INDEX="$2"; shift 2 ;;
    --line-min)      [ $# -ge 2 ] || die "--line-min needs a value"; LINE_MIN="$2"; shift 2 ;;
    --line-max)      [ $# -ge 2 ] || die "--line-max needs a value"; LINE_MAX="$2"; shift 2 ;;
    -h|--help)       usage; exit 0 ;;
    --)              shift; while [ $# -gt 0 ]; do FILES+=("$1"); shift; done ;;
    -*)              die "unknown option: $1 (try --help)" ;;
    *)               FILES+=("$1"); shift ;;
  esac
done

case "$PROFILE" in
  web)       LUFS_MIN="-16"; LUFS_MAX="-12" ;;
  broadcast) LUFS_MIN="-24"; LUFS_MAX="-22" ;;
  *)         die "unknown profile '$PROFILE' (expected web or broadcast)" ;;
esac

[ ${#FILES[@]} -gt 0 ] || { usage >&2; die "no input files"; }
command -v ffmpeg  >/dev/null 2>&1 || die "ffmpeg not found in PATH"
command -v python3 >/dev/null 2>&1 || die "python3 not found in PATH"
[ -z "$LINES_INDEX" ] || [ -r "$LINES_INDEX" ] || die "cannot read lines index: $LINES_INDEX"

TMPDIR_QC="$(mktemp -d "${TMPDIR:-/tmp}/audio_qc.XXXXXX")" || die "mktemp failed"
trap 'rm -rf "$TMPDIR_QC"' EXIT

# ---- small helpers ---------------------------------------------------------
# awk numeric compare:  is_le A B  -> exit 0 if A <= B
is_le() { awk -v a="$1" -v b="$2" 'BEGIN{ exit !(a+0 <= b+0) }'; }
is_ge() { awk -v a="$1" -v b="$2" 'BEGIN{ exit !(a+0 >= b+0) }'; }
is_gt() { awk -v a="$1" -v b="$2" 'BEGIN{ exit !(a+0 >  b+0) }'; }
is_num() { case "$1" in ''|*[!0-9.eE+-]*) return 1 ;; *) return 0 ;; esac; }

TOTAL_FAIL=0
TOTAL_FILES=0
SUMMARY=""

# Count samples at/above full scale by streaming f32le PCM into python.
count_clipped() {
  local file="$1"
  ffmpeg -hide_banner -nostats -v error -i "$file" -vn -map 0:a:0 \
      -f f32le -acodec pcm_f32le - 2>/dev/null | python3 -c '
import sys, array
THR = 0.9999
count = 0
tail = b""
read = sys.stdin.buffer.read
while True:
    buf = read(1 << 18)
    if not buf:
        break
    buf = tail + buf
    cut = len(buf) - (len(buf) % 4)
    tail = buf[cut:]
    if cut == 0:
        continue
    a = array.array("f")
    a.frombytes(buf[:cut])
    if a and (max(a) >= THR or min(a) <= -THR):
        count += sum(1 for x in a if x >= THR or x <= -THR)
print(count)
' 2>/dev/null || echo "0"
}

# Per-line duration check on a lines_index.csv (flexible column names).
check_lines_index() {
  local csv="$1" lmin="$2" lmax="$3"
  python3 - "$csv" "$lmin" "$lmax" <<'PY'
import csv, sys

path, lmin, lmax = sys.argv[1], sys.argv[2], sys.argv[3]
lmin = float(lmin) if lmin else None
lmax = float(lmax) if lmax else None

def num(s):
    try:
        return float(str(s).strip())
    except Exception:
        return None

with open(path, newline="", encoding="utf-8-sig") as fh:
    sample = fh.read(4096)
    fh.seek(0)
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
    except Exception:
        dialect = csv.excel
    rows = list(csv.DictReader(fh, dialect=dialect))

if not rows:
    print("Lines index: no data rows -> FAIL")
    sys.exit(1)

cols = { (k or "").strip().lower(): k for k in rows[0].keys() }
def pick(names):
    for n in names:
        if n in cols:
            return cols[n]
    return None

c_dur = pick(["duration", "dur", "duration_s", "dur_s", "length", "length_s", "seconds", "sec"])
c_start = pick(["start", "start_s", "start_time", "starttime", "in", "begin", "offset"])
c_end = pick(["end", "end_s", "end_time", "endtime", "out", "stop"])
c_id = pick(["line_id", "id", "line", "name", "label"])

if c_dur is None and not (c_start and c_end):
    print("Lines index: need a duration column or start+end columns -> FAIL")
    sys.exit(1)

bad, total, count = [], 0.0, 0
for i, row in enumerate(rows, start=2):
    d = num(row.get(c_dur)) if c_dur else None
    if d is None and c_start and c_end:
        s, e = num(row.get(c_start)), num(row.get(c_end))
        if s is not None and e is not None:
            d = e - s
    if d is None:
        bad.append("row %d: unreadable duration" % i)
        continue
    count += 1
    total += d
    reasons = []
    if d <= 0:
        reasons.append("duration %.3fs <= 0" % d)
    if lmin is not None and d < lmin:
        reasons.append("duration %.3fs < min %.3fs" % (d, lmin))
    if lmax is not None and d > lmax:
        reasons.append("duration %.3fs > max %.3fs" % (d, lmax))
    if reasons:
        tag = (row.get(c_id) or ("row %d" % i)) if c_id else ("row %d" % i)
        bad.append("%s: %s" % (tag, "; ".join(reasons)))

print("Lines index: %d line(s), total %.3fs" % (count, total))
for b in bad:
    print("  FAIL %s" % b)
if bad:
    print("Lines index check: FAIL (%d problem line(s))" % len(bad))
    sys.exit(1)
print("Lines index check: PASS")
PY
}

# ---- per-file QC -----------------------------------------------------------
qc_file() {
  local file="$1"
  local base fails=0 report="" reasons=""

  if [ ! -r "$file" ]; then
    printf '\n=== %s ===\nFAIL: file not readable\n' "$file"
    TOTAL_FILES=$((TOTAL_FILES + 1)); TOTAL_FAIL=$((TOTAL_FAIL + 1)); return
  fi

  # 1. container/stream info (ffmpeg -i banner; ffprobe is not required)
  local info="$TMPDIR_QC/info.txt"
  ffmpeg -hide_banner -i "$file" -f null - 2>"$info" >/dev/null
  local aline duration_raw dur codec srate chdesc ch
  aline="$(grep -m1 -E '^ *Stream .*Audio:' "$info" | sed 's/^ *//')"
  duration_raw="$(grep -m1 -oE 'Duration: [0-9:.]+' "$info" | awk '{print $2}')"
  dur="$(awk -F'[:,]' 'BEGIN{}{print $1*3600 + $2*60 + $3}' <<<"${duration_raw:-0:0:0}")"
  is_num "$dur" || dur="0"
  codec="$(sed -E 's/.*Audio: ([^,]+).*/\1/' <<<"$aline" | sed -E 's/ \(.*//; s/^ +| +$//g')"
  srate="$(grep -oE '[0-9]+ Hz' <<<"$aline" | head -1 | awk '{print $1}')"
  chdesc="$(sed -E 's/.*Hz, ([^,]+).*/\1/' <<<"$aline")"
  case "$chdesc" in
    mono)   ch="1" ;;
    stereo) ch="2" ;;
    *" channels") ch="$(awk '{print $1}' <<<"$chdesc")" ;;
    5.1)    ch="6" ;;
    7.1)    ch="8" ;;
    *)      ch="?" ;;
  esac

  if [ -z "$aline" ]; then
    printf '\n=== %s ===\nFAIL: no audio stream found\n' "$file"
    TOTAL_FAIL=$((TOTAL_FAIL + 1)); return
  fi

  # 2. volumedetect -> peak / mean
  local vd="$TMPDIR_QC/vd.txt" peak mean
  ffmpeg -hide_banner -nostats -i "$file" -vn -map 0:a:0 -af volumedetect -f null - >/dev/null 2>"$vd"
  peak="$(grep -m1 -oE 'max_volume: [-0-9.]+' "$vd" | awk '{print $2}')"
  mean="$(grep -m1 -oE 'mean_volume: [-0-9.]+' "$vd" | awk '{print $2}')"
  [ -n "$peak" ] || peak="N/A"
  [ -n "$mean" ] || mean="N/A"

  # 3. ebur128 -> integrated loudness + true peak (take the summary block)
  local eb="$TMPDIR_QC/eb.txt" lufs tp lra
  ffmpeg -hide_banner -nostats -i "$file" -vn -map 0:a:0 -af ebur128=peak=true -f null - >/dev/null 2>"$eb"
  lufs="$(awk '/Integrated loudness:/{f=1} f && /I:/{print $2; exit}' "$eb")"
  tp="$(awk '/True peak:/{f=1} f && /Peak:/{print $2; exit}' "$eb")"
  lra="$(awk '/Loudness range:/{f=1} f && /LRA:/{print $2; exit}' "$eb")"
  [ -n "$lufs" ] || lufs="N/A"
  [ -n "$tp" ]   || tp="N/A"
  [ -n "$lra" ]  || lra="N/A"

  # 4. clipped samples
  local clipped
  clipped="$(count_clipped "$file")"
  is_num "$clipped" || clipped="0"

  # 5. silence detection
  local sd="$TMPDIR_QC/sd.txt" sil_count max_gap gaps
  ffmpeg -hide_banner -nostats -i "$file" -vn -map 0:a:0 \
      -af "silencedetect=noise=${SIL_NOISE}:d=${SIL_MIN}" -f null - >/dev/null 2>"$sd"
  gaps="$(grep -oE 'silence_duration: [0-9.]+' "$sd" | awk '{print $2}')"
  sil_count="$(printf '%s\n' "$gaps" | grep -c '[0-9]' || true)"
  max_gap="$(printf '%s\n' "$gaps" | awk 'BEGIN{m=0} {if($1+0>m)m=$1+0} END{printf "%.2f", m}')"
  [ -n "$max_gap" ] || max_gap="0.00"

  # ---- verdicts ----
  add_fail() { reasons="${reasons}  - ${1}"$'\n'; fails=$((fails + 1)); }

  if ! is_num "$dur" || ! is_gt "$dur" "$DUR_MIN"; then
    add_fail "duration ${dur}s <= ${DUR_MIN}s"
  fi
  if ! is_num "$peak" || ! is_le "$peak" "$PEAK_MAX"; then
    add_fail "peak ${peak} dBFS > ${PEAK_MAX} dBFS"
  fi
  if ! is_num "$tp" || ! is_le "$tp" "$TP_MAX"; then
    add_fail "true peak ${tp} dBFS > ${TP_MAX} dBFS"
  fi
  if ! is_num "$lufs" || ! is_ge "$lufs" "$LUFS_MIN" || ! is_le "$lufs" "$LUFS_MAX"; then
    add_fail "integrated ${lufs} LUFS outside ${LUFS_MIN}..${LUFS_MAX} LUFS (${PROFILE})"
  fi
  if ! is_le "$clipped" "$CLIP_MAX"; then
    add_fail "${clipped} clipped sample(s) (max ${CLIP_MAX})"
  fi
  if [ -n "$MAX_SILENCE" ] && is_gt "$max_gap" "$MAX_SILENCE"; then
    add_fail "silence gap ${max_gap}s > max ${MAX_SILENCE}s"
  fi

  addline() { report="${report}$1"$'\n'; }
  report=""
  addline "=== $file ==="
  addline "$(printf '  codec            : %s' "${codec:-unknown}")"
  addline "$(printf '  duration         : %.3f s' "$dur")"
  addline "$(printf '  sample rate      : %s Hz' "${srate:-?}")"
  addline "$(printf '  channels         : %s (%s)' "${ch:-?}" "${chdesc:-?}")"
  addline "$(printf '  peak (max)       : %s dBFS' "$peak")"
  addline "$(printf '  mean volume      : %s dB' "$mean")"
  addline "$(printf '  integrated       : %s LUFS (LRA %s LU)' "$lufs" "$lra")"
  addline "$(printf '  true peak        : %s dBFS' "$tp")"
  addline "$(printf '  clipped samples  : %s' "$clipped")"
  addline "$(printf '  silence gaps     : %s gap(s), longest %s s (floor %s, min len %ss)' \
            "$sil_count" "$max_gap" "$SIL_NOISE" "$SIL_MIN")"
  if [ "$fails" -eq 0 ]; then
    addline "  RESULT           : PASS (profile: ${PROFILE})"
  else
    addline "  RESULT           : FAIL (${fails} check(s), profile: ${PROFILE})"
    addline "${reasons%$'\n'}"
    TOTAL_FAIL=$((TOTAL_FAIL + 1))
  fi

  printf '\n%s\n' "$report"
  TOTAL_FILES=$((TOTAL_FILES + 1))
}

for f in "${FILES[@]}"; do
  qc_file "$f"
done

# ---- optional lines_index.csv check ---------------------------------------
LINES_FAIL=0
if [ -n "$LINES_INDEX" ]; then
  printf '\n=== lines index: %s ===\n' "$LINES_INDEX"
  if check_lines_index "$LINES_INDEX" "$LINE_MIN" "$LINE_MAX"; then
    :
  else
    LINES_FAIL=1
  fi
fi

# ---- summary ---------------------------------------------------------------
printf '\n=== summary ===\n'
printf 'files checked: %d, failed: %d, profile: %s\n' "$TOTAL_FILES" "$TOTAL_FAIL" "$PROFILE"
if [ "$LINES_FAIL" -ne 0 ]; then
  printf 'lines index: FAIL\n'
fi
if [ "$TOTAL_FAIL" -ne 0 ] || [ "$LINES_FAIL" -ne 0 ]; then
  printf 'OVERALL: FAIL\n'
  exit 1
fi
printf 'OVERALL: PASS\n'
exit 0
