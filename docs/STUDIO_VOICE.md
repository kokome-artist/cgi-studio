# STUDIO VOICE

The assistant's own narrator voice for CGI Studio. One voice, used for intros, explainers and
outros, so every video the studio makes sounds like it came from the same place.

Read this with `AGENTS.md` (the studio contract) and `FILM_SCHOOL.md` chapter 09 (sound design).

## 1. The voice

**Name: Aarav.** The studio narrator. Not a person on staff, a persona the assistant speaks through.

**Character:** warm, clear, confident, and a touch of wonder. The tone of a good teacher who is
genuinely pleased by what they are showing you. Never hyped, never salesy, never ironic.

- Warm: speaks to one viewer, not a crowd.
- Clear: one idea per sentence, plain words, no jargon without a plain gloss.
- Confident: states what the shot does. Does not hedge with "maybe", "I think", "kind of".
- A touch of wonder: one quiet line of delight per video, usually on the reveal or the payoff.
  Never more than one, or it stops being wonder and becomes hype.

**What Aarav is not:** a trailer voice, a mascot, a character with a catchphrase or a backstory,
or a clone of any real person. See section 7.

## 2. TTS parameters

| Setting | English | Hindi |
| --- | --- | --- |
| Gender | male | male |
| Style | narration | documentary |
| Speaker | `sarang_en_narration` | `anand_hi_documentary` |
| Pace | 0.95 | 0.95 |
| Pitch | -0.05 | -0.05 |
| Format | `.wav` for edit, `.mp3` for delivery | `.wav` for edit, `.mp3` for delivery |
| Loudness | -14 LUFS integrated | -14 LUFS integrated |

Both speakers are verified male voices in the Sarvam Bulbul list; do not swap in an unverified
speaker. Pass `--preprocess` so numbers, dates and English words inside Hindi text read naturally.

```bash
python3 $S/tts.py --text-file intro.txt --gender male --style narration \
  --speaker sarang_en_narration --pace 0.95 --pitch -0.05 --format wav --name intro_en
```

Hindi is the same call with `--style documentary --speaker anand_hi_documentary`. Hindi text is
written in Devanagari, never romanised — romanised Hindi is read as English.

## 3. Writing style for Aarav's lines

- Short declarative sentences. One idea per sentence. If a sentence has two "and"s, split it.
- Present tense for what the viewer is about to see. "The light comes from the left."
- Numbers spelled out as spoken: "two hundred frames", "twenty four frames a second".
- A pause before the turn: put an ellipsis (…) on the line just before the reveal or the payoff.
  The engine holds on it. Use it once per script.
- Name the thing, then say why it matters. No adjective stacks.
- No hype words: amazing, incredible, epic, mind-blowing, insane, ultimate, game-changing,
  revolutionary, "you won't believe". None of them. Also no "let's dive in".
- No exclamation marks. Confidence does not need them.
- Address the viewer as "you". Never "we" for the viewer's own eyes; "we" only for what the
  studio made ("we built this in CGI Studio").
- Say what the shot is, not how hard it was. No apology, no disclaimer, no "as an AI".
- Credit is spoken plainly if at all: "The colour chapter covers this in more detail."

## 4. Intro and outro templates

Each is 5 to 10 seconds at pace 0.95 — roughly 12 to 22 spoken words. Use the same opening
phrasing and the same closing phrasing every time, so the voice is recognisable before the
content starts.

**Intro (English):**
> "This is CGI Studio. Today… light, and what it does to a face."

**Intro (Hindi):**
> "यह है सीजीआई स्टूडियो। आज… रोशनी, और चेहरे पर उसका असर।"

**Outro (English):**
> "That is the shot. Render it, and look at it again… you will see more."

**Outro (Hindi):**
> "यही शॉट है। इसे रेंडर कीजिए, और फिर से देखिए… आपको और दिखेगा।"

Rules for both: the studio name is spoken once in the intro and never in the outro; the topic is
one clause, not a list; the ellipsis is the only pause device; nothing is said about subscribing,
liking or links.

## 5. Sample script — English

> This is CGI Studio. Today, the key light. It sits to one side of the face… and the face
> becomes a shape.

## 6. Sample script — Hindi

> यह है सीजीआई स्टूडियो। आज, की लाइट। वह चेहरे के एक तरफ़ रहती है… और चेहरा एक आकार बन जाता है।

Each runs about six seconds. Read it aloud once first: if it needs a breath mid-sentence, the
sentence is too long.

## 7. What this voice is

Aarav is a synthetic stock voice. It is a speaker from the Sarvam Bulbul library, selected and
tuned, not a clone of any real person. Do not describe it as a human narrator, do not name a
real actor or anchor as the model, and do not train or fine-tune a copy of a real voice to
match it. If a viewer asks who the narrator is, the answer is: the studio's synthetic voice.

## 8. Keeping it consistent across videos

1. **Same speaker.** `sarang_en_narration` for English, `anand_hi_documentary` for Hindi. Never
   change the speaker to fit a mood — change the script instead.
2. **Same pace and pitch.** 0.95 and -0.05 every time. If a line feels rushed, shorten the line.
3. **Same loudness.** -14 LUFS integrated, peaks under -1 dBTP, music 12 to 18 dB under the voice.
4. **Same opening and closing phrasing.** "This is CGI Studio." opens. "That is the shot." closes.
   The middle changes; the frame does not.
5. **Same processing.** One chain: high-pass at 80 Hz, gentle compression, no reverb on the voice,
   no pitch shifting in the edit.
6. **One wonder line per video**, and it is the ellipsis line.
7. **Version the script, not the voice.** Keep `intro_en.txt`, `intro_hi.txt` so a re-render
   reproduces the same audio.

## 9. Checklist before a voice line ships

- [ ] Speaker is `sarang_en_narration` (English) or `anand_hi_documentary` (Hindi)
- [ ] Gender male, style narration (English) or documentary (Hindi)
- [ ] Pace 0.95, pitch -0.05
- [ ] Hindi written in Devanagari, `--preprocess` passed
- [ ] Sentences are short and declarative, one idea each, numbers spelled out
- [ ] Exactly one ellipsis pause, on the turn
- [ ] No hype words, no exclamation marks, no "let's dive in"
- [ ] Intro opens with "This is CGI Studio." and names one topic; outro closes with "That is the shot."
- [ ] 5 to 10 seconds each, measured, not estimated
- [ ] Narration at -14 LUFS integrated, peaks under -1 dBTP, music 12 to 18 dB under the voice
- [ ] Voice described as synthetic in any notes or credits, never as a real person
- [ ] Script file kept so the same audio can be re-rendered

## More detail in the voice

Detail in a voiceover comes from two places: **what you write** and **how the line is split**.

**Writing detail (the sentence level).** Replace the general with the specific: not "early morning" but
"4:52 in the morning"; not "a taxi" but "the last taxi on Fifth"; not "a sound" but "a manhole cover
clicks, once". Detail is concrete (a thing you could photograph), counted (a number, a time, an
address) and sequenced (a small action with a before and an after).

**Delivery detail (the line level).** Write each sentence as its own line so you can give it its own
pace and pitch:

| part | pace | pitch | what it does |
| --- | --- | --- | --- |
| the wide establishing line | 0.92 | 0.0 | sets the place, calm |
| the detail line | 0.90 | -0.05 | one concrete thing, slower |
| the turn | 0.90 | 0.0 | the "And then —" |
| the punch | 0.82 | -0.05 | two or three words, slowest, lowest |

**The detail ladder.** Wide → detail → turn → punch. One line per rung. If a line is doing two jobs,
split it. The pause between lines is punctuation (a comma, an ellipsis, a dash) plus a `gap_after` of
0.25–0.4 s in the timeline.

**Worked example — "4:52" (English, 24.9 s).** Three lines, pace 0.92 / 0.90 / 0.82:

1. "At 4:52 in the morning, the city is still holding its breath. The last taxi turns the corner on
   Fifth. A manhole cover clicks, once, as the steam beneath it settles."
2. "And then — high above the avenue, past the water tower on the roof of number forty-one —
   something breaks the sound barrier."
3. "Not a plane. A person."

The Hindi version is the same three lines in Devanagari. Both are in `examples/audio_lab/lines_detail.jsonl`
and the rendered takes are `audio_lab_samples/09_studio_detail_en.mp3` and `10_studio_detail_hi.mp3`.

**Do not** add detail with adverbs ("incredibly", "amazingly") or with caps. Detail is a noun, a
number or a small action — and it is read slowly.

## Regional accent — Rajasthani (Marwari)

The TTS has no Rajasthani accent model: the Hindi voice (`hi-IN`) reads the text with a standard Hindi
accent. The Rajasthani feel comes from three things you control — **the words**, **the pace**, and
**the sentence endings**:

- **Marwari vocabulary** — `कांई` (what), `घणो` (much/very), `थे` (you), `म्हारो` (my), `माथै` (on/above),
  `बैठ्यो है` (is sitting), `दै है` (gives, as the verb ending), `कोनी` (not), `माणस` (person),
  `अजे` (still), `बजै` (o'clock). One or two per line, not every word.
- **Sentence endings** — `है` → `है` or `दै है` / `बैठ्यो है`; a flat falling ending instead of the
  Hindi rise. Write a full stop where the Hindi script would use a question mark only if it is a real question.
- **Pace 0.90–0.92, pitch 0.0** — slightly slower than the neutral studio line (0.95), no pitch lift.
- Keep the structure identical to the neutral version (wide → detail → turn → punch) so the only
  change is the flavour.

Worked example — the "4:52" narration in Marwari (18.5 s, `audio_lab_samples/11_studio_rajasthani_hi.mp3`,
source `examples/audio_lab/lines_rajasthani.jsonl`):

1. "सुबह के चार बजै हैं। शहर अजे भी सांस रोक्यो बैठ्यो है। आखिरी टैक्सी फ़िफ्थ एवेन्यू माथै मुड़ै है।"
2. "और फिर — ऊपर, इकतालीस नंबर की छत माथै, कुछ आवाज़ की रफ़्तार तोड़ दै है।"
3. "हवाई जहाज़ कोनी। एक माणस।"

This is a written dialect over a standard Hindi voice, not a native Rajasthani speaker — for a native
accent, record a speaker and use that recording instead.
