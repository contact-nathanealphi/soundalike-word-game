// test-engine.mjs — plays whole SOUNDALIKE games through engine.js
// with no browser: wins, losses, timeouts, invalid picks, repeated
// words, streak scoring, the difficulty ramp, boss and revenge
// rounds, endless mode, share text and the end-of-game summary.

import { SETS } from '../game/src/words.js';
import {
  ROUNDS_PER_GAME,
  BOSS_SECONDS,
  REVENGE_POINTS,
  makeDeck,
  makeRevengeRounds,
  makeEndlessRound,
  endlessSeconds,
  makeRng,
  normalizePick,
  judgePick,
  judgeTimeout,
  scoreRound,
  streakTitle,
  summarize,
  shareText,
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
// a clue and a sentence containing exactly one blank, plus a tier.
check('at least 70 sets', SETS.length >= 70);
const allSounds = new Set(SETS.map((s) => s.sound));
check('sound labels unique', allSounds.size === SETS.length);
for (const set of SETS) {
  check('set has a sound label', typeof set.sound === 'string' && set.sound.length >= 2);
  check(`set ${set.sound} has a tier 1-3`, [1, 2, 3].includes(set.tier));
  check(`set ${set.sound} has 2-3 words`, set.words.length >= 2 && set.words.length <= 3);
  const spellings = new Set(set.words.map((w) => w.w));
  check(`set ${set.sound} spellings distinct`, spellings.size === set.words.length);
  for (const entry of set.words) {
    check(`"${entry.w}" has a clue`, entry.clue.length > 3);
    check(`"${entry.w}" sentence has one blank`, entry.sentence.split('___').length === 2);
  }
}
for (const tier of [1, 2, 3]) {
  check(`tier ${tier} has at least 12 sets`, SETS.filter((s) => s.tier === tier).length >= 12);
}
check('tier 3 has a three-word set for the boss', SETS.some((s) => s.tier === 3 && s.words.length === 3));
// Known non-homophones must stay out (stress/vowel traps).
const allWords = new Set(SETS.flatMap((s) => s.words.map((w) => w.w)));
check('desert/dessert near-miss excluded', !allWords.has('dessert'));
check('cheek is not paired with cheque', !SETS.some((s) => s.words.some((w) => w.w === 'cheek')));
check('check/cheque pair present', SETS.some((s) => s.words.map((w) => w.w).join() === 'check,cheque'));
// Round-3 content fixes: warm-up tiers hold only everyday pairs, and
// sentences that two spellings could fill stay uniquely decidable.
const tierOf = (w) => SETS.find((s) => s.words.some((e) => e.w === w))?.tier;
check('cache is a tier-2 trap, not warm-up', tierOf('cache') === 2);
check('hole/whole is tier-1 warm-up', tierOf('hole') === 1);
check('tier counts stay 29/42/22',
  SETS.filter((s) => s.tier === 1).length === 29 &&
  SETS.filter((s) => s.tier === 2).length === 42 &&
  SETS.filter((s) => s.tier === 3).length === 22);
const sentenceOf = (w) => SETS.flatMap((s) => s.words).find((e) => e.w === w)?.sentence ?? '';
check('byte sentence is a whole blank, not a suffix', sentenceOf('byte').includes('eight bits of data'));
check('guerilla sentence cannot fit gorilla', sentenceOf('guerilla').includes('ambushed the patrol'));
check('sight sentence cannot fit site', sentenceOf('sight').includes('returned after the operation'));

// Deck shape, determinism and the difficulty ramp.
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
check('rounds 1-4 are tier 1 with clues', deckA.slice(0, 4).every((r) => r.tier === 1 && r.mode === 'clue'));
check('rounds 5-8 are tier 2 with clues', deckA.slice(4, 8).every((r) => r.tier === 2 && r.mode === 'clue'));
check('rounds 9-11 are tier 3 sentence-only', deckA.slice(8, 11).every((r) => r.tier === 3 && r.mode === 'sentence'));
const boss = deckA[11];
check('round 12 is the boss', boss.boss === true && boss.tier === 3 && boss.mode === 'sentence');
check('boss clock is 15s', boss.seconds === BOSS_SECONDS);
check('boss prefers three spellings', boss.options.length === 3);
for (let seed = 1; seed <= 25; seed++) {
  const d = makeDeck(SETS, seed);
  check(`seed ${seed} deck ramps and ends on a boss`, d.length === 12 && d[11].boss && new Set(d.map((r) => r.sound)).size === 12);
}

// Judging: correct, wrong-word, unknown spelling, timeout, and
// typed answers that forgive case and apostrophes.
const round = deckA[0];
const wrongWord = round.options.find((w) => w !== round.target.w);
check('correct pick judged correct', judgePick(round, round.target.w).correct === true);
const wrongVerdict = judgePick(round, wrongWord);
check('homophone pick judged wrong-word', wrongVerdict.kind === 'wrong-word' && !wrongVerdict.correct);
check('wrong-word feedback names both meanings',
  wrongVerdict.detail.includes(round.target.w) && wrongVerdict.detail.includes(wrongWord));
check('unknown spelling judged unknown', judgePick(round, 'zzzqq').kind === 'unknown');
check('unknown feedback says the round is still open', judgePick(round, 'zzzqq').detail.includes('still open'));
check('timeout judged timeout', judgeTimeout(round).kind === 'timeout');
check('normalize strips apostrophes and case', normalizePick("  THEY'RE ") === 'theyre');
const thair = SETS.find((s) => s.sound === 'THAIR');
const thairRound = { sound: 'THAIR', set: thair, target: thair.words[2], options: thair.words.map((w) => w.w) };
check('typed theyre counts as they\'re', judgePick(thairRound, 'theyre').correct === true);
check('typed THEY’RE counts too', judgePick(thairRound, 'THEY’RE').correct === true);

// Scoring: speed bonus bounds, streak multipliers, boss double,
// revenge flat points, streak titles.
check('instant correct pays 150', scoreRound({ correct: true }, 20, 0).points === 150);
check('last-second correct pays ~100', scoreRound({ correct: true }, 0, 0).points === 100);
check('wrong pick pays 0 and resets streak',
  scoreRound({ correct: false }, 20, 5).points === 0 && scoreRound({ correct: false }, 20, 5).streak === 0);
check('streak 3 pays double', scoreRound({ correct: true }, 20, 2).multiplier === 2);
check('streak 6 pays triple', scoreRound({ correct: true }, 20, 5).multiplier === 3);
check('boss correct pays double again', scoreRound({ correct: true }, 15, 0, { boss: true }).points === 276);
check('score exposes its speed breakdown',
  scoreRound({ correct: true }, 20, 0).speed === 50 &&
  scoreRound({ correct: true }, 10, 2).speed === 25 &&
  scoreRound({ correct: true }, 10, 2).points === (100 + 25) * 2 &&
  scoreRound({ correct: true }, 15, 5, { boss: true }).bossFactor === 2 &&
  scoreRound({ correct: false }, 20, 5).speed === 0);
check('revenge clear pays flat 75', scoreRound({ correct: true }, 3, 4, { revenge: true }).points === REVENGE_POINTS);
check('revenge miss pays 0', scoreRound({ correct: false }, 3, 4, { revenge: true }).points === 0);
check('streak titles escalate', streakTitle(3) === 'ON FIRE' && streakTitle(6) === 'UNSTOPPABLE' && streakTitle(9) === 'LEGENDARY EAR' && streakTitle(2) === '');

// Full simulated games: perfect, all-wrong, mixed with timeouts.
function playGame(deck, picker) {
  const results = [];
  let streak = 0;
  for (const r of deck) {
    const pick = picker(r);
    const verdict = pick === null ? judgeTimeout(r) : judgePick(r, pick);
    const info = scoreRound(verdict, 10, streak, r);
    streak = info.streak;
    results.push({ round: r, pick, verdict, points: info.points, streakAfter: streak });
  }
  return { results, summary: summarize(results) };
}

const perfect = playGame(makeDeck(SETS, 11), (r) => r.target.w);
check('perfect game: 12 correct', perfect.summary.correct === 12);
check('perfect game: PERFECT EAR', perfect.summary.grade === 'PERFECT EAR');
check('perfect game: best streak 12', perfect.summary.bestStreak === 12);
check('perfect game: no misses', perfect.summary.missed.length === 0);
check('perfect game: boss round paid double', perfect.results[11].points === (100 + 25) * 3 * 2);

const allWrong = playGame(makeDeck(SETS, 11), (r) => r.options.find((w) => w !== r.target.w));
check('all-wrong game: 0 correct', allWrong.summary.correct === 0);
check('all-wrong game: score 0', allWrong.summary.score === 0);
check('all-wrong game: 12 misses in recap', allWrong.summary.missed.length === 12);

let turn = 0;
const mixed = playGame(makeDeck(SETS, 23), (r) => {
  turn++;
  if (turn % 4 === 0) return null;
  if (turn % 4 === 2) return r.options.find((w) => w !== r.target.w);
  return r.target.w;
});
check('mixed game: 6 correct', mixed.summary.correct === 6);
check('mixed game: recap lists needed words', mixed.summary.missed.every((m) => m.needed && m.neededClue));

// Revenge: missed sets return asking for a different word, max 3.
const revenge = makeRevengeRounds(mixed.results, 5);
check('revenge offers 3 rounds for 6 misses', revenge.length === 3);
const missedBySound = new Map(mixed.results.filter((r) => !r.verdict.correct).map((r) => [r.round.sound, r.round.target.w]));
for (const r of revenge) {
  check(`revenge ${r.sound} is a missed set`, missedBySound.has(r.sound));
  check(`revenge ${r.sound} asks a different word`, r.target.w !== missedBySound.get(r.sound));
  check(`revenge ${r.sound} flagged revenge with clue`, r.revenge === true && r.mode === 'clue');
}
check('perfect game earns no revenge', makeRevengeRounds(perfect.results, 5).length === 0);
const revengeCleared = revenge.map((r) => ({ round: r, pick: r.target.w, verdict: judgePick(r, r.target.w), points: scoreRound(judgePick(r, r.target.w), 10, 0, r).points, streakAfter: 1 }));
check('revenge clears pay 75 each', revengeCleared.every((r) => r.points === 75));

// Endless: fresh sets without repeats, harder tiers as streak grows,
// clock shrinking from 15s toward 10s.
const rng = makeRng(42);
const used = new Set();
const endlessSeen = [];
for (let streak = 0; streak < 20; streak++) {
  const r = makeEndlessRound(SETS, rng, used, streak);
  check(`endless streak ${streak} set is fresh`, !used.has(r.sound));
  used.add(r.sound);
  endlessSeen.push(r);
}
check('endless starts on tier 1', endlessSeen[0].tier === 1);
check('endless reaches tier 3 by streak 8', endlessSeen[8].tier === 3);
check('endless hides clues from streak 6', endlessSeen[6].mode === 'sentence');
check('endless clock shrinks 15 to 10', endlessSeconds(0) === 15 && endlessSeconds(30) === 10);

// Share text: grade line, stats line, one square per round, extras.
const share = shareText(mixed.summary, mixed.results, { revengeTotal: 3, revengeCleared: 2, endlessBest: 7 });
const shareLines = share.split('\n');
check('share names the grade', shareLines[0].includes(mixed.summary.grade));
check('share counts spellings and score', shareLines[1].includes('6/12') && shareLines[1].includes(String(mixed.summary.score)));
check('share has 12 squares', [...shareLines[2]].length === 12);
check('share squares match results', [...shareLines[2]].every((sq, i) => sq === (mixed.results[i].verdict.correct ? '🟩' : '🟥')));
check('share reports revenge and endless', share.includes('Revenge: 2/3') && share.includes('Endless streak: 7'));

console.log(`engine test: ${checks - failures}/${checks} checks passed (${SETS.length} sets)`);
if (failures > 0) process.exit(1);
