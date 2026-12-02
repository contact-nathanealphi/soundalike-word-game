// test-engine.mjs — plays whole SOUNDALIKE games through engine.js
// with no browser: wins, losses, timeouts, invalid picks, repeated
// words, streak scoring and the end-of-game summary.

import { SETS } from '../game/src/words.js';
import {
  ROUNDS_PER_GAME,
  makeDeck,
  judgePick,
  judgeTimeout,
  scoreRound,
  summarize,
} from '../game/src/engine.js';

let checks = 0;
let failures = 0;
function check(name, condition) {
  checks++;
  if (!condition) {
    failures++;
    console.error(`FAIL: ${name}`);
  }
}

// Word list sanity: every set has 2-3 distinct spellings, each with
// a clue and a sentence containing exactly one blank.
check('at least 40 sets', SETS.length >= 40);
for (const set of SETS) {
  check('set has a sound label', typeof set.sound === 'string' && set.sound.length >= 2);
  check(`set ${set.sound} has 2-3 words`, set.words.length >= 2 && set.words.length <= 3);
  const spellings = new Set(set.words.map((w) => w.w));
  check(`set ${set.sound} spellings distinct`, spellings.size === set.words.length);
  for (const entry of set.words) {
    check(`"${entry.w}" has a clue`, entry.clue.length > 3);
    check(`"${entry.w}" sentence has one blank`, entry.sentence.split('___').length === 2);
  }
}

// Deck shape and determinism.
const deckA = makeDeck(SETS, 7);
const deckB = makeDeck(SETS, 7);
check('deck has 12 rounds', deckA.length === ROUNDS_PER_GAME);
check('same seed, same deck', JSON.stringify(deckA) === JSON.stringify(deckB));
const deckSounds = new Set(deckA.map((r) => r.sound));
check('no repeated set in a deck', deckSounds.size === deckA.length);
for (const round of deckA) {
  check(`round ${round.sound} target is an option`, round.options.includes(round.target.w));
  check(`round ${round.sound} options match set`, round.options.length === round.set.words.length);
}

// Judging: correct, wrong-word, unknown spelling, timeout.
const round = deckA[0];
const wrongWord = round.options.find((w) => w !== round.target.w);
check('correct pick judged correct', judgePick(round, round.target.w).correct === true);
const wrongVerdict = judgePick(round, wrongWord);
check('homophone pick judged wrong-word', wrongVerdict.kind === 'wrong-word' && !wrongVerdict.correct);
check('wrong-word feedback names both meanings',
  wrongVerdict.detail.includes(round.target.w) && wrongVerdict.detail.includes(wrongWord));
check('unknown spelling judged unknown', judgePick(round, 'zzzqq').kind === 'unknown');
check('timeout judged timeout', judgeTimeout(round).kind === 'timeout');

// Scoring: speed bonus bounds and streak multipliers.
check('instant correct pays 150', scoreRound({ correct: true }, 20, 0).points === 150);
check('last-second correct pays ~100', scoreRound({ correct: true }, 0, 0).points === 100);
check('wrong pick pays 0 and resets streak',
  scoreRound({ correct: false }, 20, 5).points === 0 && scoreRound({ correct: false }, 20, 5).streak === 0);
check('streak 3 pays double', scoreRound({ correct: true }, 20, 2).multiplier === 2);
check('streak 6 pays triple', scoreRound({ correct: true }, 20, 5).multiplier === 3);

// Full simulated games: perfect, all-wrong, mixed with timeouts and
// a repeated same-word pick across rounds.
function playGame(deck, picker) {
  const results = [];
  let streak = 0;
  for (const r of deck) {
    const pick = picker(r);
    const verdict = pick === null ? judgeTimeout(r) : judgePick(r, pick);
    const info = scoreRound(verdict, 10, streak);
    streak = info.streak;
    results.push({ round: r, pick, verdict, points: info.points, streakAfter: streak });
  }
  return summarize(results);
}

const perfect = playGame(makeDeck(SETS, 11), (r) => r.target.w);
check('perfect game: 12 correct', perfect.correct === 12);
check('perfect game: PERFECT EAR', perfect.grade === 'PERFECT EAR');
check('perfect game: best streak 12', perfect.bestStreak === 12);
check('perfect game: no misses', perfect.missed.length === 0);

const allWrong = playGame(makeDeck(SETS, 11), (r) => r.options.find((w) => w !== r.target.w));
check('all-wrong game: 0 correct', allWrong.correct === 0);
check('all-wrong game: score 0', allWrong.score === 0);
check('all-wrong game: 12 misses in recap', allWrong.missed.length === 12);

let turn = 0;
const mixed = playGame(makeDeck(SETS, 23), (r) => {
  turn++;
  if (turn % 4 === 0) return null; // timeout
  if (turn % 4 === 2) return r.options.find((w) => w !== r.target.w);
  return r.target.w;
});
check('mixed game: 6 correct', mixed.correct === 6);
check('mixed game: recap lists needed words', mixed.missed.every((m) => m.needed && m.neededClue));

console.log(`engine test: ${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
