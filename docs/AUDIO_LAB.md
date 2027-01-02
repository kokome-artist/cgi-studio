# AUDIO LAB — voices, SFX and the mix

The practical companion to `docs/filmschool/09-sound.md`. That chapter explains *why* a soundtrack is built in layers; this guide is the *how* — the three sources of sound you have, the commands that drive them, and the rules that keep the result listenable. Nothing here is recorded: every sound in a CGI Studio film is generated or synthesised.

## 1. The three sound sources

| Source | What it gives you | How you drive it |
|---|---|---|
| **Sarvam Bulbul TTS** | Speech — narration, character dialogue, ads, news reads, in 22 Indian languages plus English | `tts.py`, one clip per call or per line |
| **CGISfx** | Procedural sound effects — 21 generators, no samples | `CGI.sfxAdd(type, t, opts)`; `CGI.sfxRenderWav()` for a WAV |
| **ffmpeg** | The mix — placing clips on a timeline, gain, ducking, loudness, muxing to picture | filter graphs in a shell command |

These are three separate stems on purpose — dialogue, effects, music/score — which is exactly the DM&E split `09-sound.md` describes. Keep them separate; mix them late and mix them once.

The CGISfx families: **Impact** (`boom`, `thud`, `explosion`, `drumHit`, `subDrop`) · **Metal and glass** (`metalHit`, `metalClash`, `metalRing`, `bell`, `glassBreak`) · **Movement** (`whoosh`, `swing`, `riser`, `powerUp`, `shimmer`, `zap`) · **Body** (`footsteps`, `heartbeat`) · **Place** (`rain`, `wind`, `thunder`).

## 2. How a voiceover is made

Six stages, each one a file on disk — so a change late in the chain never costs a re-record.

```
script.md → lines.jsonl → tts.py → clips/*.wav → dialogue.wav → mix.wav → film.mp4
  write       split       speak     per line      assemble      mix+master    mux
```

1. **Script.** One line per spoken beat. No stage directions inside the text you send to TTS.
2. **TTS, per line.** One call, or one `--lines` run, produces one clip per line.
3. **Assemble.** Concatenate the clips in order with a gap between them (§6).
4. **Mix with SFX and music.** Lay the dialogue over the CGISfx render and a music bed, with the music ducked under the voice (§8).
5. **Loudness.** Measure integrated LUFS and true peak, then normalise to target (§7).
6. **Mux with video.** Copy the picture, encode the audio, one file out:

```bash
ffmpeg -i picture.mp4 -i master.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest film.mp4
```

`-c:v copy` means the picture is never re-encoded — the audio work costs you nothing in quality.

## 3. The voice tools

The TTS script ships in the `sarvam-speech` skill. In this sandbox:

```bash
python3 /scratch/skills/sarvam-speech/scripts/tts.py "text to speak" \
  --gender female --style narration --pace 1.0 --pitch 0 --format wav --name my_clip
```

It writes the clip to `/scratch/output/`. The flags:

| Flag | Values | What it does |
|---|---|---|
| `--gender` | `male`, `female` | Which voice family reads the line |
| `--style` | `narration`, `stories`, `kids`, `ads`, `news`, `devotional`, `conversational`, `customer`, `edtech`, `social` | The delivery preset — your biggest single lever |
| `--pace` | `0.5` – `2.0` | Speaking rate; 1.0 is neutral, below drags, above hurries |
| `--pitch` | `-0.5` – `0.5` | Pitch offset; 0 is neutral, use it in small steps |
| `--speaker` | a speaker id | Pin one specific voice so a character sounds the same across clips |
| `--format` | `wav`, `mp3` | WAV for anything you will mix; MP3 for review copies |
| `--name` | any name | Output filename |
| `--lines` | a `.jsonl` path | Render one clip per line in a single run (§6) |

**Style is where the acting lives.** Pick by the job the line has to do: **narration** — documentary/explainer, even and unhurried; **stories** — storytelling cadence, more shape at sentence ends; **kids** — bright, simple, wide pitch movement; **ads** — energetic and punchy; **news** — flat, neutral, authoritative; **devotional** — slow, measured, reverent; **conversational** — two people talking, the right choice for character dialogue; **customer** — service register, clear and patient; **edtech** — paced for comprehension, clear articulation; **social** — short-form vertical, fast and hook-first.

**Language is detected from the script you send**, not from a flag. Consequence: **Hindi must be written in Devanagari.** Romanised Hindi (`"kya haal hai"`) is detected as English and read with English phonetics — same for every other Indian language, so write each in its own script.

**Speaker id.** A style picks a family; `--speaker` pins the individual voice inside it. If a character speaks in more than one clip, pass the same `--speaker` every time or the character drifts between lines. The valid ids are the ones the skill exposes — list them from the skill rather than guessing one.

## 4. Directing emotion without cloning anyone

There is no "sad" switch, and you should not be imitating a real performer. Emotion is built from four things you *do* control: **wording, punctuation, pace and pitch**.

| Want | Wording | Punctuation | Pace | Pitch |
|---|---|---|---|---|
| **Funny** | Short, deadpan; the punchline last and alone | Ellipsis before the turn, full stop after | Slightly quick, then a beat | Flat, a small lift on the punch |
| **Sad** | Plain words, no exclamation, let the sentence trail | Ellipsis and commas to slow it; never `!` | 0.8 – 0.9 | Slightly low, `--pitch -0.1` |
| **Angry** | Short clauses, hard consonants, repetition | Full stops, not commas — clipped | 1.1 – 1.2 | Neutral to slightly raised; do not shout with pitch |
| **Whisper** | Few words, close and intimate | Ellipsis and commas, lots of air | 0.85 – 0.95 | Low; wording and pace carry it, not volume |
| **Dramatic** | One idea per sentence; the reveal on its own line | A full stop or line break before the reveal | Slow build at 0.85, then full pace | Start low, lift into the reveal |

- **Punctuation is the pause button.** A comma is a short breath, a full stop a longer one, an ellipsis a held beat. If a line reads rushed, add commas before you touch `--pace`.
- **Pace is the cheapest emotion.** Dropping to 0.85 does more for a sad line than any pitch move.
- **Pitch is a spice, not a dial.** Stay inside about ±0.2 unless you want a deliberate character voice; large offsets sound processed, not emotional.
- **Split a line rather than over-acting one.** Two clips at different pace, joined with a gap, beat any single clip pushed to an extreme.
- **Say it in the words.** If the line has to be sad, write sad words — the synthesiser will not rescue a cheerful sentence.

## 5. Writing TTS text

- **Script, not transliteration.** Hindi (and Marathi, etc.) in Devanagari; Tamil in Tamil; Bengali in Bengali. Romanised Hindi is read as English.
- **One sentence at a time, roughly 10–20 words.** Long sentences lose their shape and the breath lands in the wrong place. Split them.
- **Punctuate for pauses.** Commas where a person would breathe, full stops where they would stop, ellipsis for a held beat, a question mark to lift the end. Punctuation is the only prosody control you have inside the text.
- **Numbers, dates and units go through preprocess.** Write them out in words, or expand them with the preprocess pass before the line reaches the voice — raw digits and symbols (`₹1,20,000`, `3.5%`, `12/04`) are read inconsistently. Check the skill's preprocess option name before relying on it.
- **No stage directions in the text.** `(sadly)` is read aloud as the word "sadly". Direct with the four levers in §4, not with brackets.
- **No markup, no emoji, no ALL-CAPS shouting.** Capitals are not emphasis; a full stop and a slower pace are. Spell abbreviations out the way you want them said.
- **Keep a `script.md` beside the clips.** The text that produced a clip is the only record of what was said; without it a re-render is guesswork.

## 6. The dialogue workflow (multi-character)

For a scene with more than one speaker, never render the whole scene as one clip. One clip per character line, then assemble.

**1 — write `lines.jsonl`**, one JSON object per line:

```json
{"id": "L001", "text": "तुमने मुझे बुलाया?", "gender": "female", "style": "conversational", "speaker": "…", "language": "hi", "pace": 0.95}
{"id": "L002", "text": "हाँ। बैठो।", "gender": "male", "style": "conversational", "speaker": "…", "language": "hi", "pace": 0.9}
```

`id` is the join key between clip and edit — make it match the line in the script. Keep `language` in step with the script you actually wrote: detection still comes from the text itself, not from this field.

**2 — render them all in one run:** `tts.py --lines lines.jsonl --format wav --name scene`

**3 — keep `line_index.csv`** beside the clips. This is the edit decision list:

```csv
line_index,id,clip,start_s,dur_s,gap_after_s,character
1,L001,L001.wav,0.00,2.10,0.35,PRIYA
2,L002,L002.wav,2.45,1.20,0.60,RAVI
```

`start_s` is the running sum of `dur_s + gap_after_s`. Dialogue gaps are 0.25–0.6 s; a beat that is meant to land gets 0.8–1.2 s. Never less than 0.2 s, or lines run together.

**4 — concatenate with gaps.** One silence file, then the clips in order:

```bash
ffmpeg -f lavfi -i anullsrc=r=48000:cl=stereo -t 0.4 -c:a pcm_s16le gap.wav
printf "file '%s'\n" L001.wav gap.wav L002.wav > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy dialogue.wav
```

If the gaps vary, build `list.txt` from `line_index.csv` and give each gap its own silence file at the right length. Everything must share one sample rate and channel layout for `-c copy` to work — render all clips with the same `--format wav` settings.

## 7. Loudness: the two numbers that matter

**Integrated loudness — target about −14 LUFS** for web delivery. **True peak — at or below −1 dBFS.** Measure, do not guess:

```bash
ffmpeg -i mix.wav -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null -
```

Then apply it two-pass, feeding the measured values back:

```bash
ffmpeg -i mix.wav -af loudnorm=I=-14:TP=-1:LRA=11:measured_I=<in_I>:measured_TP=<in_TP>:\
measured_LRA=<in_LRA>:measured_thresh=<in_thresh>:offset=<target_offset>:linear=true -ar 48000 master.wav
```

A render much louder than −14 with a crushed peak has bought loudness with dynamics, which is the wrong trade — after normalisation the loud master is turned down anyway, and only contrast survives. The same target applies to the CGISfx render: measure `CGI.sfxRenderWav()` the same way.

## 8. Mixing the stems with ffmpeg

Dialogue on top, world underneath, music supporting. A working graph:

```bash
ffmpeg -i dialogue.wav -i sfx.wav -stream_loop -1 -i music.wav -filter_complex \
"[2:a]atrim=0:60,volume=0.20[mus];\
 [mus][0:a]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=600[duck];\
 [0:a][1:a][duck]amix=inputs=3:normalize=0:duration=longest[a]" \
-map "[a]" mix.wav
```

- **`normalize=0` on `amix`** — otherwise it divides every input by the count and your dialogue drops 9 dB the moment you add a third layer.
- **Ducking** — `sidechaincompress` keyed from the dialogue bus (ratio 3–5, attack ~20 ms, release ~600 ms). You should never hear the ducking; you should hear the voice unobstructed.
- **Offset a cue** with `adelay=1200|1200` to place it at 1.2 s, matching the `t` you passed to `CGI.sfxAdd`.
- **Gain, not more cues.** If the mix is muddy, change which generator you chose — separate layers by frequency, not by volume.
- **Silence is a layer.** Cutting every bed for a beat is a decision you make with a filter (`volume=0` over a trimmed span), not something that happens by accident.

## 9. What not to do

- **Do not clone a real person's voice.** No cloning, no "make it sound like <actor>", no uploading someone's sample to imitate. The voice tools here are text-to-speech with style presets — that is the whole toolkit, and it is enough.
- **Do not put words in a real named person's mouth.** Never generate a clip attributed to a real, identifiable person saying something they did not say — not as a joke, not as a "what if", not as a deepfake of a politician, a celebrity, a teacher or a colleague.
- **Do not invent a speaker identity.** Fictional characters and unnamed narrators are fine; a real name attached to synthetic speech is not.
- **Do not ship a mix you have not measured** — −14 LUFS / −1 dBTP is a check, not a vibe.
- **Do not send romanised Hindi to TTS** and then blame the voice.
- **Do not leave the track truly empty** unless the void is the point — cut to room tone.

## 10. The five-step recipe

1. **Write `script.md`** — one spoken beat per line, Devanagari for Hindi, short sentences, punctuated for breath.
2. **Render with `tts.py`** — one clip per line via `--lines lines.jsonl`, with `gender`, `style`, `speaker` and `pace` set per character.
3. **Assemble `dialogue.wav`** — concat the clips in `line_index.csv` order with 0.25–0.6 s gaps.
4. **Mix** — `CGI.sfxRenderWav()` for the effects stem, a ducked music bed, `amix` with `normalize=0`, then `loudnorm` to −14 LUFS / −1 dBTP.
5. **Mux and check** — `-c:v copy` the picture over the master, then re-measure the audio in the finished file and listen once at low volume.

## Sources and see-also

- `docs/filmschool/09-sound.md` — the sound chapter this guide implements: layers, DM&E stems, the −14 LUFS target, the CGISfx mapping, the ten rules.
- `docs/filmschool/` — the rest of the ten chapters; 09 is the audio one.
- `docs/lessons/11-sound-and-delivery.md` — the lesson's delivery targets.
- `AGENTS.md` — the `window.CGI` surface: `sfxAdd`, `sfxList`, `sfxGet`, `sfxSet`, `sfxClear`, `sfxAuto`, `sfxRenderWav`, `sfxDownload`, `sfxPreview`, `exportVideo`.
- `AI_PLAYBOOK.md`, `COOKBOOK.md` — how an agent drives the page end to end.
- The `sarvam-speech` skill — the TTS script (`scripts/tts.py`) and its options.

See also: `docs/COMEDY_PATHOS.md` — the anatomy of a 15-second joke and a 15-second sad monologue, with four worked scripts.

See also: `docs/EMOTION_ENGINE.md` — the DSP acting layer (`tools/emotion_engine.py`): scream, angry, sad, cry, sob, whisper, laugh, scared, dramatic, tired.
