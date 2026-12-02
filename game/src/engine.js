// engine.js — SOUNDALIKE's rules with no screen attached: building a
// seeded deck of rounds, judging a pick, and scoring it. ui.js draws
// what this decides, and the node test plays whole games through it.

export const ROUNDS_PER_GAME = 12;
export const ROUND_SECONDS = 20;

// A small seeded generator so a deck is the same for a given seed
// (the screenshot scenes and the tests rely on that).
export function makeRng(seed) {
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

// One round: a set, the word the clue asks for, and the spelling
// cards in play order (the set's words, shuffled).
export function makeRound(set, rng) {
  const targetIndex = Math.floor(rng() * set.words.length);
  const target = set.words[targetIndex];
  const options = shuffled(set.words.map((entry) => entry.w), rng);
  return { sound: set.sound, set, target, options };
}

export function makeDeck(sets, seed, rounds = ROUNDS_PER_GAME) {
  const rng = makeRng(seed);
  const picked = shuffled(sets, rng).slice(0, rounds);
  return picked.map((set) => makeRound(set, rng));
}

// Judging a pick. Every card sounds right, so a miss is never "wrong
// sound" — it is the right sound with the wrong spelling, and the
// verdict names both meanings so the player learns the pair.
export function judgePick(round, pick) {
  const picked = round.set.words.find((entry) => entry.w === pick);
  if (!picked) {
    return {
      kind: "unknown",
      correct: false,
      headline: "That spelling is not on the table",
      detail: "Pick one of the spelling cards, or type one of them exactly.",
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

export function judgeTimeout(round) {
  return {
    kind: "timeout",
    correct: false,
    headline: "Time's up — the sound got away",
    detail: `The answer was "${round.target.w}" — ${round.target.clue}.`,
  };
}

// Scoring: a correct pick pays 100 plus up to 50 for speed, and a
// streak multiplies the round (streak 3+ pays double, 6+ triple).
export function scoreRound(verdict, secondsLeft, streakBefore) {
  if (!verdict.correct) return { points: 0, streak: 0, multiplier: 1 };
  const streak = streakBefore + 1;
  const multiplier = streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
  const speed = Math.max(0, Math.min(50, Math.round(secondsLeft * 2.5)));
  return { points: (100 + speed) * multiplier, streak, multiplier };
}

export function gradeFor(correctCount, rounds = ROUNDS_PER_GAME) {
  const share = rounds === 0 ? 0 : correctCount / rounds;
  if (share >= 1) return { grade: "PERFECT EAR", note: "Every sound spelled right. The dictionary fears you." };
  if (share >= 0.8) return { grade: "WORDSMITH", note: "Your ear and your spelling agree — almost always." };
  if (share >= 0.55) return { grade: "SOUND SLEUTH", note: "You catch most impostors. The sneaky pairs remain." };
  if (share >= 0.3) return { grade: "ECHO ROOKIE", note: "The sounds are winning. Study the pairs below and strike back." };
  return { grade: "STATIC", note: "All noise, no signal — yet. The recap below is your training set." };
}

// A whole game as data, so the end screen (and the tests) can read
// the recap of missed pairs: target word vs the word picked instead.
export function summarize(results) {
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
  return { correct, missed, bestStreak, score, ...gradeFor(correct, results.length) };
}
