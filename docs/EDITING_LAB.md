# EDITING LAB — the news Short, as a pipeline

`tools/editing_lab.py` builds the format that the Indian news-Shorts channels run: a
talking head on top, the news clip underneath, one caption sticker on the seam, a
memey line per beat, 40-55 seconds end to end.

It was written after watching **ExtraOrdinary** (`@ExtraOrdinaryNeuz`, 356K subs, ~1.8K
videos) frame by frame: his Shorts grid, his long-form thumbnails, his titles and his
upload rhythm. The numbers below are from that channel's public page and from vidIQ's
tracking of it, read on 2027-01-02.

## What the channel actually does

| what | the number |
| --- | --- |
| uploads | ~163 Shorts in 28 days — about 6 a day, median gap between uploads **0 days** |
| length | median Short **0:46** |
| views | median **~59K** per Short; 356K subs; ~190M lifetime views |
| best performers | the absurd India story (Class 1 boy wins monitor election with Kurkure — 464K), the Pakistan minister's "video evidence" that was a dog meme (311K), the Meerut-style murder rerun (210K) |
| worst performers | the earnest explainer (China weapons race — 4.3K) |

**The lesson in one line:** the geopolitics is the shelf, the absurdity is the product.
A story that is only important does 4K; the same shelf with one ridiculous detail does
300K. Every beat is built to reach that detail fast.

### The picture

- **Top band (~45%)**: the host, chest-up, gaming chair, mic in frame, glasses, beard,
  looking straight down the lens. He is the reaction; he is not a newsreader.
- **Bottom band (~45%)**: the footage — the actual clip, or a screenshot, or a photo,
  cropped to fill, never letterboxed.
- **The seam**: a white rounded sticker with heavy black text, two or three words and one
  emoji — `What ? 😂`, `Moon Internet 🌐`, `Sheikh Hasina Part - 2`, `Chinese Spy 😂`.
  It is the hook, the chapter marker and the meme, in one box.
- **The avatar**: a cartoon of the same host with red headphones. The brand is a face,
  not a logo.

### The words

- Titles are plain news headlines with the comma left in and a trailing ellipsis —
  `Sheikh Hasina denied entry to Bangladesh, t...`, `After Virat-Anushka, Irfan Pathan
  Raises ...`. No clickbait emoji, no all caps.
- Inside the Short: hook in the first 1.5 s (the claim, not the setup), then 3-5 short
  beats, then a question to the comments.
- One meme per beat, placed on the punchline, never on the setup.
- The joke is never the victim. It is the situation, the official, the system, or the
  internet's own reaction.

## The pipeline

```
script.json  ->  plan.json  ->  captions.ass  ->  acted voice lines  ->  short.mp4
                  (times)        (sticker)        (emotion_engine)        (ffmpeg)
```

```bash
python3 tools/editing_lab.py templates                # the 10 categories
python3 tools/editing_lab.py new viral_india -o s.json  # start from a category template
python3 tools/editing_lab.py demo -o script.json      # a worked 9-beat script
python3 tools/editing_lab.py plan script.json -o plan.json
python3 tools/editing_lab.py check script.json        # the lint, exits 1 on a problem
python3 tools/editing_lab.py ass plan.json -o captions.ass
python3 tools/editing_lab.py voice plan.json --voices lines/ --out acted/
python3 tools/editing_lab.py render plan.json --host host.mp4 --footage clips/ \
        --audio acted/full.wav --ass captions.ass -o short.mp4
```

### script.json

Only `text` is required on a beat; everything else is filled in.

```json
{
  "title": "Sheikh Hasina denied entry to Bangladesh",
  "category": "geopolitics",
  "beats": [
    {"text": "Bangladesh ne Sheikh Hasina ko ghar jaane se rok diya.",
     "role": "hook", "emotion": "hype", "caption": "What ? 😂",
     "meme": "67", "sfx": "whoosh", "footage": "clip1.mp4"}
  ]
}
```

| field | meaning |
| --- | --- |
| `role` | `hook` (beat 0), `context`, `twist`, `punch` (last) — decides the default emotion and sfx |
| `emotion` | any preset from `emotion_engine.py --list` (18 code presets + the recipes in `emotion_presets.json`) |
| `intensity` / `arc` | `1.2`, or `"0.5:1.6"` to ramp the line from calm to shouting |
| `caption` | the sticker text; emoji is stripped from the rendered sticker (drawtext/libass has no colour emoji font) and kept in the plan |
| `meme` | an id from `tools/lab/meme_bank.json` |
| `sfx` | a generator name from `sfx-engine.js` (`whoosh`, `pop`, `tick`, `record` …) |
| `footage` | a file in the `--footage` folder; missing or unset reuses the host take |
| `seconds` | optional; otherwise words ÷ 3.2 per second, clamped to 1.2–12 s |

### The lint (`check`)

- total 35-58 s
- beat 0 is the `hook` and lands inside 3.5 s
- the last beat is the `punch`
- at least one meme cutaway in the story
- no beat over 9 s, no beat over 34 words

### The render

- 1080×1920, 30 fps, h264 + aac.
- Host band is cropped to 1020 px (the 120 px seam is inside it), footage band to 900 px,
  `vstack` to 1920. Footage is scaled to cover and centre-cropped, never letterboxed.
- Rendered **one beat per ffmpeg pass**, then concatenated: a single concat filtergraph
  over 40 s of 1080×1920 needs gigabytes and dies in a small container. The captions and
  the audio are burned/muxed in the final pass.
- Captions come from the `.ass` file: `BorderStyle=3` (opaque box), white box, black bold
  text, centred at y = 960 — the seam.

## How to write one

1. **Find the one ridiculous detail.** If the story has none, it is a 4K video. Skip it or
   find the human angle.
2. **Write the hook as the claim**, in the first sentence, under 3.5 seconds. Not "aaj
   hum baat karenge…".
3. **Three to five context beats**, one breath each, 12-25 words.
4. **Twist beat** — the detail that makes it absurd. Meme cutaway here.
5. **Punch** — one deadpan line, then a question to the comments.
6. **One meme per beat**, chosen from the bank by `use_when`, never by "it's funny".
7. **Run the lint.** Then render.

## The meme bank

`tools/lab/meme_bank.json` — **177 entries in 10 groups** (google_top_2026, ravi_kishan,
bollywood_dialogues, genz_audio, cricket_sports, tech_ai_gadgets, news_politics_safe,
evergreen_classics, regional_dialogues, reaction_stickers); 138 green, 39 amber. Each entry
has `id`, `name`, `use_when`, `line` (the spoken line that lands it), `risk` (`green` =
safe anywhere, `amber` = keep it off politics and religion) and `tags`. The bank is dated: memes rot in about six weeks. Re-read the year-end
lists (Google India's top trending memes, the HT/NDTV year-enders) at the start of every
month and add the new ones; a stale meme reads as an old video.

## Files

| file | what it is |
| --- | --- |
| `tools/editing_lab.py` | the pipeline: plan, check, ass, voice, render |
| `tools/lab/meme_bank.json` | the meme bank |
| `tools/lab/script_templates.json` | 10 categories (geopolitics, defence, bollywood_entertainment, viral_india, world_weird, tech_ai_space, sports, business_economy, crime_court, science_health): 5 hook patterns, a 7-beat skeleton and a sample script that passes the lint |
| `tools/emotion_engine.py` | the acting layer the `voice` step calls |
| `tools/emotion_presets.json` | the recipe presets (hype, newsread, deadpan, mock, panic, bhai, conspiracy, meme) |

## The host band without a camera — `tools/avatar.py`

When there is no host footage, `avatar.py` draws the AV character into the 1080×1020 top
band: glasses, beard, black tee, mic, a rec dot, and a mouth that opens on the loudness of
the acted voice (fast attack, slow release), a blink every 3.7 s and a slow head bob. The
900 px band under it is the story card — category tag, wrapped headline, source line, a
beat counter and a thin progress bar. Captions are drawn as the white sticker on the seam
(PIL, not libass: the `ass` filter on a rawvideo pipe runs the encoder out of memory).

```bash
python3 tools/avatar.py plan.json --audio narration.wav --out short.mp4
```

Frames are piped to ffmpeg as raw rgb24 — no frame files hit the disk; a 37 s Short renders
in about 30 s.
