# Emotion writing guide — how to write words a TTS voice can perform

For whoever (human or AI) writes the **text** that goes into text-to-speech. Engine: Sarvam Bulbul — `pace` 0.5–2.0, `pitch` -0.5..0.5, `loudness` 0.1–2.5, `temperature` 0.01–1.0, styles `narration, stories, kids, ads, news, devotional, conversational, customer, edtech, social`.

The engine does not know what you *meant*; it reads what you *wrote*. Pace and pitch are the trim, not the engine: `pace=1.15` on a flat sentence is still flat. Emotion lives in the words — sentence length, word order, where the comma sits, whether the last sentence is three words or thirty. Change **one** dial at a time and listen; never push `pace` past about 1.3 or `pitch` past about ±0.25, or the voice sounds like a chipmunk and the joke dies with it.

## What you actually control

| Lever | Range | What it does for emotion |
|---|---|---|
| the words | — | 80% of the performance. Sentence length is the beat. |
| punctuation | `. , ... — ? !` | The only pause control the engine has. |
| `pace` | 0.5–2.0, default 1.0 | Rate. Slow is sad, tense, heavy. Fast is funny, angry, excited. |
| `pitch` | -0.5..0.5, default 0.0 | Shifts pitch while keeping the voice's identity. Down is weight, up is light. |
| `loudness` | 0.1–2.5, default 1.0 | Output gain. Use it for a whisper, not for shouting. |
| `temperature` | 0.01–1.0, default 0.6 | Expressiveness. Raise a little for funny, keep low for sad. |
| `enable_preprocessing` | boolean, default false | Needed for numbers, dates, currency. |
| `speaker` | persona ID | The `<name>_<language>_<style>` style already carries part of the emotion. |

## Timing, as the engine hears it

- A full stop is a real stop. A comma is a half breath. `...` is a held pause, roughly half a second to a second.
- An em dash — or a dash — is a beat with a small lift. It is the funniest punctuation mark you have.
- An exclamation mark is a lift in pitch and energy: one per paragraph, two is a shout, three is a tantrum. A question mark lifts the end of the line — use it even on a statement you want to sound unsure.
- Newlines are a sentence break. Never rely on a line break inside one sentence for rhythm — write the pause as punctuation, because the engine only counts punctuation.
- Rough length: about **2.5 words per second** at `pace=1.0`, so a 10-second line is roughly 22–28 words *including* the pauses you wrote in. Measure the render; do not trust the estimate.

## Funny

1. **Setup** — short, plain, believable. One sentence, an ordinary situation.
2. **Beat** — the pause before the punchline, written as `...` or a dash. The pause *is* the joke; without it the listener walks past the turn.
3. **Punchline** — the last sentence, and the shortest sentence in the bit. The surprise is in the brevity.
4. **Rule of three** — three things: two ordinary, the third odd. Put the odd one last and give it its own sentence; that is where the stress lands.
5. **Misdirection** — set up one expectation in the first half, pay it off in the opposite direction. The twist lands on the last two words, so never explain it afterwards.

- **Self-deprecating** — the joke is on the narrator: warm, human, safe. Best for social and conversational. **Absurd** — straight logic, insane premise: best for kids and ads, and played deadpan, as if it were a normal fact.

Mechanics: short sentences, one clause each, commas where the listener should inhale, a dash or `...` for the beat, plain vocabulary — a punchline made of long words gets swallowed by the pace. `pace` up, `pitch` slightly up, and let punctuation do the timing.

## Sad

Sad is the opposite of funny: you slow down, you stop explaining, and you leave a gap to sit in.

- **Short lines.** One thought per sentence, three to eight words; a long sentence sounds like the narrator is fine. **The last sentence is short** — often the shortest in the piece. That is the drop.
- **A repeated word.** One concrete noun — a chair, a name, a Sunday — repeated two or three times. Repetition is the sound of a mind that will not move on.
- **A break.** Put a full stop where a comma would do, so the sentence cracks: `She stopped. Then she answered.`
- **The ellipsis and the full stop.** `...` is a swallowed breath; a full stop after a fragment is a person who cannot finish. One ellipsis per paragraph or it turns melodramatic.
- **Lowercase.** Lowercase text reads quieter and less official — a private voice, not an announcement. Do not capitalise for emphasis; in sad writing, emphasis is a whisper.
- **Concrete detail, not feeling.** Write the empty chair, the second cup, the phone left on the table. Never "I was very sad" — show the object and the emotion becomes the listener's.

`pace` down, `pitch` down, `temperature` 0.3–0.5 so the take is steady. No exclamation marks, no question marks.

## Angry

Angry is clipped, direct, repetitive. It has no time to be elegant.

- **Clipped sentences.** Subject-verb, subject-verb. Cut every "actually", "just", "kind of", "you know". **Imperatives:** `Look at me.` `Say it again.` `Sit down.` Commands put the listener in the room.
- **One word repeated.** `Three times. Three times I asked you.` The repeat is the pressure — use exactly one repeat, not three, or the voice runs out of air.
- **A flat short last line.** `And you said nothing.` Not a rant. A dash for the interruption, at most one exclamation mark at the peak, and no `...` — an ellipsis reads as hesitation and kills the anger.

`pace` up, `pitch` up, `loudness` 1.0–1.2. Not 2.0: loudness clips and the words stop being intelligible, which is the only thing an angry line must be.

## Whisper and tense

- Short sentences, often fragments, and **no exclamation marks** — tension is what is being held back. Ellipses and full stops carry the silence: `Don't move. ... He's still there.`
- Present tense, simple words, one small physical detail: a door, a light, a sound upstairs. Never name the threat in the first line; name it in the last.
- `pace` 0.8–0.9, `pitch` slightly down or neutral, `loudness` **0.6–0.8** — the closest the engine has to a whisper. A low `loudness` is quieter, not breathier; for breath, pick a `speaker` style that already sounds intimate.

## Dramatic narration

- **A long sentence with a colon, then a short punch.** The colon promises a payoff, the long half builds the weight, the short half lands it: `There are two kinds of people in this world: the ones who wait for permission, and the ones who start.` Then `He started.` — six words or fewer, its own paragraph.
- One colon per piece, one punch. Repeat the structure and it becomes a rhythm instead of a reveal. `pitch` slightly down, `pace` at or just below 1.0, `temperature` 0.5–0.6, and let the full stops breathe.

## The pace and pitch table

| Emotion | `pace` | `pitch` | `loudness` | `temperature` | Style to pick |
|---|---|---|---|---|---|
| Funny | 1.1 | +0.1 | 1.0 | 0.7–0.8 | social, ads, kids |
| Sad | 0.85 | -0.15 | 1.0 | 0.3–0.5 | stories, narration |
| Angry | 1.15 | +0.2 | 1.0–1.2 | 0.6 | conversational, customer |
| Whisper / tense | 0.8–0.85 | -0.05 | 0.6–0.8 | 0.4 | stories, narration |
| Dramatic narration | 0.95 | -0.1 | 1.0 | 0.5–0.6 | narration, news, ads |
| Warm / friendly | 1.0 | +0.05 | 1.0 | 0.6 | conversational, customer, edtech |

## Language rules

- **Hindi goes in Devanagari.** `मैंने कहा, चलो।` Romanised Hindi (`main ne kaha chalo`) is read by the engine as English letter-strings and comes out wrong. Write native script for the best quality in any Indic language.
- **Hinglish works in Latin script** for the `en-IN` voice, which is how most Indian listeners actually speak: `I told my boss, sir, salary badha dijiye.` Spell the Hindi words the way an Indian English speaker reads them, and keep each sentence's script consistent — never mix Devanagari and Latin inside one word.
- **Numbers, dates and currency need `enable_preprocessing=True`** (or your CLI's `--preprocess` flag), written as they appear in print: `₹5,00,000`, `15/03/2026`, `10,000`. With preprocessing off, `₹5,00,000` is read as a string of digits. To control the wording exactly, write the number in words and leave preprocessing off.
- `language_code` must match the text. Devanagari with `language_code="en-IN"` is a mismatch.
- One `speaker` ID per voice, matched to the model — persona IDs are `<name>_<language>_<style>` and are not shared between models; confirm the exact ID in the voices catalogue before you ship. Keep one request under the character limit (2,500 per REST call) and split long scripts at paragraph boundaries, never mid-sentence, or the emotion breaks at the seam.

## What not to do

- **Do not clone a real person's voice.** Not a celebrity, a politician, a youtuber, a friend. Pick a stock speaker or a licensed persona. This is the one rule with no craft excuse.
- **Do not write words for a real named person.** No invented quotes, statements or opinions attributed to a living person — not for a joke, not for a demo. Write for "your boss", "the shopkeeper", a fictional name.
- **No over-punctuation.** `Wow!!! Really??? ...No way!!!` is not emotion, it is noise: each mark stretches into a longer pause and the line falls apart. One exclamation mark and one ellipsis per paragraph, one dash per sentence.
- No CAPS for emphasis — read as shouting, or spelled out letter by letter. No stage directions in the text (`(laughs)`, `[sad]`, `*whispers*`) — the engine reads them out loud. No emoji either; they are skipped or read as their names.
- Do not stack dials: `pace=1.4, pitch=0.4, loudness=2.0` is not "very happy", it is a damaged file.
- Do not write a punchline and then explain it. Cut the explanation, not the pause.

## Worked examples

Each call is complete; swap the `speaker` ID for one from the voices catalogue for your model. `text` is the whole performance — the punctuation is deliberate.

**1. Funny, about 10 seconds.** Setup in one plain sentence, a question to lift the middle, the ellipsis for the beat, a seven-word punchline; the misdirection is the raise turning into a resignation.

```python
audio = client.text_to_speech.convert(
    text="I asked my boss for a raise. He said, 'You need a raise?' I said yes. He said, 'So do I.' ... And that's how I became a freelancer.",
    language_code="en-IN", model="bulbul:v4-flash", speaker="simran_en_social",
    pace=1.1, pitch=0.1, loudness=1.0, temperature=0.75, enable_preprocessing=True)
```

**2. Sad, about 10 seconds.** One repeated word (chair), a concrete object instead of a feeling, a four-word last sentence. No exclamation, no ellipsis — the full stops do the work.

```python
audio = client.text_to_speech.convert(
    text="She kept his chair. Every evening, she sat beside it and talked about her day. The chair is still there. She isn't.",
    language_code="en-IN", model="bulbul:v4-flash", speaker="shubh_en_stories",
    pace=0.85, pitch=-0.15, loudness=1.0, temperature=0.4, enable_preprocessing=True)
```

**3. Angry.** One word repeated, a dash for the interruption, a flat four-word ending.

```python
audio = client.text_to_speech.convert(
    text="Three times. Three times I asked you. Not once — three times. And you said nothing.",
    language_code="en-IN", model="bulbul:v4-flash", speaker="rahul_en_conversational",
    pace=1.15, pitch=0.2, loudness=1.1, temperature=0.6, enable_preprocessing=True)
```

**4. Whisper / tense.** No exclamation mark anywhere; `loudness` down to 0.7 is the whisper, the ellipses are the held breath.

```python
audio = client.text_to_speech.convert(
    text="Don't turn on the light. ... There's someone in the kitchen. ... He's been there since noon.",
    language_code="en-IN", model="bulbul:v4-flash", speaker="priya_en_stories",
    pace=0.8, pitch=-0.05, loudness=0.7, temperature=0.4, enable_preprocessing=True)
```

**5. Dramatic narration.** Long sentence, colon, short punch as its own sentence.

```python
audio = client.text_to_speech.convert(
    text="There are two kinds of people in this world: the ones who wait for permission, and the ones who start. He started.",
    language_code="en-IN", model="bulbul:v4-flash", speaker="advait_en_narration",
    pace=0.95, pitch=-0.1, loudness=1.0, temperature=0.55, enable_preprocessing=True)
```

**6. Funny in Hindi, Devanagari.** Native script with `language_code="hi-IN"` and Devanagari punctuation; same setup → question → beat → punch shape as example 1.

```python
audio = client.text_to_speech.convert(
    text="मैंने बॉस से कहा, सर, सैलरी बढ़ा दीजिए। बोले, क्यों? मैंने कहा, तीन साल से एक ही सैलरी पर हूँ। बोले ... तो क्या मैं कुछ और करूँ?",
    language_code="hi-IN", model="bulbul:v4-flash", speaker="shubh_hi_ads",
    pace=1.1, pitch=0.1, loudness=1.0, temperature=0.75, enable_preprocessing=True)
```

## Checklist before you send a script

1. Does each line have one job? A sentence that sets up and punches is two sentences.
2. Is the last sentence the shortest one? If not, cut it.
3. Is every pause written as punctuation, not as a line break inside a sentence? One exclamation mark and one ellipsis per paragraph at most.
4. Indic languages in native script; Hinglish in Latin script for `en-IN`; numbers with preprocessing on.
5. Do the dials match the table, and did you move only one of them from the default?
6. No real person's voice, no real person's words, no stage directions, no emoji, no CAPS.
7. Listen to the render once at normal volume before you ship it.

*Note: the repository's own TTS wrapper was not reachable from the writing environment, so the calls above use the Sarvam Python SDK request shape (`client.text_to_speech.convert(...)`). Parameter names and ranges are the documented API ones; if CGI Studio wraps this call, pass the same fields through its wrapper and check the wrapper's argument names in the source first.*
