# Voice Profiles — Audio Lab
Character voice archetypes for CGI Studio, mapped to Sarvam Bulbul v4-flash TTS parameters.
`VOICE_PROFILES.json` holds the machine-readable set (`gender`, `style`, `speaker_hint` hi/en, `pace`, `pitch`, `description`, `when_to_use`); this file is the how-to.
## Using a profile
The profile is a **starting point**, not a fixed preset — every field can be overridden per line, so tune it by ear.
```bash
S=/scratch/skills/sarvam-speech/scripts
python3 $S/tts.py "एक समय की बात है" --speaker anand_hi_documentary --pace 0.92 --pitch -0.1 --name doc  # exact voice id
python3 $S/tts.py "Long ago, in a valley..." --gender male --style narration --pace 0.92 --pitch -0.1    # script picks the voice
python3 $S/tts.py --lines lines.jsonl    # whole cast: rows of text, id, gender, style, speaker, language, pace
```
| Flag | Range / values | Notes |
|---|---|---|
| `--speaker` | `<name>_<lang>_<style>`, e.g. `roopa_hi_conversational` | Exact v4-flash id; overrides `--gender` and `--style`. |
| `--gender` | `male`, `female` | Ignored when `--speaker` is given. |
| `--style` | narration, stories, kids, ads, news, devotional, conversational, customer, edtech, social | Ignored when `--speaker` is given. |
| `--pace` | 0.5 – 2.0 (1.0 = normal) | Below 1 slower/heavier, above 1 brighter/energetic. |
| `--pitch` | −0.5 – 0.5 (0 = neutral) | Negative deeper, positive lighter. |
## Profiles
| Archetype | Gender | Style | Hindi speaker | English speaker | Pace | Pitch |
|---|---|---|---|---|---|---|
| hero_narrator | male | narration | shubh_hi_stories_dramatic | sarang_en_narration | 1.00 | +0.05 |
| wise_elder | male | narration | ratan_hi_documentary | girish_en_documentary | 0.85 | −0.20 |
| funny_sidekick | male | conversational | kabir_hi_conversational | sunny_en_social | 1.15 | +0.15 |
| villain | male | stories | mukul_hi_suspense | rustom_en_suspense | 0.88 | −0.25 |
| kid | female | kids | chhavi_hi_kids | nupur_en_kids | 1.10 | +0.30 |
| sad_old_man | male | stories | ratan_hi_latenight_warm | shubh_en_audiobook | 0.80 | −0.30 |
| news_anchor | female | news | shreya_hi_news | simran_en_narration | 1.08 | 0.00 |
| robot | female | narration | sanchita_hi_assistant | simran_en_edtech_bot | 0.98 | −0.10 |
| trailer_voice | male | ads | sunny_hi_ads | varun_en_ads | 0.95 | −0.15 |
| documentary_voice | male | narration | anand_hi_documentary | shubh_en_narration | 0.92 | −0.10 |
| **the_studio_voice** | female | conversational | roopa_hi_conversational | sophia_en_conversational | 1.00 | 0.00 |
**the_studio_voice** is the studio's own narrator — the default for assistant output (greetings, status and tool narration, read-backs, onboarding). Use it whenever the studio itself is speaking; the other archetypes are for characters.
## Notes
- Tune by ear: if a line feels off, nudge pace/pitch by ±0.05–0.1, or swap to a sibling speaker for that language (`sarvam-speech/references/voices.md`).
- Write text in its own script (Hindi in Devanagari, English in Latin); romanised Hindi is read as English.
- Hinglish lines work best with an `*_enhi_*` speaker (e.g. `shubh_enhi_companion`); the ids above are the Hindi/English pair only.
- **These are synthetic stock voices from Sarvam's TTS models. No real person's voice is cloned or imitated**, and no profile is a likeness of any individual.
