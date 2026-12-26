# My words

Saving from a transcript, practice line or Foundations sheet keeps the original wording, reading, pronunciation, teaching notes and example. Open **My words** to see other encounters and search by reading, meaning, register, tag or note. The book shows other readings of the same spelling where an editor has supplied them. They can have different meanings.

A learner can play an example when the installed course still has the matching recording. Before playing, Aobane checks the model, Japanese line, token position, surface form and kana against the saved example. Changing the English translation alone leaves playback available. A retired or revised line still has its saved text and notes. The downloaded JSON contains source links and example snapshots. It does not embed recordings.

Guest saves stay in this browser. Account saves, edits and archive actions use the existing language notebook and its offline queue. The notebook remains separate from review scheduling.

## Identity and maintenance

The registry in [lexicon.ts](../platform/dictionary/lexicon.ts) assigns Aobane forms to stable language-scoped identities. The tools bundle supplies the spelling lists in [forms.ts](../platform/dictionary/forms.ts). Opening My words loads [lookup.ts](../platform/dictionary/lookup.ts) with the usage and pronunciation tables. Keep this split when adding forms so the dashboard does not load the full dictionary.

- A lexeme uses the language, normalized spelling and editorial role. A reading adds normalized kana. The original spelling and pronunciation stay in each saved example.
- A sense adds a fixed identifier. The primary sense is `@1` for a reviewed spelling, role and reading. Existing greetings retain `@hello` and `@thanks`. A model or topic can select a specific meaning such as `@time` or `@result` for に. Use a slot only when the same line contains multiple meanings.
- Foundations topics use one primary sense per spelling and reading unless the registry explicitly links an entry to a guide role and sense. A kana drill and a grammatical particle remain separate.
- When adding material, register new forms and topics, check for homographs, and reuse a sense identifier only for the same meaning. Keep historical assignments when retiring a source. Give a changed meaning a new cue identifier. Unlisted terms and unresolved homographs fall back to their original gloss-based keys. An English edit to one of these fallback entries can split it until it is reviewed.

The version 1 encounter keys and SQL payload stay unchanged. The notebook resolves historical note keys from saved examples on read. It edits an existing note under its original key so device conflict checks still apply. Multiple notes on the same sense stay independently editable. A historical note that could belong to several meanings stays available separately. Opening the notebook does not rewrite saved records.

Run `node --test tests/word-notebook*.mjs` to exercise the published catalog, glossary changes, legacy notes, language boundaries, playback and export.
