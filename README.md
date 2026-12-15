# Bible reading

A personal, offline Bible reading web app (add to Home Screen in Safari). Reading plan: 516 readings, New Testament first.

- All personal data (progress, notes, highlights, journal) stays on the device. Back up from More › Backup.
- Bible texts are public domain; see `data/translations.json` and `tools/build_bible.py` for sources.
- `data/commentary/` holds the daily commentary, published each morning by a scheduled task.
- The ESV is not included; each reading links to esv.org.
- Offline voice (More › Offline voice): public-domain Piper voices run on the phone with ONNX Runtime Web and eSpeak NG. See `vendor/tts/LICENSES.md`.
