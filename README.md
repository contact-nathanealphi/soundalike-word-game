# SOUNDALIKE — Right sound. Wrong word.

A homophone spelling game for the make.fun bounty "Build a Word Game People Want to Play".

## The wordplay

English is full of words that sound identical but are spelled differently and mean different things — *knight* and *night*, *flour* and *flower*, *their*, *there* and *they're*. Your ears cannot tell them apart; only the spelling can. SOUNDALIKE turns that trap into the game: every answer card sounds correct, so the challenge is matching the spelling to the meaning, not hearing the word.

## How to play

1. Each round shows a sound ("SOUNDS LIKE: NITE"), a meaning clue ("a soldier in armor with a sword") and a sentence with a blank.
2. Pick the spelling that matches the meaning — click a card, press keys 1–3, or type the word and press Enter. You have 20 seconds.
3. A correct spelling pays 100 points plus a speed bonus; a wrong pick tells you what that spelling actually means ("Right sound, wrong word!"). Streaks of 3+ pay double, 6+ triple.
4. The 12 rounds ramp up: warm-up pairs, then sound traps, then hard rounds with the clue hidden, and a FINAL SOUND boss round that pays double in 15 seconds.
5. After 12 rounds you get a grade (from STATIC to PERFECT EAR), a recap of every pair that fooled you, and a copyable result to challenge a friend. The pairs that fooled you strike back in revenge rounds (each asks for the other meaning), and an endless streak mode runs until your first miss.
6. **Daily Sound** deals one seeded deck per day — the same 12 sounds for every player that day, stamped with the date on the results screen so friends can compare scores on identical rounds.

## Run it

Serve `game/` with any static file server and open `index.html`. No build step, no network, no install. The hand-in program is `main.ts` (Node 22, standard library only): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier.

## Layout

- `game/index.html` — the page: sound card, spelling cards, score board, rules.
- `game/style.css` — the listening-booth look; big type, feedback in words as well as color.
- `game/src/words.js` — 120 homophone sets (260 words, 20 of them three-way) in three difficulty tiers, each with clues and sentences.
- `game/src/engine.js` — deck building (including the date-seeded Daily Sound deck), judging and scoring with no screen attached.
- `game/src/ui.js` — drawing rounds, input, the clock, start and end screens.
- `tools/test-engine.mjs` — plays whole games through the engine in Node.
- `tools/shots.mjs` — renders the entry screenshots and smoke-tests a full game in a browser.

MIT licensed.
