// engine.js — SOUNDALIKE's rules with no screen attached: building a
// seeded deck of rounds, judging a pick, and scoring it. ui.js draws
// what this decides, and the node test plays whole games through it.

"use strict";

// Classic script (no modules): loaded after words.js and before
// ui.js, so the game also plays opened straight from disk
// (file://), where ES module imports are blocked (round-14
// audit). The node test loads this file and words.js through
// node:vm and reads the same globals the page uses.
const ROUNDS_PER_GAME = 12;
const ROUND_SECONDS = 20;
const BOSS_SECONDS = 15;
const REVENGE_MAX = 3;
const REVENGE_POINTS = 75;

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffled(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

// Typed answers forgive case, apostrophes and stray punctuation
// around the word, so "theyre", "THEY'RE", "they're" and a
// sentence-habit "knight." all count as the same spelling card.
// (Round-12 audit: trailing . , ! ? failed 288/288 typed words.)
function normalizePick(text) {
  return String(text ?? "")
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/^[^a-z]+|[^a-z]+$/g, "");
}

// One round: a set, the word the clue asks for, and the spelling
// cards in play order (the set's words, shuffled). Later rounds hide
// the clue ("sentence" mode) so only the sentence can save you.
function makeRound(set, rng, opts = {}) {
  const targetIndex = Math.floor(rng() * set.words.length);
  const target = set.words[targetIndex];
  const options = shuffled(set.words.map((entry) => entry.w), rng);
  return {
    sound: set.sound,
    set,
    target,
    options,
    tier: set.tier ?? 2,
    mode: opts.mode ?? "clue",
    boss: opts.boss ?? false,
    revenge: opts.revenge ?? false,
    seconds: opts.seconds ?? (opts.boss ? BOSS_SECONDS : ROUND_SECONDS),
  };
}

// A 12-round game that ramps in single steps: rounds 1-4 draw easy
// sets with clues, 5-8 medium sets with clues, round 9 turns tricky
// but keeps the clue (a bridge, so the tier jump and the clue jump
// never land on the same round), rounds 10-11 hide the clue and
// always deal a three-spelling set (the three-way trap is
// guaranteed where the game is hardest, never left to luck), and
// round 12 is the FINAL SOUND — a tricky set (three spellings when
// one is left) at double points on a 15-second clock. The clock
// tightens as the game climbs: 20s, then 18s, then 16s, then 15s.
// `avoid` lists sounds from the player's previous game: draws prefer
// fresh sets and only repeat a sound when its tier pool runs dry,
// so back-to-back games feel new. Daily decks pass no avoid list.
function makeDeck(sets, seed, rounds = ROUNDS_PER_GAME, avoid = []) {
  const rng = makeRng(seed);
  const avoidSet = new Set(avoid);
  const pools = {
    1: shuffled(sets.filter((s) => s.tier === 1), rng),
    2: shuffled(sets.filter((s) => s.tier === 2), rng),
    3: shuffled(sets.filter((s) => s.tier === 3), rng),
  };
  const fallback = shuffled(sets, rng);
  const used = new Set();
  function draw(tier, preferTriple = false) {
    const pool = pools[tier] ?? [];
    const fresh = (s) => !used.has(s.sound) && !avoidSet.has(s.sound);
    let pick = preferTriple
      ? pool.find((s) => fresh(s) && s.words.length === 3) ??
        pool.find((s) => !used.has(s.sound) && s.words.length === 3)
      : undefined;
    pick = pick ?? pool.find(fresh);
    pick = pick ?? pool.find((s) => !used.has(s.sound));
    pick = pick ?? fallback.find(fresh);
    pick = pick ?? fallback.find((s) => !used.has(s.sound));
    if (!pick) throw new Error("not enough homophone sets for a deck");
    used.add(pick.sound);
    return pick;
  }
  const deck = [];
  for (let i = 0; i < rounds; i++) {
    const n = i + 1;
    if (n === rounds) {
      deck.push(makeRound(draw(3, true), rng, { mode: "sentence", boss: true }));
    } else if (n >= 10) {
      deck.push(makeRound(draw(3, true), rng, { mode: "sentence", seconds: 16 }));
    } else if (n === 9) {
      deck.push(makeRound(draw(3), rng, { seconds: 16 }));
    } else if (n >= 5) {
      deck.push(makeRound(draw(2), rng, { seconds: 18 }));
    } else {
      deck.push(makeRound(draw(1), rng));
    }
  }
  return deck;
}

// Daily Sound: one seeded deck per calendar date, the same twelve
// sounds for every player that day, so friends can compare scores
// on identical rounds. The seed is a stable hash of the date text
// ("2026-12-03"), so the same date always deals the same deck and
// the next date deals a different one — no server, no network.
function dailySeed(dateStr) {
  let hash = 2166136261;
  const text = String(dateStr);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1;
}

function makeDailyDeck(sets, dateStr) {
  return makeDeck(sets, dailySeed(dateStr));
}

// After the main game, the pairs that fooled you strike back: up to
// three missed sets return, each asking for a different word of the
// set than the one you missed, so you must spell the other meaning.
// The hardest misses return first — the FINAL SOUND boss, then the
// clue-hidden rounds, then the rest — so the miss that stung most
// is never crowded out by three early warm-up slips.
function makeRevengeRounds(results, seed) {
  const rng = makeRng(seed);
  const missedSets = [];
  const seen = new Set();
  for (const r of results) {
    if (r.verdict.correct || seen.has(r.round.sound)) continue;
    seen.add(r.round.sound);
    missedSets.push(r.round);
  }
  const hardness = (round) => (round.boss ? 0 : round.mode === "sentence" ? 1 : 2);
  missedSets.sort((a, b) => hardness(a) - hardness(b));
  return missedSets.slice(0, REVENGE_MAX).map((round) => {
    const others = round.set.words.filter((entry) => entry.w !== round.target.w);
    const target = others[Math.floor(rng() * others.length)];
    return {
      sound: round.sound,
      set: round.set,
      target,
      options: shuffled(round.set.words.map((entry) => entry.w), rng),
      tier: round.tier,
      mode: "clue",
      boss: false,
      revenge: true,
      seconds: ROUND_SECONDS,
    };
  });
}

// Endless streak mode: one fresh set at a time, no repeats until the
// whole library has been heard, harder sets as the streak grows.
// When the wanted tier runs dry deep into a streak, the next
// hardest tier still unheard steps in — difficulty eases one step
// at a time instead of dropping straight to the easiest sets left.
// Once every sound has been heard the library returns, but never
// the sound just played: usedSounds keeps play order (the caller
// re-adds each pick), so its last entry is the previous round.
// The round carries its real clock (15s shrinking to 10s), so the
// engine and the screen can never disagree about the time left.
function makeEndlessRound(sets, rng, usedSounds, streak) {
  const fresh = sets.filter((s) => !usedSounds.has(s.sound));
  const pool = fresh.length
    ? fresh
    : sets.filter((s) => s.sound !== [...usedSounds].pop());
  const tierWanted = streak >= 8 ? 3 : streak >= 4 ? 2 : 1;
  let pickFrom = pool.filter((s) => s.tier === tierWanted);
  for (let t = tierWanted - 1; t >= 1 && !pickFrom.length; t--) {
    pickFrom = pool.filter((s) => s.tier === t);
  }
  if (!pickFrom.length) pickFrom = pool;
  const set = pickFrom[Math.floor(rng() * pickFrom.length)];
  return makeRound(set, rng, {
    mode: streak >= 6 ? "sentence" : "clue",
    seconds: endlessSeconds(streak),
  });
}

function endlessSeconds(streak) {
  return Math.max(10, 15 - Math.floor(streak / 3));
}

function judgePick(round, pick) {
  const wanted = normalizePick(pick);
  const picked = round.set.words.find((entry) => normalizePick(entry.w) === wanted);
  if (!picked) {
    return {
      kind: "unknown",
      correct: false,
      headline: "That spelling is not on the table",
      detail: "The round is still open and the clock is running — pick a spelling card, or type one of the spellings.",
    };
  }
  if (picked.w === round.target.w) {
    return {
      kind: "correct",
      correct: true,
      headline: `${picked.w.toUpperCase()} — right spelling!`,
      detail: `"${picked.w}" means ${picked.clue}.`,
    };
  }
  return {
    kind: "wrong-word",
    correct: false,
    headline: "Right sound, wrong word!",
    detail: `"${picked.w}" means ${picked.clue}. You needed "${round.target.w}" — ${round.target.clue}.`,
  };
}

function judgeTimeout(round) {
  return {
    kind: "timeout",
    correct: false,
    headline: "Time's up — the sound got away",
    detail: `The answer was "${round.target.w}" — ${round.target.clue}.`,
  };
}

// Scoring: a correct pick pays 100 plus a speed bonus of up to 50
// for the share of the clock still left — an instant answer pays
// the full 50 on every round's clock, half the clock left pays 25
// (round-13 audit: the old flat 2.5-per-second bonus capped at
// 45/40/38 on the 18s/16s/15s clocks, so "up to 50" was false in
// 8 of 12 rounds and identical speed paid less late in the game).
// A streak multiplies the round (streak 3+ pays double, 6+
// triple). The FINAL SOUND boss round pays double again. Revenge
// rounds pay a flat 75 — the prize is clearing the pair, not the
// clock.
function scoreRound(verdict, secondsLeft, streakBefore, round = {}) {
  if (!verdict.correct) return { points: 0, streak: 0, multiplier: 1, speed: 0, bossFactor: 1 };
  const streak = streakBefore + 1;
  if (round.revenge) return { points: REVENGE_POINTS, streak, multiplier: 1, speed: 0, bossFactor: 1 };
  const multiplier = streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
  const roundSeconds = round.seconds ?? ROUND_SECONDS;
  const speed = Math.max(0, Math.min(50, Math.round((50 * secondsLeft) / roundSeconds)));
  const bossFactor = round.boss ? 2 : 1;
  return { points: (100 + speed) * multiplier * bossFactor, streak, multiplier, speed, bossFactor };
}

function streakTitle(streak) {
  if (streak >= 9) return "LEGENDARY EAR";
  if (streak >= 6) return "UNSTOPPABLE";
  if (streak >= 3) return "ON FIRE";
  return "";
}

function gradeFor(correctCount, rounds = ROUNDS_PER_GAME) {
  const share = rounds === 0 ? 0 : correctCount / rounds;
  if (share >= 1) return { grade: "PERFECT EAR", note: "Every sound spelled right. The dictionary fears you." };
  if (share >= 0.8) return { grade: "WORDSMITH", note: "Your ear and your spelling agree — almost always." };
  if (share >= 0.55) return { grade: "SOUND SLEUTH", note: "You catch most impostors. The sneaky pairs remain." };
  if (share >= 0.3) return { grade: "ECHO ROOKIE", note: "The sounds are winning. Study the pairs below and strike back." };
  return { grade: "STATIC", note: "All noise, no signal — yet. The recap below is your training set." };
}

function summarize(results) {
  const correct = results.filter((r) => r.verdict.correct).length;
  const missed = results
    .filter((r) => !r.verdict.correct)
    .map((r) => ({
      sound: r.round.sound,
      needed: r.round.target.w,
      neededClue: r.round.target.clue,
      picked: r.pick,
    }));
  const bestStreak = results.reduce(
    (best, r) => Math.max(best, r.streakAfter ?? 0),
    0,
  );
  const score = results.reduce((sum, r) => sum + r.points, 0);
  // The deck's ceiling: every round answered correctly the instant
  // it appears, streak climbing all the way. Shown next to the
  // score so a result reads as "1,854 of 4,320", not a bare number.
  let maxStreak = 0;
  let maxScore = 0;
  for (const r of results) {
    const info = scoreRound({ correct: true }, r.round.seconds ?? ROUND_SECONDS, maxStreak, r.round);
    maxStreak = info.streak;
    maxScore += info.points;
  }
  return { correct, missed, bestStreak, score, maxScore, ...gradeFor(correct, results.length) };
}

// A result line players can paste anywhere: grade, score, and a
// green/red square per round so friends can read the run at a glance.
function shareText(summary, results, extra = {}) {
  const squares = results.map((r) => (r.verdict.correct ? "🟩" : "🟥")).join("");
  const lines = [
    `SOUNDALIKE — ${summary.grade}`,
    `${summary.correct}/${results.length} spellings · ${summary.score} of ${summary.maxScore} points · best streak ×${summary.bestStreak}`,
    squares,
  ];
  if (extra.daily) {
    // A Daily replay deals the identical deck, so its result is
    // marked practice: only the day's first run is comparable
    // with friends' first runs (round-15 audit: unlimited
    // replays let memorized answers score 4,480 of 4,800 while
    // the share line still claimed a fair comparison).
    lines.push(
      extra.dailyReplay
        ? `Daily Sound · ${extra.daily} — practice replay (first run counts)`
        : `Daily Sound · ${extra.daily} — same deck for every player`,
    );
  }
  if (extra.revengeTotal) {
    lines.push(`Revenge: ${extra.revengeCleared}/${extra.revengeTotal} pairs cleared`);
  }
  if (extra.endlessBest) {
    lines.push(`Endless streak: ${extra.endlessBest} in a row`);
  }
  lines.push("Right sound. Wrong word. Can your ears beat the spelling?");
  return lines.join("\n");
}

// Library counts shown on the start screen and in the README. They
// are computed from the word list itself, so the numbers a player
// reads can never drift from the sets actually in the game.
function libraryStats(sets) {
  return {
    sets: sets.length,
    words: sets.reduce((n, s) => n + s.words.length, 0),
    triples: sets.filter((s) => s.words.length === 3).length,
    bossTriples: sets.filter((s) => s.tier === 3 && s.words.length === 3).length,
  };
}

// What a dealt deck actually contains, measured against the sounds
// of the player's previous game: how many sounds repeat, how many
// three-way sets are in play, and whether the FINAL SOUND boss is
// one the player already faced. The screen stamps these numbers
// next to the round badge, so the fresh-deck promise is a measured
// fact on screen, not a slogan.
function deckReport(deck, previousSounds = []) {
  const prev = new Set(previousSounds);
  const sounds = deck.map((r) => r.sound);
  const repeats = sounds.filter((s) => prev.has(s));
  const boss = deck.find((r) => r.boss) ?? deck[deck.length - 1];
  return {
    sounds,
    repeats,
    repeatCount: repeats.length,
    hasPrevious: previousSounds.length > 0,
    triples: deck.filter((r) => r.set.words.length === 3).length,
    bossSound: boss?.sound ?? null,
    bossRepeat: previousSounds.length > 0 && boss ? prev.has(boss.sound) : null,
  };
}

// The verdict tone for an answer, as data: ui.js plays exactly
// these notes and captions them on screen, so the caption a player
// (or a screenshot) reads always matches the sound that was made.
// Correct: two rising notes; a correct FINAL SOUND adds a third,
// higher one; any miss (wrong word or timeout): one low buzz.
function verdictCue(verdict, round = {}) {
  if (verdict.correct) {
    return round.boss
      ? { kind: "boss-correct", notes: [660, 880, 1320], label: "three rising notes — 660 → 880 → 1320 Hz" }
      : { kind: "correct", notes: [660, 880], label: "two rising notes — 660 → 880 Hz" };
  }
  return {
    kind: verdict.kind === "timeout" ? "timeout" : "wrong",
    notes: [170],
    label: "one low buzz — 170 Hz",
  };
}
