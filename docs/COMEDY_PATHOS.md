# Comedy and pathos: a writing guide for 10-30 second TTS scenes

For AI agents writing a short spoken scene — a funny exchange, a sad monologue — to be voiced by TTS and dropped into a CGI Studio video. Scope: written against `docs/filmschool/09-sound.md`, the only repo file reachable at the time of writing; `04-editing.md` and `05-story.md` could not be read, so nothing here cross-references them, and the `lines.jsonl` field names below are a proposal rather than a repo fact — confirm them against the scene loader before shipping.

## The output contract

One JSON object per utterance, one per line:

```json
{"start": 0.0, "end": 2.4, "speaker": "sunita", "voice": "hi-IN-female", "text": "हमारी शादी को दस साल हो गए।", "emotion": "flat", "pace": "measured", "pitch": "low", "pause_after": 0.3}
```

`text` is what the voice says and nothing else. Everything a performer would do with their face lives in `emotion`, `pace`, `pitch` and `pause_after`. `start`/`end` are seconds from the top of the scene; `pause_after` is the silence between this line and the next. Use a controlled vocabulary so the voice stays consistent: `emotion` from {flat, dry, warm, fond, tired, tight, brittle, quiet, bright, wry}; `pace` from {slow, measured, brisk, clipped, halting}; `pitch` from {low, mid, high, drop, rise} — free text is for humans, a token is what a TTS layer can act on. Each row of a script table in Part 4 maps to exactly one line of `lines.jsonl`.

## Part 1 — The 15-second joke

### Anatomy

A joke is four beats and a clock:

| Beat | Seconds | Job |
|---|---|---|
| Setup | 0.0 – 4.5 | One fact the listener can hold: who, where, what is normal. |
| Beat | 4.5 – 5.5 | Stop. A pause, or a two-word connector. Prediction starts here. |
| Punchline | 5.5 – 11.0 | Break the prediction. One clause. Land on the last word. |
| Tag | 11.0 – 15.0 | One more line that pays the character, not the plot. |

Two properties matter more than the numbers: the setup is always longer than the punchline, because the setup does the work and the punchline spends it; and the punchline ends on its strongest word — never trail off after the surprise, never add a clause that explains it. Budget the clock before you write. Speech runs at roughly 4 to 5 syllables per second in Hindi and 2.5 to 3.5 words per second in English TTS; count, divide, add 0.2–0.4 s between lines, add 0.8–1.4 s wherever you want a beat. Every table in Part 4 is timed this way, so check your own draft the same way. A 15-second scene is 4 to 7 lines. If your draft has nine, it is a 25-second scene and the joke will die of delay.

### The rule of three and the swerve

Two items establish a pattern; the third breaks it. The first two must share shape, length and rhythm — same word order, same stress — because the ear is listening for the pattern, not the words. Then change exactly one thing. Keep the frame, change the content: in the Hindi script below the frame is "पहली बार, X में", "दूसरी बार, Y में", and the third keeps the frame and swaps the content for something outside the category. The listener is still inside the rhythm when the meaning turns, which is why the turn reads as a laugh and not a mistake. Escalate the first two: item one ordinary, item two a little worse, item three off the scale. Three equal items is a list; two equal and one absurd is a joke.

### Misdirection

Give the listener a frame they finish themselves, then let the world contradict it. Two reliable forms. **The promise**: "I'll tell you three things" — the listener settles in for three things, and the third arrives from outside the category implied. **The authority**: a calm, informed voice states the situation, and because the listener has already agreed to believe it, the smallest and least qualified character can contradict it in one line. The gap between the two registers is the joke. The misdirection must be fair: afterwards the audience should see that the answer was in the setup all along. A trick that could not have been caught is a cheat.

### The character-based joke

A joke is funny because a person is consistent, not because a sentence is clever. Name the flaw before you write a word: she keeps score; he defends the wrong detail; he is exacting about something that does not matter at two in the morning. The tag is where the flaw is revealed — the plot is over and he still cannot help himself. Test: could a different character say the tag? If yes, it is a line, not a joke. Cut it or change the character.

### Callbacks

In a 10-30 second scene a callback can only reach back to the first line or two, so you get one and only one. Plant it casually, never flag it. Bring it back in a new context, and let the second appearance mean something different from the first. If the word returns with the same meaning, it is repetition, not a callback. Never explain it afterwards.

### The one-word-too-many rule

The punchline should be shorter than the line that set it up, ideally by a lot. Every word the listener can supply is a word that weakens the line. Test: delete a word; if the meaning survives, it was decoration — delete it, and keep deleting until a deletion breaks the line, then put one word back. The single permitted exception is a word that carries the swerve: "वो भी" in the Hindi script does the turn, and without it the punchline is merely sad. Also forbidden: a character who announces the joke. No "funny, na?", no "I'm joking", no laugh written into the text. If the line needs a label, the line is not working.

## Part 2 — Pathos

### The concrete object

Where a joke breaks a prediction, pathos breaks a defence — and it is built from the same pieces: a pattern, a break, a last word. A feeling has no shape; an object does. A brass dabba with a loose lid. A jam jar of old screws. Choose something small enough to hold and specific enough to see: not "her things" but "a box of salt with a loose lid". Name the object and let it stand for the loss; never name the feeling when the object can carry it.

### The small detail

The detail that proves the love is small, useless and slightly irrational — a receipt for a school fee, kept twenty years, in a salt box. A large detail (a letter, a photograph, a grave) is a cliché the audience has already seen. A small one is a discovery, and a discovery reads as evidence rather than as writing. One detail per scene; a second dilutes the first.

### The unsaid

State the facts and withhold the conclusion. "She kept the receipt." The listener does the arithmetic and arrives at "she loved you" themselves — and it lands harder because they said it, not you. If a line contains "I miss you", "I'm sorry" or "I never told her", cut the line and keep the object. The audience's own sentence is always better than yours.

### The pause before the last line

Put 0.8–1.4 seconds of silence immediately before the final line, and make it a deliberate cue, not a gap. The pause is where the listener finishes the thought and commits to it: without it the last line is information, with it the last line is a verdict. Silence is a layer, and it is only a shock in small doses — one such gap per scene. Do not leave the track genuinely empty; hold a quiet ambience bed under the pause, because a scene with no sound at all reads as a technical fault rather than a held breath. After the last line, leave a second of bed before the cut; never stop the audio on the final word.

### The reversal

A joke turning sad. The mechanism: the joke's own shape is reused and the character stops performing. Set up a rhythm that is clearly comic across two lines, then deliver the third in the same rhythm with something true in it — and add nothing funny afterwards. One reversal per scene; two and the listener feels handled. It must be earned by the setup, not attached to it: the sad line should be the line the comic ones were circling.

### Repetition with a change

Say the same sentence twice and change one word: "माँ उसमें नमक रखती थीं।" becomes "अब मैं उसमें नमक रखती हूँ।" Identical frame, different subject. The change has to be small — a pronoun, a tense, a name; change two things and the listener hears a different sentence and the rhyme is lost. Separate the two occurrences by at least one line, or the second sounds like a mistake rather than a turn. It is the cheapest ending available to you and the most reliable.

## Part 3 — Writing for a TTS voice

### Short lines, one idea per line

One idea per line, one line per JSON object. Eight or nine words is the ceiling for English, ten or eleven syllables for Hindi; split anything longer at the full stop. TTS has no lungs, so punctuation is your only breath: prefer full stops to commas and commas to dashes, and avoid semicolons, parentheses and mid-sentence dashes — if you want a break, end the line and use `pause_after`. Spell out digits, currency and abbreviations the way you want them spoken ("दस", "ten", "ten rupees"), and drop symbols a voice may read literally. Dialogue clarity is the one non-negotiable property of a soundtrack; a line the listener has to replay is a line that failed.

### No stage directions inside the text

Never write `(sighs)`, `[pause]`, `*laughs*` or `— softly —` inside `text`: the voice will read it aloud. A sigh is a sound cue, a pause is `pause_after`, an expression is `emotion`. Anything an actor would do with their body goes in the JSON, never in the sentence.

### Alternating voices

Two characters is the maximum for a 15-second scene — the audience has to learn a voice, and three takes longer than the joke lasts.

- Alternate in strict turn order. A character who speaks twice in a row is a monologue interrupting a scene; if that is the intent, write a monologue instead. Keep the turns short: a turn change costs 0.2–0.3 s of silence and the listener needs a syllable or two to re-identify the speaker.
- Give each character a fixed voice, pitch baseline and pace for the whole scene. The joke lives in the deviation, so the baseline must not move.
- Use a narrator as a third voice only if it frames the whole scene — a documentary voice over a small character. A narrator who speaks only in the middle is a device the listener has to decode at the exact moment they should be laughing. Pick a frame or pick a two-hander; do not mix.

### Rhythm across three lines

Write the syllable counts down before you set the timings. Two patterns do most of the work. **Short, short, long** (4-4-12) builds: two quick beats set a pulse, the third opens out — good for a setup whose punchline is a list, or for a line that swerves. **Long, short, short** (12-4-4) lands: a long sentence establishes, then two small ones hit like hammer taps — the shape of most punchlines and most last lines. The punchline is almost always the shortest line in the scene, and the last line of a sad monologue is almost always the shortest line in the monologue. If your final line is your longest, you have written the explanation instead of the ending.

## Part 4 — Four worked 15-second scripts

### 1. Hindi comedy — "तीन बार" (two characters, rule of three + swerve)

| Time | Speaker | Text | Emotion | Pace | Pitch |
|---|---|---|---|---|---|
| 0.0–2.4 | SUNITA | हमारी शादी को दस साल हो गए। | flat — no smile, stating a fact | measured | low |
| 2.6–4.9 | SUNITA | दस साल में तूने तीन बार फूल दिए। | dry — the count is the point | measured | low |
| 5.1–6.6 | SUNITA | पहली बार, शादी में। | flat — item one, ordinary | brisk | mid |
| 6.8–8.9 | SUNITA | दूसरी बार, भाई की शादी में। | flat — item two, a little worse | brisk | mid |
| 9.2–10.4 | SUNITA | और तीसरी बार, | tight — stops herself, lets it hang | slow | drop |
| 11.2–13.3 | SUNITA | वो भी तेरी माँ ने दिए थे। | quiet — the swerve, no word emphasised | slow | low |
| 13.5–15.0 | RAJESH | मैंने पैसे दिए थे। | earnest — defending the wrong detail | measured | mid |

The swerve is line 6: the frame "तीसरी बार" is kept, the content leaves the category. The tag is line 7 and belongs to a character, not the plot — he has heard the accusation and decided to correct the payment. Two silences: 10.4–11.2 is the beat before the punchline (0.8 s), 13.3–13.5 is the turn change (0.2 s); both are `pause_after` on the line above.

### 2. English comedy — "The fridge" (narrator + one character, misdirection)

| Time | Speaker | Text | Emotion | Pace | Pitch |
|---|---|---|---|---|---|
| 0.0–2.0 | NARRATOR | Two in the morning. The fridge. | dry — nature-documentary calm | slow | low |
| 2.2–4.5 | NARRATOR | He opens it. He looks. He closes it. | flat — three beats, identical weight | brisk | mid |
| 4.8–7.0 | NARRATOR | He does this three times a night. | dry — building the authority | measured | mid |
| 7.3–8.8 | NARRATOR | Scientists are studying him. | flat — the authority overreaches | measured | low |
| 9.1–10.5 | MAN | There's nothing to eat. | tired — a small, sincere complaint | slow | low |
| 10.8–13.1 | NARRATOR | There is a sandwich in the fridge. | flat — no triumph, just the record | measured | drop |
| 13.4–15.0 | MAN | It's not the right sandwich. | earnest — wounded, entirely serious | measured | mid |

Two misdirections stack: the narrator's authority (lines 1–4) is the frame, the character's claim (line 5) is contradicted by the record (line 6). The tag is the character joke — he does not dispute the sandwich, he disputes the sandwich's suitability. That is the flaw: a man with standards at two in the morning.

### 3. Hindi sad monologue — "डिब्बा" (one voice, repetition with a change)

| Time | Speaker | Text | Emotion | Pace | Pitch |
|---|---|---|---|---|---|
| 0.0–1.9 | MEERA | रसोई में एक डिब्बा था। | quiet — telling, not performing | slow | low |
| 2.2–3.8 | MEERA | पीतल का। ढक्कन ढीला। | flat — the object, nothing else | slow | low |
| 4.1–6.2 | MEERA | माँ उसमें नमक रखती थीं। | fond — the only warmth in the scene | measured | mid |
| 6.5–8.1 | MEERA | कल मैंने उसे खोला। | flat — reporting an action | measured | low |
| 8.4–9.8 | MEERA | नीचे एक कागज़ था। | quiet — a discovery, no rise | slow | low |
| 10.1–11.5 | MEERA | पहली फीस की रसीद। | brittle — nearly flat, one crack only | slow | drop |
| 11.5–12.8 | — | *(silence, ambience only)* | — the pause before the last line | — | — |
| 12.8–15.0 | MEERA | अब मैं उसमें नमक रखती हूँ। | quiet — the same sentence, a different woman | slow | low |

Lines 3 and 8 are the same sentence with one word changed, and the scene ends on the second. The receipt is the small detail; the unsaid is that she paid it and kept it and never mentioned it — the script never says so, and must not. The 1.3-second gap is the whole ending; cut it and the last line is only information. Hold the ambience bed through it, and let the bed run out past line 8 rather than cutting on the word.

### 4. English sad monologue — "Screws" (one voice, repetition with a change)

| Time | Speaker | Text | Emotion | Pace | Pitch |
|---|---|---|---|---|---|
| 0.0–2.5 | DEV | My father kept screws in a jam jar. | quiet — matter-of-fact | measured | low |
| 2.8–4.5 | DEV | Not new ones. Old ones. | flat — the correction is the detail | measured | low |
| 4.8–6.5 | DEV | He said you never know. | fond — his voice, not a performance of it | measured | mid |
| 6.8–8.9 | DEV | I cleared the garage on Sunday. | flat — an errand, nothing more | measured | low |
| 9.2–11.2 | DEV | The jar was still there. | quiet — no rise, no crack | slow | low |
| 11.5–12.4 | DEV | Still full. | flat — the shortest line in the scene | slow | drop |
| 12.4–13.4 | — | *(silence, ambience only)* | — the pause before the last line | — | — |
| 13.4–15.0 | DEV | I've started keeping screws. | quiet — the same habit, a different man | slow | low |

"Still full" is the one-word-too-many rule inside a sad scene: two words, and the listener supplies everything the script withholds. Line 8 is the repetition with a change — "kept" becomes "keeping", "he" becomes "I" — and it is the only line that tells you how the speaker feels, without naming a feeling.

## Final check before you ship

1. Count the seconds: syllables ÷ 4.5 (Hindi) or words ÷ 3 (English), plus gaps. Target 10–30 s.
2. Count the lines: four to seven for 15 seconds. Too many? Cut the setup, not the punchline.
3. Is the surprise on the last word, and is the punchline the shortest line in the joke?
4. Delete a word from the punchline. Still works? Delete it. Repeat.
5. Name the flaw. Could another character say the tag? If yes, rewrite it.
6. For pathos: an object you could hold, a detail that is useless, a conclusion you never state.
7. Exactly one silence before the last line, with an ambience bed under it?
8. Is `text` free of brackets, asterisks, dashes, digits and stage directions?
9. Does each character keep one voice, one pitch baseline, one pace throughout?
10. If the scene is a reversal, is there nothing funny after the turn?
