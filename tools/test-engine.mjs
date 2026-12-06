// test-engine.mjs — plays whole SOUNDALIKE games through engine.js
// with no browser: wins, losses, timeouts, invalid picks, repeated
// words, streak scoring, the difficulty ramp, boss and revenge
// rounds, endless mode, share text and the end-of-game summary.

// The game ships as classic scripts (words.js, engine.js,
// ui.js share top-level names) so it also plays from file://,
// where ES module imports are blocked (round-14 audit). This
// test loads the same two files the page loads, in the same
// order, through node:vm and reads the globals they define.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const gameContext = vm.createContext({});
for (const file of ['words.js', 'engine.js']) {
  const source = readFileSync(new URL(`../game/src/${file}`, import.meta.url), 'utf8');
  vm.runInContext(source, gameContext, { filename: file });
}
const {
  SETS,
  ROUNDS_PER_GAME,
  BOSS_SECONDS,
  REVENGE_POINTS,
  makeDeck,
  dailySeed,
  makeDailyDeck,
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
  libraryStats,
  deckReport,
  verdictCue,
} = vm.runInContext(
  '({ SETS, ROUNDS_PER_GAME, BOSS_SECONDS, REVENGE_POINTS, makeDeck, dailySeed, makeDailyDeck, makeRevengeRounds, makeEndlessRound, endlessSeconds, makeRng, normalizePick, judgePick, judgeTimeout, scoreRound, streakTitle, summarize, shareText, libraryStats, deckReport, verdictCue })',
  gameContext,
);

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
check('cheek is not in the library', !SETS.some((s) => s.words.some((w) => w.w === 'cheek')));
// Round-8 fairness fix: check/cheque is dialect-dependent (both
// spellings name the same bank paper somewhere), so the pair is
// out and bridal/bridle takes its tier-2 seat instead.
check('dialect-dependent cheque excluded', !allWords.has('cheque') && !allWords.has('check'));
check('bridal/bridle pair present', SETS.some((s) => s.words.map((w) => w.w).join() === 'bridal,bridle'));
// Round-3 content fixes: warm-up tiers hold only everyday pairs, and
// sentences that two spellings could fill stay uniquely decidable.
const tierOf = (w) => SETS.find((s) => s.words.some((e) => e.w === w))?.tier;
check('cache is a tier-2 trap, not warm-up', tierOf('cache') === 2);
check('hole/whole is tier-1 warm-up', tierOf('hole') === 1);
check('tier counts stay 45/67/48',
  SETS.filter((s) => s.tier === 1).length === 45 &&
  SETS.filter((s) => s.tier === 2).length === 67 &&
  SETS.filter((s) => s.tier === 3).length === 48);
const sentenceOf = (w) => SETS.flatMap((s) => s.words).find((e) => e.w === w)?.sentence ?? '';
check('byte sentence is a whole blank, not a suffix', sentenceOf('byte').includes('eight bits of data'));
check('guerrilla sentence cannot fit gorilla', sentenceOf('guerrilla').includes('ambushed the patrol'));
check('sight sentence cannot fit site', sentenceOf('sight').includes('returned after the operation'));
// Round-8 sentence audit: every rewritten sentence carries a
// marker that fits only its own spelling, never a sound-alike,
// so sentence-only rounds stay decidable without the clue.
check('bridal sentence cannot fit bridle', sentenceOf('bridal').includes('dresses for weddings'));
check('bridle sentence cannot fit bridal', sentenceOf('bridle').includes("horse's head"));
check('dear sentence cannot fit deer', sentenceOf('dear').includes('top of the letter'));
check('cent sentence cannot fit scent or sent', sentenceOf('cent').includes('half a dollar'));
check('guerrilla sentence locks human fighters', sentenceOf('guerrilla').includes('unit ambushed'));
check('gambol sentence cannot fit gamble', sentenceOf('gambol').includes('kicking their heels'));
check('waive sentence cannot fit wave', sentenceOf('waive').includes('pays nothing'));
check('counsel sentence cannot fit council', sentenceOf('counsel').includes('from her lawyer'));
check('wale sentence cannot fit wail or whale', sentenceOf('wale').includes('run in neat ridges'));
check('no sentence is shared by two words',
  new Set(SETS.flatMap((s) => s.words.map((w) => w.sentence))).size === SETS.reduce((n, s) => n + s.words.length, 0));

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
check('rounds 1-4 are tier 1 with clues on a 20s clock', deckA.slice(0, 4).every((r) => r.tier === 1 && r.mode === 'clue' && r.seconds === 20));
check('rounds 5-8 are tier 2 with clues on an 18s clock', deckA.slice(4, 8).every((r) => r.tier === 2 && r.mode === 'clue' && r.seconds === 18));
check('round 9 is the tier-3 bridge: tricky set, clue still on, 16s', deckA[8].tier === 3 && deckA[8].mode === 'clue' && deckA[8].seconds === 16);
check('rounds 10-11 are tier 3 sentence-only on a 16s clock', deckA.slice(9, 11).every((r) => r.tier === 3 && r.mode === 'sentence' && r.seconds === 16));
const boss = deckA[11];
check('round 12 is the boss', boss.boss === true && boss.tier === 3 && boss.mode === 'sentence');
check('boss clock is 15s', boss.seconds === BOSS_SECONDS);
check('boss prefers three spellings', boss.options.length === 3);
for (let seed = 1; seed <= 25; seed++) {
  const d = makeDeck(SETS, seed);
  check(`seed ${seed} deck ramps and ends on a boss`, d.length === 12 && d[11].boss && new Set(d.map((r) => r.sound)).size === 12);
}
// A deck that avoids the previous game's sounds shares no set with
// it, still ramps, and still ends on a fresh three-spelling boss.
for (let seed = 1; seed <= 25; seed++) {
  const prev = makeDeck(SETS, seed);
  const next = makeDeck(SETS, seed + 500, 12, prev.map((r) => r.sound));
  const prevSounds = new Set(prev.map((r) => r.sound));
  check(`seed ${seed} avoid-deck shares no set with the previous game`,
    next.every((r) => !prevSounds.has(r.sound)) && next[11].boss && next[11].options.length === 3);
}
// Even an avoid list covering every tier-1 set cannot break a deck:
// draws fall back to repeating sounds instead of failing.
const allTier1 = SETS.filter((s) => s.tier === 1).map((s) => s.sound);
const starved = makeDeck(SETS, 9, 12, allTier1);
check('avoid list covering a whole tier still deals 12 rounds', starved.length === 12 && starved[11].boss);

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
// Round 12: typed answers also forgive stray punctuation around
// the word (audit: trailing . , ! ? failed 288/288 typed words).
check('normalize strips trailing punctuation', normalizePick('Knight.') === 'knight');
check('normalize strips surrounding punctuation', normalizePick('“knight!”') === 'knight');
check('typed target with period counts', judgePick(round, `${round.target.w}.`).correct === true);
check('typed sibling with period stays wrong-word', judgePick(round, `${wrongWord},`).kind === 'wrong-word');
check('punctuation-only typed stays unknown', judgePick(round, '...').kind === 'unknown');

// Round 13: the blank always stands alone — no sentence glues a
// letter onto it ("___s"), so the word as printed in the sentence
// is exactly the spelling card a player would type. (4 sentences
// rejected their own printed word before this.)
check('no sentence glues a suffix onto the blank',
  SETS.every((s) => s.words.every((e) => !/___[a-z']/i.test(e.sentence))));
check('filled sentence contains the target as a whole word',
  SETS.every((s) => s.words.every((e) => new RegExp(`\\b${e.w.replace(/'/g, "['’]?")}\\b`, 'i').test(e.sentence.replace('___', e.w)))));
check('typed word as printed in its sentence is accepted',
  SETS.every((s) => s.words.every((e) => judgePick({ set: s, target: e }, e.w).correct)));
check('unknown-pick guidance matches the forgiving typed rules',
  !judgePick(round, 'zzzzz').detail.includes('exactly'));

// Scoring: speed bonus bounds, streak multipliers, boss double,
// revenge flat points, streak titles.
check('instant correct pays 150', scoreRound({ correct: true }, 20, 0).points === 150);
check('last-second correct pays ~100', scoreRound({ correct: true }, 0, 0).points === 100);
check('wrong pick pays 0 and resets streak',
  scoreRound({ correct: false }, 20, 5).points === 0 && scoreRound({ correct: false }, 20, 5).streak === 0);
check('streak 3 pays double', scoreRound({ correct: true }, 20, 2).multiplier === 2);
check('streak 6 pays triple', scoreRound({ correct: true }, 20, 5).multiplier === 3);
check('boss correct pays double again', scoreRound({ correct: true }, 15, 0, { boss: true, seconds: 15 }).points === 300);
check('score exposes its speed breakdown',
  scoreRound({ correct: true }, 20, 0).speed === 50 &&
  scoreRound({ correct: true }, 10, 2).speed === 25 &&
  scoreRound({ correct: true }, 10, 2).points === (100 + 25) * 2 &&
  scoreRound({ correct: true }, 15, 5, { boss: true }).bossFactor === 2 &&
  scoreRound({ correct: false }, 20, 5).speed === 0);
check('revenge clear pays flat 75', scoreRound({ correct: true }, 3, 4, { revenge: true }).points === REVENGE_POINTS);
// Round 13: the speed bonus is the share of the round's own clock
// beaten, so "up to 50" is true on every clock (the flat rate
// capped at 45/40/38 on the tighter clocks).
check('instant answer pays full 50 speed on every clock',
  [20, 18, 16, 15, 10].every((s) => scoreRound({ correct: true }, s, 0, { seconds: s }).speed === 50));
check('half the clock left pays 25 speed on any clock',
  [20, 18, 16, 15, 10].every((s) => scoreRound({ correct: true }, s / 2, 0, { seconds: s }).speed === 25));
check('deck ceiling is 4800 (instant-perfect on every clock)',
  summarize(playGame(makeDeck(SETS, 42), (r) => r.target.w).results).maxScore === 4800);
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
check('perfect game: boss round paid double', perfect.results[11].points === (100 + 33) * 3 * 2);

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
// The hardest misses strike back first: a missed FINAL SOUND boss
// leads the revenge queue even when three earlier rounds were also
// missed, and clue-hidden misses outrank warm-up slips.
const bossMissGame = playGame(makeDeck(SETS, 31), (r) =>
  r.boss || r.mode === 'sentence' || r.tier === 1
    ? r.options.find((w) => w !== r.target.w)
    : r.target.w);
const bossRevenge = makeRevengeRounds(bossMissGame.results, 3);
check('revenge leads with the missed boss', bossRevenge[0].boss === false && bossRevenge[0].sound === bossMissGame.results[11].round.sound);
check('revenge queue after the boss holds sentence-mode misses',
  bossRevenge.slice(1).every((r) => bossMissGame.results.find((x) => x.round.sound === r.sound).round.mode === 'sentence'));
check('revenge still caps at 3 rounds', bossRevenge.length === 3);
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
check('share shows the deck ceiling next to the score', shareLines[1].includes(`of ${mixed.summary.maxScore} points`));
check('maxScore is the instant-perfect ceiling above any real score',
  perfect.summary.maxScore > perfect.summary.score && perfect.summary.maxScore > 4000);
check('maxScore is identical for the same deck replayed',
  summarize(perfect.results).maxScore === perfect.summary.maxScore);
check('all-wrong game still reports its deck ceiling', allWrong.summary.maxScore === perfect.summary.maxScore);
check('share has 12 squares', [...shareLines[2]].length === 12);
check('share squares match results', [...shareLines[2]].every((sq, i) => sq === (mixed.results[i].verdict.correct ? '🟩' : '🟥')));
check('share reports revenge and endless', share.includes('Revenge: 2/3') && share.includes('Endless streak: 7'));

// Round-4/5/7 depth, grown in rounds 16-19 and round 117:
// 160 verified sets (358 words), 38 three-way sets, 18 of them
// in tier 3 so the FINAL SOUND boss pool stays deep, and the
// Daily Sound deck — one seeded deck per date.
check('library holds 160 sets', SETS.length === 160);
check('library holds 358 words', SETS.reduce((n, s) => n + s.words.length, 0) === 358);
check('38 three-way sets', SETS.filter((s) => s.words.length === 3).length === 38);
check('18 tier-3 three-way sets for the boss',
  SETS.filter((s) => s.tier === 3 && s.words.length === 3).length === 18);
// Round-7 triple depth: five new three-way sets and three pairs
// grown into triples. Every new sentence carries a marker that
// fits only its own spelling, never a sound-alike.
for (const sound of ['HEEL', 'HOLY', 'WAIL', 'SEAR', 'ROOD']) {
  check(`round-7 triple set ${sound} present`, allSounds.has(sound));
}
check('EYE grew into a three-way set',
  SETS.find((s) => s.sound === 'EYE')?.words.map((w) => w.w).join() === 'eye,I,aye');
check('FOR grew into a three-way set',
  SETS.find((s) => s.sound === 'FOR')?.words.map((w) => w.w).join() === 'for,four,fore');
check('WAIR grew into a three-way set',
  SETS.find((s) => s.sound === 'WAIR')?.words.map((w) => w.w).join() === 'wear,where,ware');
check('aye sentence cannot fit eye or I', sentenceOf('aye').includes('beat the nays'));
check('fore sentence cannot fit for or four', sentenceOf('fore').includes('golfer shouted'));
check('ware sentence cannot fit wear or where', sentenceOf('ware').includes('potter sold'));
check('heal sentence cannot fit heel or he\'ll', sentenceOf('heal').includes('cut on his hand'));
check('heel sentence cannot fit heal or he\'ll', sentenceOf('heel').includes('blister'));
check('he\'ll sentence cannot fit heal or heel', sentenceOf("he'll").includes('be home before dinner'));
check('holy sentence cannot fit wholly or holey', sentenceOf('holy').includes('prayed over'));
check('wholly sentence cannot fit holy or holey', sentenceOf('wholly').includes('agree with your plan'));
check('holey sentence cannot fit holy or wholly', sentenceOf('holey').includes('toes poked out'));
check('wail sentence cannot fit whale or wale', sentenceOf('wail').includes('baby'));
check('whale sentence cannot fit wail or wale', sentenceOf('whale').includes('surfaced'));
check('wale sentence cannot fit wail or whale', sentenceOf('wale').includes('corduroy'));
check('sear sentence cannot fit seer or sere', sentenceOf('sear').includes('steak'));
check('seer sentence cannot fit sear or sere', sentenceOf('seer').includes('warned the king'));
check('sere sentence cannot fit sear or seer', sentenceOf('sere').includes('crackled'));
check('rude sentence cannot fit rued or rood', sentenceOf('rude').includes('interrupt'));
check('rued sentence cannot fit rude or rood', sentenceOf('rued').includes('sold the family farm'));
check('rood sentence cannot fit rude or rued', sentenceOf('rood').includes('carved wooden'));
// The deeper boss pool is reachable, not just listed: across 100
// seeded decks every one of the 15 tier-3 triples takes the boss
// seat at least once, and decks carry three-way sets throughout.
const bossesSeen = new Set();
let tripleTotal = 0;
for (let seed = 1; seed <= 100; seed++) {
  const d = makeDeck(SETS, seed);
  bossesSeen.add(d[11].sound);
  tripleTotal += d.filter((r) => r.set.words.length === 3).length;
}
check('all 18 boss triples reachable across 100 decks', bossesSeen.size === 18);
check('decks average at least 3.5 three-way sets', tripleTotal >= 350);
check('no word appears in two sets', allWords.size === SETS.reduce((n, s) => n + s.words.length, 0));
for (const sound of ['CENSER', 'EWE', 'SEAS']) {
  check(`round-5 boss set ${sound} present`, allSounds.has(sound));
}
check('WEATHER grew into a three-way boss set',
  SETS.find((s) => s.sound === 'WEATHER')?.words.map((w) => w.w).join() === 'weather,whether,wether');
check('sensor sentence cannot fit censor or censer', sentenceOf('sensor').includes('motion'));
// Round 117 depth: two pairs grown into triples (gnu, whey)
// and four new three-way sets (DOO, TOAD, KORD, NEED); every
// new sentence carries a marker that fits only its own spelling.
check('KNEW grew into a three-way set',
  SETS.find((s) => s.sound === 'KNEW')?.words.map((w) => w.w).join() === 'knew,new,gnu');
check('WAY grew into a three-way set',
  SETS.find((s) => s.sound === 'WAY')?.words.map((w) => w.w).join() === 'way,weigh,whey');
check('TOAD grew into a three-way set',
  SETS.find((s) => s.sound === 'TOAD')?.words.map((w) => w.w).join() === 'toad,towed,toed');
check('gnu sentence cannot fit knew or new', sentenceOf('gnu').includes('zebras'));
check('whey sentence cannot fit way or weigh', sentenceOf('whey').includes('cheese curds'));
check('toed sentence cannot fit toad or towed', sentenceOf('toed').includes('sloth'));
check('guerrilla is the spelling on the card', allWords.has('guerrilla') && !allWords.has('guerilla'));
check('gorilla sentence cannot fit guerrilla', sentenceOf('gorilla').includes('at the zoo'));
check('mail sentence cannot fit male', sentenceOf('mail').includes('full of letters'));
check('DOO is a three-way set',
  SETS.find((s) => s.sound === 'DOO')?.words.map((w) => w.w).join() === 'do,dew,due');
check('dew sentence cannot fit do or due', sentenceOf('dew').includes('grass at dawn'));
check('due sentence cannot fit do or dew', sentenceOf('due').includes('rent is'));
check('KORD is a three-way set',
  SETS.find((s) => s.sound === 'KORD')?.words.map((w) => w.w).join() === 'cord,chord,cored');
check('chord sentence cannot fit cord or cored', sentenceOf('chord').includes('piano'));
check('cored sentence cannot fit cord or chord', sentenceOf('cored').includes('apples'));
check('NEED is a three-way set',
  SETS.find((s) => s.sound === 'NEED')?.words.map((w) => w.w).join() === 'need,knead,kneed');
check('knead sentence cannot fit need or kneed', sentenceOf('knead').includes('ten minutes'));
check('kneed sentence cannot fit need or knead', sentenceOf('kneed').includes('until it was smooth'));
check('read sentence locks the past tense', sentenceOf('read').includes('last night'));
for (const sound of ['HEER', 'OW-ER', 'WHOSE', 'HAY', 'HI', 'IN', 'BEET', 'MAYN',
  'DOO', 'HAWL', 'RAP', 'WITCH', 'AIL', 'BAIL', 'BAWL', 'BOR', 'CHIL-EE', 'KREEK',
  'DOE', 'FUR', 'FOWL', 'TOAD', 'KORD', 'NEED', 'RED', 'KAN-UN', 'KOMPLIMENT',
  'KUR-UNT', 'GILT', 'MAR-SHUL', 'ROTE', 'RUNG']) {
  check(`round-117 set ${sound} present`, allSounds.has(sound));
}
check('censer sentence cannot fit censor or sensor', sentenceOf('censer').includes('incense smoke'));
check('ewe sentence cannot fit yew or you', sentenceOf('ewe').includes('nursed her lamb'));
check('you sentence cannot fit ewe or yew', sentenceOf('you').includes('winner of the raffle'));
check('seize sentence cannot fit seas or sees', sentenceOf('seize').includes('rope'));
check('whether sentence cannot fit weather or wether', sentenceOf('whether').includes('do not know'));
check('wether sentence cannot fit weather or whether', sentenceOf('wether').includes('grazed'));
for (const sound of ['FEET', 'FLEE', 'GRATE', 'PALE', 'RING', 'SEAM', 'SOAR', 'WHINE',
  'CUE', 'EARN', 'IDLE', 'LEEK', 'PIER', 'PROFIT', 'SLAY', 'TEEM', 'FLU',
  'ALTAR', 'BAZAAR', 'BERTH', 'CEREAL', 'COUNSEL', 'GAMBLE', 'NAVAL', 'PEDAL', 'PRAISE']) {
  check(`round-4 set ${sound} present`, allSounds.has(sound));
}
// Round 10 fairness fixes: root/route only merges in some accents
// (route is "rowt" for many speakers), so DYE replaces ROOT; no
// clue may contain a sibling spelling (buy/passed once did); the
// clue-hidden rounds always deal a three-spelling set; endless
// falls back to the hardest tier still unheard, not the easiest.
check('round-10 set DYE present', allSounds.has('DYE'));
check('round-10 dialect-dependent ROOT removed', !allSounds.has('ROOT'));
check('dye sentence cannot fit die', sentenceOf('dye').includes('red'));
check('die sentence cannot fit dye', sentenceOf('die').includes('Plants'));
let siblingClueLeaks = 0;
for (const s of SETS) {
  for (const w of s.words) {
    for (const other of s.words) {
      if (other !== w && new RegExp(`\\b${other.w.toLowerCase()}\\b`).test(w.clue.toLowerCase())) siblingClueLeaks++;
    }
  }
}
check('no clue contains a sibling spelling', siblingClueLeaks === 0);
let sentenceTriples = 0;
let minTriples = 99;
for (let seed = 1; seed <= 200; seed++) {
  const d = makeDeck(SETS, seed * 7919);
  if (d[9].options.length === 3 && d[10].options.length === 3) sentenceTriples++;
  minTriples = Math.min(minTriples, d.filter((r) => r.set.words.length === 3).length);
}
check('clue-hidden rounds always deal three spellings (200 seeds)', sentenceTriples === 200);
check('every deck holds at least 3 three-way sets (200 seeds)', minTriples >= 3);
const tier3Used = new Set(SETS.filter((s) => s.tier === 3).map((s) => s.sound));
check('endless falls back to tier 2 when tier 3 is heard out',
  makeEndlessRound(SETS, makeRng(5), tier3Used, 20).tier === 2);
const tier32Used = new Set(SETS.filter((s) => s.tier >= 2).map((s) => s.sound));
check('endless falls back to tier 1 only when tiers 3+2 are heard out',
  makeEndlessRound(SETS, makeRng(5), tier32Used, 20).tier === 1);
// Round-11 fixes: no sentence may contain a sibling spelling
// ("too" once sat in "...hot to eat", printing its own rival);
// endless rounds carry their real clock (the engine once said 20s
// while the screen ran 15s shrinking to 10s); and after all 128
// sounds are heard, the previous sound never comes straight back.
let siblingSentenceLeaks = 0;
for (const s of SETS) {
  for (const w of s.words) {
    for (const other of s.words) {
      if (other !== w && new RegExp(`\\b${other.w.toLowerCase()}\\b`).test(w.sentence.toLowerCase())) siblingSentenceLeaks++;
    }
  }
}
check('no sentence contains a sibling spelling', siblingSentenceLeaks === 0);
check('too sentence cannot fit to or two', sentenceOf('too').includes('hot for lunch'));
let endlessClockOk = true;
{
  const clockRng = makeRng(11);
  const clockUsed = new Set();
  for (let streak = 0; streak <= 30; streak++) {
    const r = makeEndlessRound(SETS, clockRng, clockUsed, streak);
    if (r.seconds !== endlessSeconds(streak)) endlessClockOk = false;
    clockUsed.add(r.sound);
  }
}
check('endless rounds carry their real clock (15s shrinking to 10s)', endlessClockOk);
{
  const exRng = makeRng(99);
  const exUsed = new Set();
  const seq = [];
  let immediate = 0;
  let prev = null;
  for (let i = 0; i < 300; i++) {
    const r = makeEndlessRound(SETS, exRng, exUsed, i);
    if (r.sound === prev) immediate++;
    prev = r.sound;
    seq.push(r.sound);
    // Play-order bookkeeping, as ui.js does: re-adding moves the
    // sound to the end of the heard list.
    exUsed.delete(r.sound);
    exUsed.add(r.sound);
  }
  check('endless hears all 160 sounds before any repeat', new Set(seq.slice(0, 160)).size === 160);
  check('endless never repeats the previous sound after exhaustion', immediate === 0);
}
// New sentences stay uniquely decidable in sentence-only rounds:
// each marker fits only its own spelling, never its sound-alike.
check('gambol sentence cannot fit gamble', sentenceOf('gambol').includes('Lambs'));
check('flue sentence cannot fit flu or flew', sentenceOf('flue').includes('Smoke rose'));
check('petal sentence cannot fit pedal or peddle', sentenceOf('petal').includes('fell from the rose'));
check('preys sentence cannot fit praise or prays', sentenceOf('preys').includes('owl'));
check('queue sentence cannot fit cue', sentenceOf('queue').includes('tickets'));
check('bizarre sentence cannot fit bazaar', sentenceOf('bizarre').includes('talking fish'));
check('navel sentence cannot fit naval', sentenceOf('navel').includes("baby's"));
// Daily Sound: same date, same deck; next date, different deck;
// every date of 2027 deals a valid ramping deck ending on a
// three-spelling boss, and no two dates share a deck.
check('daily seed is stable', dailySeed('2026-12-03') === dailySeed('2026-12-03'));
check('daily seed changes with the date', dailySeed('2026-12-03') !== dailySeed('2026-12-04'));
check('same date deals the same daily deck',
  JSON.stringify(makeDailyDeck(SETS, '2026-12-03')) === JSON.stringify(makeDailyDeck(SETS, '2026-12-03')));
check('next date deals a different daily deck',
  JSON.stringify(makeDailyDeck(SETS, '2026-12-03')) !== JSON.stringify(makeDailyDeck(SETS, '2026-12-04')));
const dailyDecks = new Set();
let dailyValid = 0;
for (let day = 0; day < 365; day++) {
  const d = new Date(Date.UTC(2027, 0, 1 + day));
  const dateStr = d.toISOString().slice(0, 10);
  const deck = makeDailyDeck(SETS, dateStr);
  const valid = deck.length === 12 &&
    new Set(deck.map((r) => r.sound)).size === 12 &&
    deck.slice(0, 4).every((r) => r.tier === 1 && r.mode === 'clue' && r.seconds === 20) &&
    deck.slice(4, 8).every((r) => r.tier === 2 && r.mode === 'clue' && r.seconds === 18) &&
    deck[8].tier === 3 && deck[8].mode === 'clue' && deck[8].seconds === 16 &&
    deck.slice(9, 11).every((r) => r.tier === 3 && r.mode === 'sentence' && r.seconds === 16) &&
    deck[11].boss === true && deck[11].options.length === 3 && deck[11].seconds === 15;
  if (valid) dailyValid++;
  dailyDecks.add(deck.map((r) => r.sound).join(','));
}
check('all 365 daily decks of 2027 are valid ramps', dailyValid === 365);
check('all 365 daily decks of 2027 are distinct', dailyDecks.size === 365);
const dailyShare = shareText(mixed.summary, mixed.results, { daily: '2026-12-03' });
check('daily share names the date', dailyShare.includes('Daily Sound · 2026-12-03'));
check('plain share has no daily line', !share.includes('Daily Sound'));

// On-screen proof numbers (round 6): the library counts, deck
// report and verdict cue the UI stamps/captions must be computed
// from the real sets and decks — never hand-typed claims.
const stats = libraryStats(SETS);
check('libraryStats sets = 160', stats.sets === 160);
check('libraryStats words = 358', stats.words === 358);
check('libraryStats triples = 38', stats.triples === 38);
check('libraryStats boss triples = 18', stats.bossTriples === 18);
check('libraryStats matches SETS length', stats.sets === SETS.length);
check('libraryStats words recount', stats.words === SETS.reduce((n, s) => n + s.words.length, 0));

const prevSounds = makeDeck(SETS, 4242).map((r) => r.sound);
for (const seed of [1, 7, 42, 99, 1234]) {
  const rep = deckReport(makeDeck(SETS, seed, ROUNDS_PER_GAME, prevSounds), prevSounds);
  check(`deckReport seed ${seed}: fresh deck has 0 repeats`, rep.repeatCount === 0 && rep.repeats.length === 0);
  check(`deckReport seed ${seed}: hasPrevious true`, rep.hasPrevious === true);
  check(`deckReport seed ${seed}: boss is new`, rep.bossRepeat === false);
  check(`deckReport seed ${seed}: 12 sounds`, rep.sounds.length === 12);
}
const staged = deckReport(makeDeck(SETS, 7, ROUNDS_PER_GAME, prevSounds), prevSounds);
check('staged shot deck: boss PRAISE', staged.bossSound === 'PRAISE');
check('staged shot deck: triples counted', staged.triples === makeDeck(SETS, 7, ROUNDS_PER_GAME, prevSounds).filter((r) => r.set.words.length === 3).length);
const firstGame = deckReport(makeDeck(SETS, 7), []);
check('first game: no previous', firstGame.hasPrevious === false && firstGame.bossRepeat === null && firstGame.repeatCount === 0);
const returning = deckReport(makeDeck(SETS, 7), [makeDeck(SETS, 7)[11].sound, 'ZZZ-NOT-A-SOUND']);
check('returning boss detected', returning.bossRepeat === true && returning.repeatCount === 1);
const dailyRep = deckReport(makeDailyDeck(SETS, '2026-12-03'), []);
check('daily 2026-12-03: boss CAR-UT', dailyRep.bossSound === 'CAR-UT');
check('daily 2026-12-03: 5 three-way sets', dailyRep.triples === 5);
check('daily report: no freshness claim', dailyRep.hasPrevious === false);

const cueOk = verdictCue({ correct: true, kind: 'correct' }, {});
check('cue correct: two rising notes', cueOk.kind === 'correct' && cueOk.notes.join(',') === '660,880');
const cueBoss = verdictCue({ correct: true, kind: 'correct' }, { boss: true });
check('cue boss-correct: three notes', cueBoss.kind === 'boss-correct' && cueBoss.notes.join(',') === '660,880,1320');
const cueWrong = verdictCue({ correct: false, kind: 'wrong-word' }, {});
check('cue wrong: one low buzz', cueWrong.kind === 'wrong' && cueWrong.notes.join(',') === '170');
const cueTimeout = verdictCue({ correct: false, kind: 'timeout' }, {});
check('cue timeout: one low buzz', cueTimeout.kind === 'timeout' && cueTimeout.notes.join(',') === '170');
check('cue labels name the frequencies',
  cueOk.label.includes('660') && cueBoss.label.includes('1320') && cueWrong.label.includes('170'));

// Round-14 audit guards: article agreement, deck guarantees at
// scale, fresh-deck repeats at scale, sentence-opening blanks,
// and sound-label/target independence (the big sound word must
// never leak which spelling is wanted).
{
  // a/an before the blank must match the shared sound's onset:
  // vowel onsets take "an", except /w/ and /j/ onsets spelled
  // with vowel letters (ONE, EWE) which take "a", and silent-h
  // or vowel onsets spelled with consonants which take "an".
  const aSoundLabels = new Set(['ONE', 'EWE', 'YOU']);
  const anSoundWords = new Set(['hour', 'heir', 'honest', 'honor', 'aisle', 'isle']);
  let articleChecked = 0;
  let articleBad = 0;
  for (const set of SETS) {
    for (const entry of set.words) {
      const m = entry.sentence.match(/\b(a|an)\s+___/i);
      if (!m) continue;
      articleChecked++;
      let want = /^[AEIOU]/.test(set.sound) ? 'an' : 'a';
      if (aSoundLabels.has(set.sound)) want = 'a';
      if (anSoundWords.has(entry.w.toLowerCase())) want = 'an';
      if (m[1].toLowerCase() !== want) articleBad++;
    }
  }
  check('a/an sentences exist to guard', articleChecked === 34);
  check('a/an agrees with the sound in all 34 sentences', articleBad === 0);

  // Sentence-opening blanks: the UI capitalizes the filled
  // word; the data side of the guard is that every such
  // sentence really opens with the blank (no hidden prefix).
  const opening = SETS.flatMap((s) => s.words).filter((e) => e.sentence.startsWith('___'));
  check('17 sentences open with the blank', opening.length === 17);
  check('opening blanks fill with a capitalizable word',
    opening.every((e) => /^[A-Za-z]/.test(e.w)));

  // Deck guarantees over 2,000 seeds: at least the three
  // guaranteed three-way rounds, boss always three-way, no
  // repeated sound inside a deck.
  let minTriples = 99;
  let bossBad = 0;
  let dupBad = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    const deck = makeDeck(SETS, seed);
    minTriples = Math.min(minTriples, deck.filter((r) => r.set.words.length === 3).length);
    if (deck[11].set.words.length !== 3) bossBad++;
    if (new Set(deck.map((r) => r.sound)).size !== 12) dupBad++;
  }
  check('every deck holds at least 3 three-way sets (2000 seeds)', minTriples >= 3);
  check('boss is always three-way (2000 seeds)', bossBad === 0);
  check('no deck repeats a sound (2000 seeds)', dupBad === 0);

  // Fresh decks steer fully around the previous game at scale.
  let repeatBad = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const prev = makeDeck(SETS, seed * 7 + 1).map((r) => r.sound);
    const deck = makeDeck(SETS, seed * 13 + 5, ROUNDS_PER_GAME, prev);
    if (deck.some((r) => prev.includes(r.sound))) repeatBad++;
  }
  check('fresh decks repeat 0 sounds vs last game (500 pairs)', repeatBad === 0);

  // The sound label equals a member spelling in 110 sets; that
  // member must be the target at the chance rate (1/2 pairs,
  // 1/3 triples), never more often — the label carries no leak.
  let labelRounds = 0;
  let labelTarget = 0;
  let labelExpected = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    for (const round of makeDeck(SETS, seed)) {
      const hit = round.set.words.find((e) => normalizePick(e.w) === normalizePick(round.sound));
      if (!hit) continue;
      labelRounds++;
      labelExpected += 1 / round.set.words.length;
      if (hit.w === round.target.w) labelTarget++;
    }
  }
  check('label-member target rate matches chance within 1.5pt',
    Math.abs(labelTarget / labelRounds - labelExpected / labelRounds) < 0.015);
}

// ---- round-15 audit guards -------------------------------------------
// Daily replay marking: a replay's share line must say practice,
// a first run's must keep the fair-comparison wording.
{
  const firstShare = shareText(mixed.summary, mixed.results, { daily: '2026-12-03' });
  const replayShare = shareText(mixed.summary, mixed.results, { daily: '2026-12-03', dailyReplay: true });
  check('daily first-run share keeps fair-comparison line',
    firstShare.includes('Daily Sound · 2026-12-03 — same deck for every player'));
  check('daily replay share is marked practice',
    replayShare.includes('Daily Sound · 2026-12-03 — practice replay (first run counts)'));
  check('daily replay share drops the fair-comparison claim',
    !replayShare.includes('same deck for every player'));
}

// Revenge contract: built from the main game's results, revenge
// deals exactly min(3, main misses) rounds and only sounds the
// main game missed — the count the results button promises.
// (ui.js filters endless entries out before calling; the smoke
// test drives that flow end to end.)
{
  let turn = 0;
  const twoMiss = playGame(makeDeck(SETS, 7), (round) =>
    turn++ < 2 ? round.options.find((w) => w !== round.target.w) : round.target.w,
  );
  const dealt = makeRevengeRounds(twoMiss.results, 99);
  const mainMissSounds = twoMiss.results.filter((r) => !r.verdict.correct).map((r) => r.round.sound);
  check('revenge deals exactly the promised 2 rounds for 2 main misses', dealt.length === 2);
  check('revenge sounds are main-game misses only',
    dealt.every((r) => mainMissSounds.includes(r.sound)));
}

console.log(`engine test: ${checks - failures}/${checks} checks passed (${SETS.length} sets)`);
if (failures > 0) process.exit(1);
