# SOUNDALIKE — Right sound. Wrong word.

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/contact-nathanealphi/soundalike-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/contact-nathanealphi/soundalike-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A homophone spelling game for the make.fun bounty "Build a Word Game People Want to Play".

## The wordplay

English is full of words that sound identical but are spelled differently and mean different things — *knight* and *night*, *flour* and *flower*, *their*, *there* and *they're*. Your ears cannot tell them apart; only the spelling can. SOUNDALIKE turns that trap into the game: every answer card sounds correct, so the challenge is matching the spelling to the meaning, not hearing the word.

## How to play

1. Each round shows a sound ("SOUNDS LIKE: NITE"), a meaning clue ("a soldier in armor with a sword") and a sentence with a blank.
2. Pick the spelling that matches the meaning — click a card, press keys 1–3, or type the word and press Enter (typed answers forgive case, apostrophes and stray punctuation, so "knight." counts). The whole game plays from the keyboard: Tab reaches every button, 1–3 picks a card, Enter advances. On a phone the layout stacks into one column with tap targets at least 44px tall, the score and clock stay pinned at the top while you scroll between the clue and the cards, and the type box never lets the keyboard autocorrect your spelling. You have 20 seconds at first, less as the rounds harden. The clock runs on real time — switching tabs cannot stretch a round.
3. A correct spelling pays 100 points plus a speed bonus of up to 50 for the share of the clock you beat, measured at the exact moment you answer — an instant answer pays the full 50 on every round's clock, half the clock left pays 25; a wrong pick tells you what that spelling actually means ("Right sound, wrong word!"). Streaks of 3+ pay double, 6+ triple. A verdict tone confirms each answer — two rising notes for a right spelling (three on the boss), one low buzz for a miss — and the feedback box captions the exact tone played, or says plainly when the browser paused audio and no tone played; mute it on the start screen or with the SOUND button (top right).
4. The 12 rounds ramp up in single steps: warm-up pairs, sound traps, a tricky round that keeps its clue, then hard rounds with the clue hidden — the clock tightening from 20s to 16s as you climb — and a FINAL SOUND boss round that pays double in 15 seconds. A fresh deck steers around the sounds of your previous game, so back-to-back games stay new — the FRESH DECK stamp under the round badge reports the deck's measured repeat count, and the boss round names whether its FINAL SOUND is new to you or a returning boss.
5. After 12 rounds you get a grade (from STATIC to PERFECT EAR), your score against the deck's ceiling ("1,604 of 4,800 points"), a deck line naming what the deck held (its three-way count and FINAL SOUND boss), a recap of every pair that fooled you, and a copyable result to challenge a friend. The hardest pairs that fooled you strike back first in revenge rounds (each asks for the other meaning and pays a flat +75; revenge and endless points are tallied separately from the 12-round score), and an endless streak mode runs until your first miss, hearing all 160 sounds before any repeats.
6. **Daily Sound** deals one seeded deck per UTC day — the same 12 sounds for every player worldwide that day, stamped with the date on the results screen so friends can compare scores on identical rounds. Your first Daily run each day is the one that counts: the game remembers the attempt (from your first answer) and marks any replay of the same deck as practice on the stamp, the results deck line and the share text, so a memorized second run never passes as a fair first score.

## Run it

Open `game/index.html` in a browser — double-clicking the file works, the game is plain classic scripts with no modules to block — or serve `game/` with any static file server. No build step, no network, no install. The hand-in program is `main.ts` (Node 22, standard library only): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier.

## Layout

- `game/index.html` — the page: sound card, spelling cards, score board, rules.
- `game/style.css` — the listening-booth look; big type, feedback in words as well as color.
- `game/src/words.js` — 160 homophone sets (358 words, 38 of them three-way, 18 in the boss tier) in three difficulty tiers, each with clues and sentences.
- `game/src/engine.js` — deck building (including the date-seeded Daily Sound deck), judging and scoring with no screen attached.
- `game/src/ui.js` — drawing rounds, input, the clock, start and end screens. The three scripts are classic scripts loaded in that order (words, engine, ui), sharing top-level names, so the page also plays opened straight from disk.
- `tools/test-engine.mjs` — plays whole games through the engine in Node (loads words.js and engine.js through `node:vm`, the same files in the same order as the page).
- `tools/shots.mjs` — renders the entry screenshots and smoke-tests a full game in a browser.

MIT licensed.
