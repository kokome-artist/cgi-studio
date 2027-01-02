# examples/audio_lab

Scripts for the AUDIO LAB (see `docs/AUDIO_LAB.md`).

| file | what it is |
| --- | --- |
| `lines.jsonl` | 8 short emotion samples — funny (Hindi, male + female), sad (Hindi + English), angry, whisper, the studio voice (English + Hindi) |
| `lines_detail.jsonl` | the detailed 3-line narration "4:52" (English + Hindi), pace 0.92 / 0.90 / 0.82 |
| `audio_lab_example.json` | a 5-line, three-character dialogue for `tools/audio_lab.py` |

Run the samples:

```bash
python3 <tts.py> --lines examples/audio_lab/lines.jsonl --format mp3
python3 tools/audio_lab.py examples/audio_lab/audio_lab_example.json --dry-run
bash tools/audio_qc.sh <clip.mp3>
node tests/audio_lab_tests.mjs .
```
