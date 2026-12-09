# Workspace 2.7 — Expanded Vibe Match

Based on the complete 2.6 project. Existing time limits, chat, music, admin, media, and other game behavior are unchanged.

## Question bank
- 1,500 active question IDs: the 100 from 2.6 plus 1,400 original scenario-based variants across 14 theme families. Each has four distinct answer choices. No third-party question lists were copied.
- Existing questions are append-only; previous match and history IDs remain valid. Ten questions per match, favoring distinct themes when enough unseen questions remain.
- A fresh deck covers 150 full matches without repeated question IDs. Existing consumed history is respected, so the remaining first cycle may be shorter. When exhausted, the deck restarts excluding the immediately previous match. Similar themes or choice wording may recur across distinct prompts. Canceled matches still reserve their assigned IDs as in 2.6.
- The question bank is bundled in the Worker only; the browser receives only the current and completed questions for one match. Future questions and the persistent history remain server-side.
- Random selection uses one random buffer per draw rather than one allocation and crypto call per ID. The existing version-checked D1 game row retains history; no migration or external API required.

## Validation
116/116 offline tests passed on Node 22.16.0, including full 150-match cycle, partial rollover, legacy compatibility, answer privacy, diverse theme selection, and bounded response size. TypeScript syntax-only checks passed for 60 project source files. Local synthetic benchmark: 150 consecutive newQuiz calls took 31.4 ms total in one run; the final history state was 6,753 bytes and first-question quiz view 366 bytes. These are not production latency guarantees. No production build, full typecheck, live browser profiling or real-device multiplayer testing was performed.

Deploy with your existing Wrangler configuration and secrets. Start a new Vibe Match to use the larger deck.
