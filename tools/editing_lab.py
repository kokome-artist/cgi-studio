#!/usr/bin/env python3
"""editing_lab — the ExtraOrdinary-style news Short, as a pipeline.

A Short of this format is four layers stacked in 9:16:
    host (top, talking head, gaming chair, mic)
    footage (bottom, the news clip, cropped to fill)
    a caption sticker on the seam (white rounded box, bold black text, one emoji)
    a voice line per beat, acted by tools/emotion_engine.py, plus an sfx hit per beat

This module takes a JSON script and produces a render plan, an .ass caption file, the
acted voice lines, and the ffmpeg command that renders the mp4.

    python3 tools/editing_lab.py demo -o script.json
    python3 tools/editing_lab.py plan  script.json -o plan.json
    python3 tools/editing_lab.py check script.json
    python3 tools/editing_lab.py ass   plan.json -o captions.ass
    python3 tools/editing_lab.py voice plan.json --voices lines/ --out acted/
    python3 tools/editing_lab.py render plan.json --host host.mp4 --footage clips/ --out short.mp4

script.json
{
  "title": "Sheikh Hasina denied entry to Bangladesh",
  "category": "geopolitics",
  "beats": [
    {"text": "Bangladesh ne Sheikh Hasina ko ghar jaane se rok diya.", "emotion": "hype",
     "caption": "What ? 😂", "meme": "67", "sfx": "whoosh", "footage": "clip1.mp4"}
  ]
}
Only `text` is required per beat; everything else is filled by the rules below.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAB_DIR = os.path.join(HERE, "lab")
W, H = 1080, 1920
HOST_H = 900            # top band: the host
FOOT_H = 900            # bottom band: the footage
BAND = H - HOST_H - FOOT_H   # the 120 px seam the caption sticker sits on
HOST_BAND = HOST_H + BAND    # host is cropped to 1020 so the two bands fill 1920
WPS = 3.2               # words per second, fast Hinglish delivery
MIN_BEAT, MAX_BEAT = 1.2, 12.0
TARGET_TOTAL = (35, 58)  # seconds — the format's sweet spot

EMOJI = re.compile("[" "\U0001F000-\U0001FAFF" "\u2600-\u27BF" "\uFE0F" "]+", flags=re.UNICODE)

ROLE_HINT = {
    "hook": ["emotion", "hype"],
    "context": ["emotion", "newsread"],
    "twist": ["emotion", "mock"],
    "punch": ["emotion", "deadpan"],
}

SFX_BY_ROLE = {"hook": "whoosh", "context": "shimmer", "twist": "subDrop", "punch": "boom"}
# the 21 generator ids in sfx-engine.js — an sfx outside this set falls back to the role default
SFX_IDS = {"bell", "boom", "drumHit", "explosion", "footsteps", "glassBreak", "heartbeat",
           "metalClash", "metalHit", "metalRing", "powerUp", "rain", "riser", "shimmer",
           "subDrop", "swing", "thud", "thunder", "whoosh", "wind", "zap"}
SFX_ALIAS = {"pop": "boom", "tick": "shimmer", "record": "subDrop", "riser": "riser"}


# ---------------------------------------------------------------- script -> plan
def words(text):
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def beat_seconds(text, emotion=None, speed=1.0):
    base = words(text) / (WPS * speed)
    return max(MIN_BEAT, min(MAX_BEAT, base))


def load_bank(name):
    path = os.path.join(LAB_DIR, name)
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def meme_lookup(key):
    bank = load_bank("meme_bank.json")
    if isinstance(bank, dict):
        bank = bank.get("memes", bank)
    if isinstance(bank, dict):
        return bank.get(key) or bank.get(str(key).lower())
    for m in bank or []:
        if isinstance(m, dict) and m.get("id") == key:
            return m
    return None


def _sfx(name, role):
    name = SFX_ALIAS.get(name, name)
    return name if name in SFX_IDS else SFX_BY_ROLE.get(role, "whoosh")


def plan(script):
    """Script dict -> render plan with absolute times, roles, captions, sfx, memes."""
    beats = script.get("beats") or []
    if not beats:
        raise SystemExit("script has no beats")
    out, t = [], 0.0
    n = len(beats)
    for i, b in enumerate(beats):
        text = (b.get("text") or "").strip()
        if not text:
            continue
        role = b.get("role") or ("hook" if i == 0 else ("punch" if i == n - 1 else "context"))
        emo = b.get("emotion") or ROLE_HINT.get(role, ["emotion", "newsread"])[1]
        dur = round(float(b.get("seconds") or beat_seconds(text, emo, script.get("speed", 1.0))), 2)
        gap = float(b.get("gap", 0.18))
        cap = b.get("caption")
        if cap is None:
            cap = "" if role == "context" else text.split(".")[0][:28]
        out.append({
            "i": len(out), "role": role, "start": round(t, 2), "end": round(t + dur, 2),
            "seconds": dur, "text": text, "emotion": emo,
            "intensity": float(b.get("intensity", 1.0)),
            "arc": b.get("arc"),
            "caption": cap, "caption_plain": EMOJI.sub("", cap or "").strip(),
            "meme": b.get("meme"), "sfx": _sfx(b.get("sfx"), role),
            "footage": b.get("footage"), "line": b.get("line"),
        })
        t += dur + gap
    total = round(out[-1]["end"], 2) if out else 0.0
    return {
        "title": script.get("title", ""), "category": script.get("category", "news"),
        "size": [W, H], "fps": int(script.get("fps", 30)),
        "host_h": HOST_H, "foot_h": FOOT_H, "band": BAND,
        "total": total, "beats": out,
    }


def check(p):
    """Lint a plan against what the format needs. Returns a list of problems."""
    bad = []
    if not p["beats"]:
        return ["no beats"]
    total = p["total"]
    if total < TARGET_TOTAL[0]:
        bad.append("too short: %.1fs (aim %d-%ds)" % (total, TARGET_TOTAL[0], TARGET_TOTAL[1]))
    if total > TARGET_TOTAL[1]:
        bad.append("too long: %.1fs (aim %d-%ds)" % (total, TARGET_TOTAL[0], TARGET_TOTAL[1]))
    if p["beats"][0]["role"] != "hook":
        bad.append("beat 0 must be the hook")
    if p["beats"][0]["seconds"] > 3.5:
        bad.append("hook runs %.1fs — the claim must land inside 3.5s" % p["beats"][0]["seconds"])
    if p["beats"][-1]["role"] != "punch":
        bad.append("last beat must be the punch / question")
    if not any(b.get("meme") for b in p["beats"]):
        bad.append("no meme cutaway anywhere — every story needs one")
    for b in p["beats"]:
        if b["seconds"] > 9:
            bad.append("beat %d runs %.1fs — cut it, a Short beat is 3-6s" % (b["i"], b["seconds"]))
        if len(b["text"].split()) > 34:
            bad.append("beat %d has %d words — 12-25 is one breath" % (b["i"], len(b["text"].split())))
    return bad


# ---------------------------------------------------------------- captions (.ass)
ASS_HEAD = """[Script Info]
ScriptType: v4.00+
PlayResX: %d
PlayResY: %d
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sticker,Arial Black,78,&H00000000,&H000000FF,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,26,0,5,60,60,0,1
Style: Hook,Arial Black,84,&H00000000,&H000000FF,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,30,0,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def _ts(t):
    h = int(t // 3600)
    m = int(t % 3600 // 60)
    s = t % 60
    return "%d:%02d:%05.2f" % (h, m, s)


def ass(p, path):
    """Caption stickers on the seam between host and footage (y = HOST_H + BAND/2)."""
    y = HOST_H + BAND // 2 - 4
    lines = [ASS_HEAD % (W, H)]
    for b in p["beats"]:
        text = (b.get("caption_plain") or "").replace("\n", " ")
        if not text:
            continue
        style = "Hook" if b["role"] == "hook" else "Sticker"
        lines.append("Dialogue: 0,%s,%s,%s,,0,0,0,,{\\an5\\pos(%d,%d)}%s"
                     % (_ts(b["start"]), _ts(b["end"]), style, W // 2, y, text))
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    return path


# ---------------------------------------------------------------- voice
def voice(p, voices_dir, out_dir, engine=None):
    """Act every beat's TTS line with the emotion engine (--arc / --intensity honoured)."""
    engine = engine or os.path.join(HERE, "emotion_engine.py")
    os.makedirs(out_dir, exist_ok=True)
    done = []
    for b in p["beats"]:
        src = os.path.join(voices_dir, b.get("line") or ("beat%02d.wav" % b["i"]))
        if not os.path.exists(src):
            done.append({"i": b["i"], "skipped": "no source %s" % os.path.basename(src)})
            continue
        dst = os.path.join(out_dir, "beat%02d.wav" % b["i"])
        cmd = [sys.executable, engine, src, "-e", b["emotion"], "-i", str(b.get("intensity", 1.0)),
               "-o", dst]
        if b.get("arc"):
            cmd += ["--arc", b["arc"]]
        r = subprocess.run(cmd, capture_output=True, text=True)
        done.append({"i": b["i"], "ok": r.returncode == 0, "out": dst,
                     "err": (r.stderr or "").strip()[-200:] if r.returncode else ""})
    return done


# ---------------------------------------------------------------- render
def segment_cmd(b, host, clip, out, fps=30):
    """One beat: host band (top) over footage band (bottom), 1080x1920."""
    return ["ffmpeg", "-y", "-loglevel", "error",
            "-ss", str(b["start"]), "-t", str(b["seconds"] + 0.2), "-i", host,
            "-t", str(round(b["seconds"] + 0.5, 2)), "-i", clip,
            "-filter_complex",
            "[0:v]crop=iw:ih*%d/1080:0:0,scale=%d:%d,setsar=1,fps=%d,setpts=PTS-STARTPTS[h];"
            "[1:v]scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,setsar=1,fps=%d,"
            "tpad=stop_mode=clone:stop_duration=%s,trim=duration=%s,setpts=PTS-STARTPTS[f];"
            "[h][f]vstack=inputs=2[v]"
            % (HOST_BAND, W, HOST_BAND, fps, W, FOOT_H, W, FOOT_H, fps,
               b["seconds"], b["seconds"]),
            "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(fps), out]


def render(p, host, footage_dir, audio, out, ass_file=None, workdir=None):
    """Render beat by beat, concat, then burn captions and mux the voice.

    Rendering one beat per pass keeps memory flat: a single concat filtergraph over a
    40 s 1080x1920 timeline needs gigabytes and dies in a small container.
    """
    fps = p["fps"]
    workdir = workdir or os.path.join(os.path.dirname(os.path.abspath(out)), "_lab_seg")
    os.makedirs(workdir, exist_ok=True)
    segs = []
    for b in p["beats"]:
        clip = b.get("footage")
        if clip and not os.path.isabs(clip):
            clip = os.path.join(footage_dir or ".", clip)
        if not clip or not os.path.exists(clip):
            clip = host
        seg = os.path.join(workdir, "seg%02d.mp4" % b["i"])
        r = subprocess.run(segment_cmd(b, host, clip, seg, fps), capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit("segment %d failed:\n%s" % (b["i"], (r.stderr or "")[-800:]))
        segs.append(seg)
    listing = os.path.join(workdir, "list.txt")
    with open(listing, "w", encoding="utf-8") as fh:
        for seg in segs:
            fh.write("file '%s'\n" % os.path.abspath(seg))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listing]
    if audio:
        cmd += ["-i", audio]
    if ass_file:
        # fps before ass: with the filter alone on a concat input the h264 decoder errors out
        # and the file truncates (24 s of 39 s); with fps first it is exact.
        cmd += ["-vf", "fps=%d,ass=%s" % (fps, os.path.abspath(ass_file))]
    cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
    if audio:
        cmd += ["-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += ["-movflags", "+faststart", out]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("final pass failed:\n" + (r.stderr or "")[-800:])
    return out


# ---------------------------------------------------------------- demo script
DEMO = {
    "title": "Sheikh Hasina denied entry to Bangladesh",
    "category": "geopolitics",
    "beats": [
        {"text": "Bangladesh ne Sheikh Hasina ko ghar jaane se rok diya.",
         "role": "hook", "emotion": "hype", "caption": "What ? 😂", "meme": "67", "sfx": "whoosh"},
        {"text": "Interim government ka order hai — airport pe hi rok diya jaayega.",
         "role": "context", "emotion": "newsread", "caption": "Airport se wapas"},
        {"text": "Ye wahi Hasina hain jinke bina Bangladesh ka election hi nahi ho sakta tha.",
         "role": "context", "emotion": "newsread", "caption": "Wahi Hasina"},
        {"text": "Aur ab unhi ke desh ne unka boarding pass hi cancel kar diya.",
         "role": "twist", "emotion": "mock", "caption": "Part - 2", "meme": "bachcha_hai_tu_mera"},
        {"text": "Dono taraf se ek hi baat — tum yahan welcome nahi ho.",
         "role": "context", "emotion": "deadpan", "caption": "Welcome nahi ho"},
        {"text": "Dhaka ke log keh rahe hain — itni jaldi wapas kyun aayi?",
         "role": "context", "emotion": "mock", "caption": "Kyun aayi ?"},
        {"text": "Isse pehle India ne unhe shaant rehne ki salah di thi, aur ab ye.",
         "role": "context", "emotion": "newsread", "caption": "Shaant rehne ki salah"},
        {"text": "Ek ex-PM, do mulk, aur ek hi jawab — entry band, hamesha ke liye.",
         "role": "context", "emotion": "dramatic", "caption": "Entry band", "meme": "krish_ka_gaana"},
        {"text": "Ab ye kya politics hai — aap hi batao comment mein.",
         "role": "punch", "emotion": "deadpan", "caption": "Batao ?", "meme": "low_cortisol"},
    ],
}


def main(argv=None):
    ap = argparse.ArgumentParser(description="editing_lab — news Short pipeline")
    ap.add_argument("cmd", choices=["demo", "new", "templates", "plan", "check", "ass", "voice", "render"])
    ap.add_argument("file", nargs="?")
    ap.add_argument("-o", "--out")
    ap.add_argument("--voices")
    ap.add_argument("--host")
    ap.add_argument("--footage")
    ap.add_argument("--audio")
    ap.add_argument("--ass")
    a = ap.parse_args(argv)

    if a.cmd == "templates":
        t = load_bank("script_templates.json").get("templates", {})
        print(json.dumps({k: {"hooks": len(v.get("hook_patterns", [])),
                               "sample": v.get("sample_script", {}).get("title", "")}
                          for k, v in t.items()}, ensure_ascii=False, indent=2))
        return 0

    if a.cmd == "new":
        t = load_bank("script_templates.json").get("templates", {})
        if a.file not in t:
            raise SystemExit("unknown category %r — one of: %s" % (a.file, ", ".join(sorted(t))))
        script = t[a.file]["sample_script"]
        out = a.out or ("script_%s.json" % a.file)
        with open(out, "w", encoding="utf-8") as fh:
            json.dump(script, fh, ensure_ascii=False, indent=2)
        print("wrote %s (%d beats, from template %s)" % (out, len(script["beats"]), a.file))
        return 0

    if a.cmd == "demo":
        with open(a.out or "script.json", "w", encoding="utf-8") as fh:
            json.dump(DEMO, fh, ensure_ascii=False, indent=2)
        print("wrote", a.out or "script.json")
        return 0

    with open(a.file, "r", encoding="utf-8") as fh:
        data = json.load(fh)

    if a.cmd == "plan":
        p = plan(data)
        with open(a.out or "plan.json", "w", encoding="utf-8") as fh:
            json.dump(p, fh, ensure_ascii=False, indent=2)
        print(json.dumps({"beats": len(p["beats"]), "total": p["total"], "out": a.out or "plan.json"}))
        return 0

    if a.cmd == "check":
        p = data if "total" in data else plan(data)
        problems = check(p)
        print(json.dumps({"ok": not problems, "problems": problems}, ensure_ascii=False))
        return 0 if not problems else 1

    if a.cmd == "ass":
        print(json.dumps({"out": ass(data, a.out or "captions.ass")}))
        return 0

    if a.cmd == "voice":
        res = voice(data, a.voices or "lines", a.out or "acted")
        print(json.dumps(res, ensure_ascii=False))
        return 0

    if a.cmd == "render":
        render(data, a.host, a.footage, a.audio, a.out or "short.mp4", a.ass)
        print(json.dumps({"out": a.out or "short.mp4"}))
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
