# NoteSlay AI

Paste lecture notes, get a summary, flashcards, a quiz and a spaced-repetition
study plan, 100% in your browser. No account, no API key, no network calls:
your notes never leave your device.

Built for **SLAY HACKS 2026** (education / responsible AI).

## Run it

Open `index.html` in any browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000/#demo  (demo auto-loads sample notes)
```

## Test it

```bash
node test.mjs   # ALL TESTS PASSED
```

## How the AI works (and its limits)

`core.js` is a small local extractive-NLP engine:

- **Summarisation**: term-frequency sentence ranking with a position bonus.
  It only reuses sentences you wrote, so it cannot hallucinate facts.
- **Flashcards**: definition detection ("X is …", "X adalah …") plus cloze
  cards built from top keywords.
- **Quiz**: multiple choice generated from cloze cards, distractors drawn
  from the notes' own vocabulary.
- **Study plan**: expanding-interval spaced repetition (day 0, 1, 2, 4 …).
- **Export**: full results as JSON, flashcards as Anki-ready TSV
  (Front/Back/Tags, plain text) for spaced repetition in Anki.

English and Indonesian stopwords are both handled. Limits: extractive only
(no paraphrasing), quality depends on notes having clear definition
sentences, and it is a study aid, not a substitute for the source material.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | UI (no build step, no dependencies) |
| `core.js` | NLP engine, runs in browser and Node |
| `test.mjs` | Node test suite |

## License

MIT
