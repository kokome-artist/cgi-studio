#!/usr/bin/env python3
"""avatar.py — the AV host: a drawn talking head whose mouth follows the voice.

The editing lab's render step needs a host clip. This is the stand-in when there is no
camera: it draws the character (glasses, beard, black tee, mic) into the 1080x1020 top
band, opens the mouth on the loudness of the acted voice, blinks, bobs, and paints the
news card into the 900 px band underneath. Frames are piped straight into ffmpeg as raw
rgb24, so no frame files are written.

    python3 tools/avatar.py plan.json --audio narration.wav --ass captions.ass --out short.mp4

Or from python:

    import avatar
    avatar.render(plan, "narration.wav", "short.mp4", ass_file="captions.ass")
"""
import argparse
import json
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
HOST_H, CARD_H = 1020, 900
SR = 48000

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

SKIN = (226, 176, 138)
SKIN_SH = (198, 146, 110)
HAIR = (26, 24, 28)
TEE = (20, 22, 27)
RED = (226, 54, 54)


# ---------------------------------------------------------------- audio envelope
def load_wav(path):
    with wave.open(path, "rb") as w:
        raw = w.readframes(w.getnframes())
        sr = w.getframerate()
        ch = w.getnchannels()
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    if sr != SR:
        idx = np.linspace(0, len(x) - 1, int(len(x) * SR / sr))
        x = np.interp(idx, np.arange(len(x)), x).astype(np.float32)
    return x


def envelope(x, fps=30, smooth=0.55):
    """Per-frame mouth openness 0..1 from the voice's loudness."""
    n = int(np.ceil(len(x) / SR * fps))
    hop = SR // fps
    env = np.zeros(n, dtype=np.float32)
    for i in range(n):
        seg = x[i * hop:(i + 1) * hop]
        if len(seg):
            env[i] = float(np.sqrt(np.mean(seg ** 2)))
    env = env / (np.percentile(env, 92) + 1e-6)
    env = np.clip(env, 0, 1.6) / 1.6
    # fast attack, slow release — a mouth closes slower than it opens
    out = np.zeros_like(env)
    v = 0.0
    for i, e in enumerate(env):
        v = e if e > v else v * smooth + e * (1 - smooth)
        out[i] = v
    return np.clip(out * 1.25, 0, 1)


# ---------------------------------------------------------------- drawing helpers
_bg_host = None
_bg_card = None


def _font(path, size):
    return ImageFont.truetype(path, size)


def host_background():
    global _bg_host
    if _bg_host is not None:
        return _bg_host
    img = Image.new("RGB", (W, HOST_H), (12, 15, 21))
    d = ImageDraw.Draw(img, "RGBA")
    for y in range(HOST_H):                       # vertical gradient
        k = y / HOST_H
        d.line([(0, y), (W, y)], fill=(int(14 + 10 * k), int(17 + 12 * k), int(24 + 16 * k)))
    for r, a in ((760, 26), (520, 26), (340, 30)):  # soft glow behind the head
        d.ellipse([540 - r, 430 - r, 540 + r, 430 + r], fill=(64, 96, 150, a))
    d.rounded_rectangle([210, 300, 870, 1120], 150, fill=(22, 26, 36, 255))   # chair back
    d.rounded_rectangle([300, 380, 780, 1120], 110, fill=(28, 33, 45, 255))
    _bg_host = img
    return img


def card_background():
    global _bg_card
    if _bg_card is not None:
        return _bg_card
    img = Image.new("RGB", (W, CARD_H), (10, 12, 18))
    d = ImageDraw.Draw(img, "RGBA")
    for y in range(CARD_H):
        k = y / CARD_H
        d.line([(0, y), (W, y)], fill=(int(13 + 9 * k), int(15 + 9 * k), int(22 + 13 * k)))
    for i in range(-CARD_H, W, 90):               # faint diagonal stripes
        d.line([(i, 0), (i + CARD_H, CARD_H)], fill=(255, 255, 255, 8), width=26)
    _bg_card = img
    return img


def wrap(d, text, font, max_w):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= max_w:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_host(open_amt, blink, t):
    """The character. open_amt 0..1 opens the mouth, blink 0..1 closes the eyes."""
    img = host_background().copy()
    d = ImageDraw.Draw(img, "RGBA")
    bob = int(round(4 * np.sin(2 * np.pi * 0.33 * t)))

    # shoulders, collar, neck
    d.rounded_rectangle([110, 700 + bob, 970, 1400 + bob], 230, fill=TEE)
    d.rounded_rectangle([470, 660 + bob, 610, 790 + bob], 44, fill=(30, 33, 40))   # collar
    d.rounded_rectangle([504, 560 + bob, 576, 720 + bob], 24, fill=SKIN_SH)

    cx, cy = 540, 400 + bob
    d.ellipse([cx - 178, cy - 222, cx + 178, cy + 226], fill=SKIN)            # face
    d.ellipse([cx - 178, cy - 222, cx + 178, cy + 226], outline=SKIN_SH, width=3)
    d.ellipse([cx - 186, cy - 60, cx - 150, cy + 10], fill=SKIN_SH)            # ears
    d.ellipse([cx + 150, cy - 60, cx + 186, cy + 10], fill=SKIN_SH)
    d.ellipse([cx - 184, cy - 238, cx + 184, cy + 44], fill=HAIR)              # hair
    d.ellipse([cx - 152, cy - 204, cx + 152, cy + 34], fill=SKIN)              # forehead

    # beard: a rim around the jaw
    d.ellipse([cx - 166, cy + 24, cx + 166, cy + 238], fill=(38, 33, 36))
    d.ellipse([cx - 132, cy + 34, cx + 132, cy + 188], fill=SKIN)

    # eyes behind glasses
    eye_y = cy - 46
    for sx in (-1, 1):
        ex = cx + sx * 66
        if blink > 0.5:
            d.line([(ex - 26, eye_y), (ex + 26, eye_y)], fill=(28, 24, 26), width=7)
        else:
            d.ellipse([ex - 17, eye_y - 15, ex + 17, eye_y + 15], fill=(250, 250, 248))
            d.ellipse([ex - 8, eye_y - 9, ex + 8, eye_y + 9], fill=(46, 34, 30))
            d.ellipse([ex - 3, eye_y - 5, ex + 3, eye_y + 1], fill=(255, 255, 255))
        d.rounded_rectangle([ex - 56, eye_y - 42, ex + 56, eye_y + 42], 24,
                            outline=(206, 212, 222), width=7)
        d.line([(ex - 50, eye_y - 20), (ex + 30, eye_y - 32)], fill=(255, 255, 255, 34), width=6)
        d.line([(cx + sx * 66 - sx * 56, eye_y - 2), (cx + sx * 22, eye_y - 2)],
               fill=(206, 212, 222), width=6)
    d.line([(cx - 12, eye_y - 2), (cx + 12, eye_y - 2)], fill=(206, 212, 222), width=6)
    d.line([(cx - 94, eye_y - 64), (cx - 34, eye_y - 72)], fill=HAIR, width=11)
    d.line([(cx + 94, eye_y - 64), (cx + 34, eye_y - 72)], fill=HAIR, width=11)
    d.line([(cx + 2, eye_y + 22), (cx - 12, cy + 74)], fill=SKIN_SH, width=7)
    d.line([(cx - 12, cy + 74), (cx + 12, cy + 80)], fill=SKIN_SH, width=7)

    # mouth — the whole point
    mw = 54 + 16 * open_amt
    mh = 5 + 54 * open_amt
    my = cy + 132
    d.ellipse([cx - mw, my - mh, cx + mw, my + mh], fill=(62, 18, 20))
    if open_amt > 0.28:
        d.rectangle([cx - mw + 16, my - mh + 5, cx + mw - 16, my - mh + 20], fill=(246, 246, 243))
    if open_amt > 0.6:
        d.ellipse([cx - 24, my + mh * 0.18, cx + 24, my + mh * 0.7], fill=(186, 78, 82))

    # mic + rec badge
    d.rounded_rectangle([236, 700, 352, 1010], 58, fill=(28, 30, 36))
    d.rounded_rectangle([250, 716, 338, 900], 44, fill=(48, 52, 60))
    d.rounded_rectangle([250, 716, 338, 760], 44, fill=(70, 74, 84))
    d.ellipse([60, 60, 96, 96], fill=RED if int(t * 2) % 2 == 0 else (120, 40, 40))
    d.text((112, 60), "AV · NEWS", font=_font(FONT_BOLD, 34), fill=(226, 230, 238))
    return img


def draw_card(title, source, tag, progress, t, beat_no):
    """The 900 px band: the story card (no footage is available, so the story IS the card)."""
    img = card_background().copy()
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([70, 70, 70 + int(d.textlength(tag, font=_font(FONT_BOLD, 40))) + 70, 146], 18,
                        fill=(226, 54, 54))
    d.text((104, 82), tag, font=_font(FONT_BOLD, 40), fill=(255, 255, 255))
    d.text((W - 250, 84), "%02d" % beat_no, font=_font(FONT_BOLD, 46), fill=(120, 128, 145))

    f = _font(FONT_BOLD, 74)
    lines = wrap(d, title, f, W - 160)[:4]
    y = 220
    for ln in lines:
        d.text((78, y), ln, font=f, fill=(240, 243, 250))
        y += 92
    d.line([(78, y + 30), (78 + int(560 * progress), y + 30)], fill=RED, width=10)
    d.line([(78, y + 30), (638, y + 30)], fill=(60, 66, 80), width=10)
    d.text((78, CARD_H - 130), source, font=_font(FONT_REG, 34), fill=(150, 158, 176))
    d.text((78, CARD_H - 82), "AI anchor · AV", font=_font(FONT_REG, 30), fill=(96, 104, 120))
    # slow scan line for a little life
    sy = int((t * 130) % (CARD_H + 200)) - 100
    d.line([(0, sy), (W, sy)], fill=(255, 255, 255, 12), width=6)
    return img


def draw_sticker(frame, text, pop=1.0):
    """The caption sticker on the seam: white box, heavy black text, centred at y=960."""
    if not text:
        return
    d = ImageDraw.Draw(frame, "RGBA")
    size = int(56 * (0.92 + 0.08 * pop))
    f = _font(FONT_BOLD, size)
    tw = d.textlength(text, font=f)
    pad_x, pad_y = 34, 22
    w = tw + pad_x * 2
    h = size + pad_y * 2
    x0, y0 = W / 2 - w / 2, 960 - h / 2
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 22, fill=(248, 248, 248))
    d.text((x0 + pad_x, y0 + pad_y - size * 0.12), text, font=f, fill=(12, 12, 14))




_photo_cache = {}


def _load_photo(path, want_w=1400):
    key = (path, want_w)
    if key in _photo_cache:
        return _photo_cache[key]
    im = Image.open(path).convert("RGB")
    if im.width < want_w:
        im = im.resize((want_w, int(im.height * want_w / im.width)), Image.LANCZOS)
    _photo_cache[key] = im
    return im


def draw_footage(photo_path, t_local, dur, headline, source, tag, beat_no, progress):
    """The 900 px band with the real reference photo: a slow Ken Burns push and a lower third."""
    img = card_background().copy()
    if photo_path and os.path.exists(photo_path):
        im = _load_photo(photo_path)
        u = min(1.0, max(0.0, t_local / max(1e-3, dur)))
        zoom = 1.10 - 0.08 * u                       # 1.10 -> 1.02
        cw = int(im.width / zoom)
        ch = int(im.height / zoom)
        cx = (im.width - cw) // 2 + int((u - 0.5) * cw * 0.04)
        cy = (im.height - ch) // 2 - int((u - 0.5) * ch * 0.03)
        cx = max(0, min(im.width - cw, cx))
        cy = max(0, min(im.height - ch, cy))
        crop = im.crop((cx, cy, cx + cw, cy + ch)).resize((W, CARD_H), Image.LANCZOS)
        img.paste(crop, (0, 0))
        # darken the top and bottom so the text stays readable
        ov = Image.new("RGBA", (W, CARD_H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for y in range(0, 150):
            od.line([(0, y), (W, y)], fill=(6, 8, 12, int(150 * (1 - y / 150))))
        for y in range(CARD_H - 300, CARD_H):
            k = (y - (CARD_H - 300)) / 300
            od.line([(0, y), (W, y)], fill=(6, 8, 12, int(215 * k)))
        img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")
    f = _font(FONT_BOLD, 40)
    tw = int(d.textlength(tag, font=f))
    d.rounded_rectangle([60, 58, 60 + tw + 56, 126], 16, fill=(226, 54, 54))
    d.text((88, 68), tag, font=f, fill=(255, 255, 255))
    d.text((W - 210, 62), "%02d" % beat_no, font=_font(FONT_BOLD, 44), fill=(240, 242, 248))
    hf = _font(FONT_BOLD, 46)
    lines = wrap(d, headline, hf, W - 120)[:2]
    y = CARD_H - 150 - 52 * len(lines)
    for ln in lines:
        d.text((60, y), ln, font=hf, fill=(245, 247, 252))
        y += 52
    d.line([(60, CARD_H - 96), (60 + int(560 * progress), CARD_H - 96)], fill=RED, width=8)
    d.text((60, CARD_H - 72), source, font=_font(FONT_REG, 26), fill=(178, 186, 202))
    d.text((W - 330, CARD_H - 72), "Photo: Wikimedia Commons", font=_font(FONT_REG, 22),
           fill=(150, 158, 176))
    return img


# ---------------------------------------------------------------- render
def render(plan, audio, out, ass_file=None, fps=30, title=None, source=None, tag=None,
           captions=None, photos=None):
    x = load_wav(audio)
    env = envelope(x, fps)
    total = len(x) / SR
    nframes = int(np.ceil(total * fps))
    title = title or plan.get("title") or ""
    source = source or plan.get("source") or ""
    tag = tag or (plan.get("category") or "news").upper()
    beats = plan["beats"]
    if captions is None and ass_file is None:
        captions = [{"start": b["start"], "end": b["end"],
                     "text": (b.get("caption_plain") or b.get("caption") or "").strip()}
                    for b in beats]

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", "%dx%d" % (W, H), "-r", str(fps), "-i", "-", "-i", audio]
    if ass_file:
        cmd += ["-vf", "fps=%d,ass=%s" % (fps, os.path.abspath(ass_file))]
    cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    bi = 0
    for i in range(nframes):
        t = i / fps
        while bi + 1 < len(beats) and t >= beats[bi]["end"]:
            bi += 1
        b = beats[bi]
        prog = min(1.0, max(0.0, (t - beats[0]["start"]) / max(1e-3, beats[-1]["end"])))
        blink = 1.0 if (t % 3.7) < 0.12 else 0.0
        host = draw_host(float(env[i]) if i < len(env) else 0.0, blink, t)
        photo = (photos or {}).get(b["i"])
        if photo:
            card = draw_footage(photo, t - b["start"], b["seconds"], title, source, tag,
                                b["i"] + 1, prog)
        else:
            card = draw_card(title, source, tag, prog, t, b["i"] + 1)
        frame = Image.new("RGB", (W, H))
        frame.paste(host, (0, 0))
        frame.paste(card, (0, HOST_H))
        if captions is not None:
            cap = next((c for c in captions if c["start"] <= t < c["end"]), None)
            if cap:
                pop = min(1.0, (t - cap["start"]) / 0.12)
                draw_sticker(frame, cap["text"], pop)
        p.stdin.write(frame.tobytes())
    p.stdin.close()
    if p.wait() != 0:
        raise SystemExit("ffmpeg failed while encoding the avatar")
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description="AV host — drawn talking head + news card")
    ap.add_argument("plan")
    ap.add_argument("--audio", required=True)
    ap.add_argument("--ass")
    ap.add_argument("--out", required=True)
    ap.add_argument("--title")
    ap.add_argument("--source")
    ap.add_argument("--tag")
    a = ap.parse_args(argv)
    plan = json.load(open(a.plan, encoding="utf-8"))
    render(plan, a.audio, a.out, a.ass, title=a.title, source=a.source, tag=a.tag)
    print(json.dumps({"out": a.out}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
