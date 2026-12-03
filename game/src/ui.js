// ui.js — SOUNDALIKE's screen: draws the rounds engine.js decides,
// takes clicks, keys and typed spellings, runs the clock, and shows
// the start, results, revenge and endless screens. The ?shot=
// scenes stage real game states for the entry screenshots (same
// code, seeded deck).

"use strict";

// Classic script (no modules): words.js (SETS) and engine.js
// (deck building, judging, scoring) load before this file and
// share their top-level names, so the game also plays opened
// straight from disk (file://), where ES module imports are
// blocked (round-14 audit: the module build showed a dead
// placeholder page from disk).

const el = (id) => document.getElementById(id);
const els = {
  score: el("hud-score"),
  streak: el("hud-streak"),
  round: el("hud-round"),
  time: el("hud-time"),
  timerFill: el("timerfill"),
  soundWord: el("sound-word"),
  badge: el("round-badge"),
  deckStamp: el("deck-stamp"),
  soundBars: el("sound-bars"),
  clueText: el("clue-text"),
  sentenceLine: el("sentence-line"),
  options: el("options"),
  typeForm: el("type-form"),
  typeInput: el("type-input"),
  feedback: el("feedback"),
  nextBtn: el("next-btn"),
  overlay: el("overlay"),
  dots: el("progress-dots"),
  dotsLabel: el("dots-label"),
  streakMeter: el("streak-meter"),
  heardChips: el("heard-chips"),
  tipLine: el("tip-line"),
  ladder: el("streak-ladder"),
  pairLesson: el("pair-lesson"),
  soundBtn: el("sound-btn"),
  topbar: el("topbar"),
  timerbar: el("timerbar"),
  stage: el("stage"),
  rules: el("rules"),
};

// While the start/results overlay is up, the game behind it is
// inert: keyboard focus cannot wander onto covered controls
// (round-12 audit: 4 tabs to reach Start, results focus sat on
// the covered Next button). Showing the overlay also hands
// focus to its primary button; hiding it hands focus back to
// the round's type box (see startGame/nextRound).
function setOverlayVisible(visible) {
  els.overlay.hidden = !visible;
  for (const node of [els.topbar, els.timerbar, els.stage, els.rules]) {
    node.inert = visible;
  }
}

const TIPS = [
  "Tip: say both spellings out loud — they sound identical. Trust the clue, not your ears.",
  "Tip: read the sentence with each spelling in the blank. Only one meaning fits.",
  "Tip: a streak of 3 pays double. Slow down for one round to protect it.",
  "Tip: hard rounds hide the clue — the sentence alone decides.",
  // Round-14 audit: this tip claimed typing "is faster" — typing
  // averages 5.5 keystrokes against one click, so it steered
  // players to the slower input and cost them speed bonus.
  "Tip: clicking a card is the quickest answer; typing the spelling works too.",
  "Tip: the FINAL SOUND pays double. Save your sharpest spelling for it.",
];

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
// A fixed ?seed= keeps screenshots and tests reproducible; a plain
// visit deals a fresh deck every load so replays stay surprising.
const seed = params.has("seed")
  ? Number(params.get("seed")) || 7
  : Math.floor(Math.random() * 1e9) + 1;

// Today's date as YYYY-MM-DD in UTC — the Daily Sound seed. UTC,
// not the player's local date, so at any instant every player
// worldwide is on the same Daily deck (local dates span up to
// three calendar days across timezones).
function utcTodayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const state = {
  phase: "main", // main | revenge | endless
  dailyDate: null, // set while a Daily Sound game is running
  dailyReplay: false, // today's Daily was already attempted: this run is practice
  deck: [],
  index: 0,
  results: [],
  revengeRounds: [],
  revengeResults: [],
  endlessRng: null,
  endlessUsed: new Set(),
  endlessStreak: 0,
  endlessBest: 0,
  endlessBestScore: 0, // best endless score of the session, kept across replays
  revengeScore: 0, // revenge points live here, never in the 12-round score
  endlessScore: 0,
  endlessRound: null,
  endlessOver: false,
  score: 0,
  streak: 0,
  secondsLeft: ROUND_SECONDS,
  roundSeconds: ROUND_SECONDS,
  deadlineMs: 0, // wall-clock deadline of the round in play
  timerId: null,
  answered: false,
  playing: false,
  soundOn: true,
  audioCtx: null,
  previousSounds: [], // sounds of the player's previous regular game
  report: null, // deckReport of the current main deck
  lastCue: null, // verdict cue actually played for the last answer
};

function currentRound() {
  if (state.phase === "endless") return state.endlessRound;
  if (state.phase === "revenge") return state.revengeRounds[state.index];
  return state.deck[state.index];
}

function totalRounds() {
  if (state.phase === "revenge") return state.revengeRounds.length;
  return ROUNDS_PER_GAME;
}

// The 12-round game's own results. Endless rounds also land in
// state.results (their chips and streak share the screen), so
// anything that speaks for the main game — the summary, the
// revenge pool, the revenge chips — reads through this filter.
// (Round-15 audit: revenge built from the unfiltered list dealt
// a third round for a pair missed only in endless, while its
// button promised the main game's two.)
function mainResults() {
  return state.results.filter((r) => !r.round.revenge && !r.round.endless);
}

// Tiny WebAudio beeps, made in code — no audio files, no network.
function beep(freq, at, dur, type = "sine") {
  if (!state.soundOn || !state.audioCtx) return;
  const t = state.audioCtx.currentTime + at;
  const osc = state.audioCtx.createOscillator();
  const gain = state.audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(state.audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

// Plays the verdict tone engine.js describes and returns the cue
// that was actually scheduled, so the feedback caption can name
// the exact sound made. Returns null when nothing was played
// (sound off, or no audio in this browser) — the caption then
// says so instead of claiming a tone.
function playVerdictSound(verdict, round) {
  const cue = verdictCue(verdict, round);
  if (!state.soundOn || !state.audioCtx) return null;
  // A suspended context (autoplay policy, an interrupted tab)
  // schedules notes nobody hears; claiming the tone then would
  // caption a sound that never played (round-15 audit: with a
  // suspended context the caption still read "Verdict tone: two
  // rising notes"). Ask it to resume for the next answer and
  // report no tone for this one.
  if (state.audioCtx.state !== "running") {
    try {
      const resumed = state.audioCtx.resume();
      if (resumed && resumed.catch) resumed.catch(() => {});
    } catch {
      // resume is best-effort; the caption stays honest either way
    }
    return null;
  }
  if (cue.kind === "correct" || cue.kind === "boss-correct") {
    beep(660, 0, 0.12);
    beep(880, 0.1, 0.16);
    if (cue.kind === "boss-correct") beep(1320, 0.22, 0.2);
  } else {
    beep(170, 0, 0.22, "sawtooth");
  }
  return cue;
}

function ensureAudio() {
  if (!state.audioCtx) {
    try {
      state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      state.audioCtx = null;
    }
  }
  if (state.audioCtx?.state === "suspended") {
    const resumed = state.audioCtx.resume();
    if (resumed && resumed.catch) resumed.catch(() => {});
  }
}

// Every sound toggle on screen (the HUD button and the one on
// each overlay card) shows the same state, in words and in
// aria-pressed, so a screen-reader player hears the state the
// button's label alone ("Toggle game sound") never carried
// (round-14 audit: aria-pressed was missing, and the HUD button
// sat inert under the start overlay, so muting before the first
// timed round was impossible).
function syncSoundButtons() {
  els.soundBtn.textContent = state.soundOn ? "SOUND ON" : "SOUND OFF";
  els.soundBtn.setAttribute("aria-pressed", String(state.soundOn));
  for (const btn of document.querySelectorAll(".sound-toggle")) {
    btn.textContent = state.soundOn ? "Sound: ON — tap to mute" : "Sound: OFF — tap to unmute";
    btn.setAttribute("aria-pressed", String(state.soundOn));
  }
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  syncSoundButtons();
  if (state.soundOn) ensureAudio();
}

els.soundBtn.addEventListener("click", toggleSound);

function badgeText(round) {
  if (state.phase === "revenge") return "REVENGE — THE PAIR STRIKES BACK · +75";
  if (state.phase === "endless") return `ENDLESS — STREAK ×${state.endlessStreak} · ONE MISS ENDS IT`;
  const daily = state.dailyDate ? "DAILY SOUND · " : "";
  if (round.boss) return `${daily}FINAL SOUND — DOUBLE POINTS · 15 SECONDS`;
  if (round.mode === "sentence") return `${daily}ROUND ${state.index + 1} · HARD — SENTENCE ONLY, NO CLUE`;
  if (round.tier === 1) return `${daily}ROUND ${state.index + 1} · WARM-UP`;
  if (round.tier === 3) return `${daily}ROUND ${state.index + 1} · TRICKY PAIRS — CLUE STILL ON`;
  return `${daily}ROUND ${state.index + 1} · SOUND TRAPS`;
}

// The deck stamp under the round badge: measured facts about the
// deck in play, recomputed from state.report (deckReport of the
// actual deck vs the player's previous game). A regular deck
// reports its real repeat count; the boss round adds whether this
// FINAL SOUND is new to the player or a returning boss. A Daily
// deck reports its seed instead — it never claims freshness.
function deckStampText(round) {
  if (state.phase === "revenge") return "REVENGE DECK · HARDEST MISSES FIRST";
  if (state.phase === "endless") {
    const total = libraryStats(SETS).sets;
    const heard = state.endlessUsed.size;
    return heard >= total
      ? `ENDLESS · ALL ${total} SOUNDS HEARD · SOUNDS RETURN, NEVER TWICE IN A ROW`
      : `ENDLESS · ${heard}/${total} SOUNDS HEARD · NO REPEATS YET`;
  }
  if (state.dailyDate) {
    return state.dailyReplay
      ? `DAILY DECK ${state.dailyDate} (UTC) · PRACTICE REPLAY — FIRST RUN COUNTS`
      : `DAILY DECK ${state.dailyDate} (UTC) · SAME 12 SOUNDS FOR ALL PLAYERS`;
  }
  const report = state.report;
  if (!report || !report.hasPrevious) {
    return round?.boss ? "FRESH DECK · FIRST GAME · FIRST BOSS" : "FRESH DECK · FIRST GAME — 12 NEW SOUNDS";
  }
  const repeats = `${report.repeatCount} REPEAT${report.repeatCount === 1 ? "" : "S"} VS LAST GAME`;
  if (round?.boss) {
    return `FRESH DECK · ${repeats} · BOSS ${report.bossRepeat ? "RETURNS" : "IS NEW"}: ${report.bossSound}`;
  }
  return `FRESH DECK · ${repeats}`;
}

function renderProgress() {
  const list =
    state.phase === "revenge" ? state.revengeResults : state.results;
  const total = state.phase === "endless" ? 0 : totalRounds();
  els.dotsLabel.textContent =
    state.phase === "revenge"
      ? "YOUR REVENGE ROUNDS"
      : state.phase === "endless"
        ? "ENDLESS STREAK"
        : "YOUR 12 SOUNDS";
  els.dots.innerHTML = "";
  if (state.phase === "endless") {
    const dot = document.createElement("span");
    dot.className = "dot dot-now dot-wide";
    dot.textContent = `×${state.endlessStreak}`;
    els.dots.append(dot);
  } else {
    for (let i = 0; i < total; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      const result = list[i];
      if (result) dot.classList.add(result.verdict.correct ? "dot-good" : "dot-bad");
      else if (state.playing && i === state.index) dot.classList.add("dot-now");
      dot.textContent = result ? (result.verdict.correct ? "✓" : "✗") : String(i + 1);
      els.dots.append(dot);
    }
  }
  const title = streakTitle(state.streak);
  const nextMultiplier = state.streak >= 5 ? 3 : state.streak >= 2 ? 2 : 1;
  // Revenge pays a flat +75 with no streak multiplier, so its meter
  // says exactly that (and the separate tally) instead of promising
  // the main game's 2×/3×.
  els.streakMeter.textContent =
    state.phase === "revenge"
      ? `Revenge pays a flat +75 per cleared pair · cleared ${state.revengeResults.filter((r) => r.verdict.correct).length}/${state.revengeRounds.length} · +${state.revengeScore} revenge points, tallied separately`
      : state.phase === "endless"
        ? `Endless streak ×${state.endlessStreak} — best ×${state.endlessBest}`
        : state.streak === 0
          ? "Streak ×0 — 3 in a row pays double"
          : `Streak ×${state.streak}${title ? ` · ${title}` : ""} — next correct pays ${nextMultiplier}×`;
  els.heardChips.innerHTML = "";
  const chips = state.phase === "revenge" ? [...mainResults(), ...state.revengeResults] : list;
  const shown = state.phase === "endless" ? chips.slice(-8) : chips;
  if (shown.length === 0) {
    const chip = document.createElement("span");
    chip.className = "chip chip-empty";
    chip.textContent = "none yet — your first sound is playing";
    els.heardChips.append(chip);
  } else {
    for (const r of shown) {
      const chip = document.createElement("span");
      chip.className = `chip ${r.verdict.correct ? "chip-good" : "chip-bad"}`;
      chip.textContent = `${r.round.sound} → ${r.round.target.w}`;
      els.heardChips.append(chip);
    }
  }
}

function renderHud() {
  // The HUD score is the 12-round score (the number friends
  // compare); endless shows its own tally only while it runs.
  els.score.textContent = String(state.phase === "endless" && state.playing ? state.endlessScore : state.score);
  els.streak.textContent = `×${state.phase === "endless" ? state.endlessStreak : state.streak}`;
  els.round.textContent = !state.playing
    ? `–/${ROUNDS_PER_GAME}`
    : state.phase === "endless"
      ? `∞ ${state.endlessStreak + 1}`
      : `${state.index + 1}/${totalRounds()}`;
  els.time.textContent = `${Math.ceil(state.secondsLeft)}s`;
  const share = Math.max(0, state.secondsLeft / state.roundSeconds);
  els.timerFill.style.width = `${share * 100}%`;
  els.timerFill.classList.toggle("low", state.secondsLeft <= 5 && state.playing && !state.answered);
}

function renderRound() {
  const round = currentRound();
  els.badge.textContent = badgeText(round);
  els.badge.classList.toggle("badge-boss", !!round.boss);
  els.badge.classList.toggle("badge-hard", round.mode === "sentence" && !round.boss);
  els.deckStamp.textContent = deckStampText(round);
  els.deckStamp.classList.toggle("stamp-daily", !!state.dailyDate && state.phase === "main");
  els.deckStamp.classList.toggle("stamp-boss", !!round.boss && state.phase === "main");
  els.soundBars.classList.remove("bars-good", "bars-bad");
  els.soundWord.textContent = round.sound;
  els.clueText.textContent =
    round.mode === "sentence"
      ? "hidden — trust the sentence"
      : round.target.clue;
  els.sentenceLine.innerHTML = "";
  const parts = round.target.sentence.split("___");
  els.sentenceLine.append(`“${parts[0]}`);
  const blank = document.createElement("span");
  blank.id = "blank";
  blank.textContent = "_____";
  els.sentenceLine.append(blank, `${parts[1] ?? ""}”`);

  els.options.innerHTML = "";
  round.options.forEach((word, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option";
    btn.dataset.word = word;
    const key = document.createElement("span");
    key.className = "key";
    key.textContent = String(i + 1);
    const label = document.createElement("span");
    label.textContent = word;
    const mark = document.createElement("span");
    mark.className = "verdict-mark";
    btn.append(key, label, mark);
    btn.addEventListener("click", () => answer(word));
    els.options.append(btn);
  });

  els.feedback.innerHTML = "";
  els.nextBtn.hidden = true;
  els.typeInput.value = "";
  els.typeInput.disabled = false;
  els.tipLine.textContent = TIPS[(state.phase === "endless" ? state.endlessStreak : state.index) % TIPS.length];
  // The streak ladder advertises the main game's multipliers;
  // revenge pays flat, so the ladder stays hidden there.
  els.ladder.hidden = state.phase === "revenge";
  for (const step of els.ladder.querySelectorAll(".ladder-step")) {
    step.classList.toggle("lit", state.streak >= Number(step.dataset.at));
  }
  els.pairLesson.hidden = true;
  els.pairLesson.innerHTML = "";
  state.answered = false;
  state.roundSeconds = round.seconds ?? ROUND_SECONDS;
  state.secondsLeft = state.roundSeconds;
  renderHud();
  renderProgress();
  startClock();
}

// The clock runs on wall time, not tick counts: each tick derives
// the time left from a fixed deadline, so a throttled background
// tab cannot stretch a 20-second round, and returning to the tab
// re-checks the deadline at once.
function tickClock() {
  if (!state.playing || state.answered) return;
  state.secondsLeft = Math.max(0, (state.deadlineMs - performance.now()) / 1000);
  renderHud();
  if (state.secondsLeft <= 0) answer(null);
}

function startClock() {
  stopClock();
  if (shot) return;
  state.deadlineMs = performance.now() + state.roundSeconds * 1000;
  state.timerId = setInterval(tickClock, 100);
}

// Hand the keyboard to the new round without letting the focus
// scroll the page: a plain focus() scrolled the phone viewport
// to the type box, pushing the sound, clue, sentence and timer
// off-screen at the very moment the clock started (round-14
// audit: scrollY 698 at 360x640, HUD time at y=-523). Focus
// lands with preventScroll, and the page returns to the top so
// the round is read from its first line; the sticky header
// keeps the clock visible while the player scrolls to answer.
function focusRoundInput() {
  els.typeInput.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function stopClock() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function showFeedback(verdict, pointsInfo, round) {
  const box = document.createElement("div");
  box.className = `feedback-box ${verdict.correct ? "good" : "bad"}`;
  const head = document.createElement("p");
  head.className = "feedback-head";
  head.textContent = `${verdict.correct ? "✓" : verdict.kind === "unknown" ? "↻" : "✗"} ${verdict.headline}`;
  const detail = document.createElement("p");
  detail.className = "feedback-detail";
  detail.textContent = verdict.detail;
  box.append(head, detail);
  if (verdict.correct && pointsInfo) {
    const pts = document.createElement("p");
    pts.className = "feedback-points";
    const title = streakTitle(pointsInfo.streak);
    // Show the arithmetic, not just the total: base + speed, then
    // the streak and boss multipliers that were applied.
    let breakdown;
    if (round?.revenge) {
      breakdown = "revenge cleared";
    } else {
      breakdown = `100 + ${pointsInfo.speed} speed`;
      if (pointsInfo.multiplier > 1) breakdown = `(${breakdown}) ×${pointsInfo.multiplier} streak`;
      if (pointsInfo.bossFactor > 1) breakdown = `${breakdown} ×2 FINAL SOUND`;
    }
    pts.textContent = `+${pointsInfo.points} points (${breakdown}${title ? ` · ${title}` : ""})`;
    box.append(pts);
  }
  // Caption the verdict tone that was actually played (state.lastCue
  // is set by answer() from playVerdictSound's return). When no tone
  // was played, the caption says why instead of claiming one. An
  // unknown spelling keeps the round open and plays no tone, so it
  // gets no caption.
  if (verdict.kind !== "unknown") {
    const cueLine = document.createElement("p");
    cueLine.className = "cue-line";
    cueLine.textContent = state.lastCue
      ? `♪ Verdict tone: ${state.lastCue.label}`
      : !state.soundOn
        ? "♪ Sound off — verdict tones muted"
        : state.audioCtx
          ? "♪ Audio paused by the browser — verdict tone not played"
          : "♪ Verdict tones unavailable in this browser";
    box.append(cueLine);
  }
  els.feedback.innerHTML = "";
  els.feedback.append(box);
}

function markOptions(pick) {
  const round = currentRound();
  for (const btn of els.options.querySelectorAll(".option")) {
    btn.disabled = true;
    const mark = btn.querySelector(".verdict-mark");
    if (btn.dataset.word === round.target.w) {
      btn.classList.add("correct");
      mark.textContent = "✓ ANSWER";
    } else if (btn.dataset.word === pick) {
      btn.classList.add("wrong");
      mark.textContent = "✗ YOUR PICK";
    }
  }
  const blank = document.getElementById("blank");
  if (blank) {
    // A blank that opens its sentence takes a capital when the
    // answer fills it, the way the printed sentence would read
    // (round-14 audit: 16 of the 17 sentence-opening blanks
    // displayed lowercase — "you're going to love this.").
    // Display only: judging still uses the card's spelling.
    const opensSentence = round.target.sentence.trimStart().startsWith("___");
    const w = round.target.w;
    blank.textContent = opensSentence ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  }
}

function answer(pick) {
  if (!state.playing || state.answered) return;
  // Score the click at the moment it lands, not at the last
  // 100ms tick: the tick value is up to 100ms stale, which paid
  // a speed point the player had not earned in 12-25% of
  // answers (up to 6 points with streak and boss multipliers)
  // and let clicks up to 100ms past the deadline still count
  // (round-14 audit). A click at or past the deadline is a
  // timeout, exactly as the wall clock says. Staged screenshot
  // scenes run no timer (timerId null) and keep their staged
  // secondsLeft.
  if (state.timerId !== null) {
    state.secondsLeft = Math.max(0, (state.deadlineMs - performance.now()) / 1000);
    if (state.secondsLeft <= 0 && pick !== null) pick = null;
  }
  const round = currentRound();
  const verdict = pick === null ? judgeTimeout(round) : judgePick(round, pick);
  if (verdict.kind === "unknown") {
    showFeedback(verdict, null, round);
    return;
  }
  state.answered = true;
  // The day's Daily attempt counts from its first answer: a
  // restart after seeing answers is a practice replay, while a
  // misclicked start with no answer yet stays a first run.
  if (state.dailyDate && state.phase === "main" && state.results.length === 0) {
    markDailyAttempted(state.dailyDate);
  }
  stopClock();
  state.lastCue = playVerdictSound(verdict, round);
  // The sound bars echo the verdict tone visually: green pulse for
  // a right spelling, red for a miss — the same verdict the tone
  // announces, visible even with the sound off.
  els.soundBars.classList.remove("bars-good", "bars-bad");
  void els.soundBars.offsetWidth;
  els.soundBars.classList.add(verdict.correct ? "bars-good" : "bars-bad");
  const pointsInfo = scoreRound(verdict, state.secondsLeft, state.streak, round);
  const entry = {
    round,
    pick,
    verdict,
    points: pointsInfo.points,
    streakAfter: pointsInfo.streak,
  };
  if (state.phase === "endless") {
    state.results.push(entry);
    if (verdict.correct) {
      state.endlessStreak += 1;
      state.endlessBest = Math.max(state.endlessBest, state.endlessStreak);
      // Endless points live in their own tally: the 12-round score
      // stays the 12-round score, so results and Daily Sound
      // comparisons are never inflated by endless play.
      state.endlessScore += pointsInfo.points;
      state.endlessBestScore = Math.max(state.endlessBestScore, state.endlessScore);
    } else {
      state.endlessOver = true;
    }
    state.streak = pointsInfo.streak;
  } else if (state.phase === "revenge") {
    state.revengeResults.push(entry);
    state.streak = pointsInfo.streak;
    // Revenge points are tallied separately, as the results screen
    // and README state — the 12-round score never absorbs them.
    state.revengeScore += pointsInfo.points;
  } else {
    state.results.push(entry);
    state.streak = pointsInfo.streak;
    state.score += pointsInfo.points;
  }
  markOptions(pick);
  showFeedback(verdict, pointsInfo, round);
  renderProgress();
  els.pairLesson.innerHTML =
    `<p class="mini-kicker">THE ${round.sound} FAMILY — SAME SOUND, DIFFERENT WORDS</p>` +
    round.set.words
      .map((entry2) => `<p class="lesson-line"><strong>${entry2.w}</strong> = ${entry2.clue}</p>`)
      .join("");
  els.pairLesson.hidden = false;
  els.ladder.hidden = true;
  els.typeInput.disabled = true;
  els.nextBtn.hidden = false;
  els.nextBtn.textContent =
    state.phase === "endless"
      ? state.endlessOver
        ? "See your streak →"
        : "Next sound →"
      : state.index + 1 >= totalRounds()
        ? "See your results →"
        : "Next sound →";
  renderHud();
  // Hand the keyboard to Next without letting focus scroll the
  // page: a plain focus() yanked the phone viewport to the
  // button and clipped the verdict headline above the fold
  // (round-15 audit: feedback head at y=-31 on a 320px phone).
  // Focus lands still, then the page scrolls just enough to
  // show the whole feedback box under the sticky header, with
  // the marked cards above it still in view where they fit.
  els.nextBtn.focus({ preventScroll: true });
  revealFeedback();
}

// Scrolls the minimum amount that puts the feedback box and
// the Next button on screen below the sticky header: first
// bring Next's bottom edge into view (keeping as much of the
// marked cards above the box visible as the screen allows),
// then, if that left the verdict headline under the header,
// align the box top under it instead (round-15 audit: plain
// focus clipped the headline at y=-31 on a 320px phone, and
// aligning the box top unconditionally scrolled the marked
// cards off a 390px phone that had room for them). On a
// desktop where both already show this scrolls nothing, so
// staged screenshot scenes keep their composition.
function revealFeedback() {
  const box = els.feedback.querySelector(".feedback-box");
  if (!box) return;
  const head = document.getElementById("sticky-head");
  const headH =
    head && getComputedStyle(head).position === "sticky"
      ? head.getBoundingClientRect().height
      : 0;
  const vh = window.innerHeight;
  let rect = box.getBoundingClientRect();
  const nextRect = els.nextBtn.getBoundingClientRect();
  const boxVisible = rect.top >= headH + 4 && rect.bottom <= vh;
  const nextVisible = nextRect.top >= headH && nextRect.bottom <= vh;
  if (boxVisible && nextVisible) return;
  if (nextRect.bottom > vh) {
    window.scrollBy(0, nextRect.bottom - vh + 8);
    rect = box.getBoundingClientRect();
  }
  if (rect.top < headH + 4) {
    window.scrollBy(0, rect.top - headH - 8);
  }
}

function nextRound() {
  // One Next activation advances exactly one round: a double
  // activation (double-tap, key repeat, assistive double-fire)
  // used to skip a round outright (round-14 audit: 1/12 -> 3/12
  // on a double click). After the first activation the new
  // round is unanswered (or the results are up and play has
  // stopped), so a second call has nothing to advance.
  if (!state.playing || !state.answered) return;
  if (state.phase === "endless") {
    if (state.endlessOver) {
      showResults();
      return;
    }
    state.endlessRound = makeEndlessRound(SETS, state.endlessRng, state.endlessUsed, state.endlessStreak);
    state.endlessRound.endless = true;
    rememberEndless(state.endlessRound.sound);
    renderRound();
    focusRoundInput();
    return;
  }
  state.index += 1;
  if (state.index >= totalRounds()) {
    showResults();
    return;
  }
  renderRound();
  focusRoundInput();
}

// Sounds from the player's previous regular game, kept in
// localStorage so a fresh deck can steer around them. Daily Sound
// never reads or writes this — its deck is the date's alone.
function lastDeckSounds() {
  try {
    const raw = localStorage.getItem("soundalike-last-deck");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function rememberDeck(deck) {
  try {
    localStorage.setItem("soundalike-last-deck", JSON.stringify(deck.map((r) => r.sound)));
  } catch {
    // Storage can be unavailable (private mode, sandboxed frames);
    // the game plays the same without the memory.
  }
}

// The UTC date of the last Daily Sound attempt, kept so a
// replay of today's identical deck is marked practice instead
// of passing as a comparable first run (round-15 audit: a
// memorized replay scored 4,480 of 4,800 with no marking).
// Without storage every run reads as a first run — the game
// still plays; only the marking is lost.
function dailyWasAttempted(dateStr) {
  try {
    return localStorage.getItem("soundalike-daily-attempted") === dateStr;
  } catch {
    return false;
  }
}

function markDailyAttempted(dateStr) {
  // Staged screenshot scenes answer a Daily deck too; they are
  // not player attempts and must never mark the day.
  if (shot) return;
  try {
    localStorage.setItem("soundalike-daily-attempted", dateStr);
  } catch {
    // Same storage caveat as rememberDeck.
  }
}

function startGame(gameSeed, dailyDate = null) {
  ensureAudio();
  state.phase = "main";
  state.dailyDate = dailyDate;
  state.dailyReplay = dailyDate ? dailyWasAttempted(dailyDate) : false;
  // Capture the previous game's sounds BEFORE this deck overwrites
  // the memory, then measure this deck against them: the stamp and
  // the results deck line report these real numbers.
  state.previousSounds = dailyDate ? [] : lastDeckSounds();
  state.deck = dailyDate
    ? makeDeck(SETS, gameSeed)
    : makeDeck(SETS, gameSeed, ROUNDS_PER_GAME, state.previousSounds);
  state.report = deckReport(state.deck, state.previousSounds);
  state.lastCue = null;
  if (!dailyDate) rememberDeck(state.deck);
  state.index = 0;
  state.results = [];
  state.revengeRounds = [];
  state.revengeResults = [];
  state.endlessBest = 0;
  state.endlessBestScore = 0;
  state.revengeScore = 0;
  state.endlessStreak = 0;
  state.endlessScore = 0;
  state.endlessOver = false;
  state.score = 0;
  state.streak = 0;
  state.playing = true;
  setOverlayVisible(false);
  renderRound();
  // Hand the keyboard to the round at once: without this, focus
  // falls to <body> when the overlay hides and a keyboard player
  // starts blind (round-12 audit).
  focusRoundInput();
}

// Daily Sound: today's seeded deck (UTC day) — the same twelve
// sounds for every player worldwide, stamped on the results.
function startDaily(dateStr = utcTodayStr()) {
  startGame(dailySeed(dateStr), dateStr);
}

function startRevenge() {
  state.phase = "revenge";
  // Revenge answers the main game's misses only: endless
  // misses in state.results must not deal extra revenge rounds
  // the button never promised (round-15 audit).
  state.revengeRounds = makeRevengeRounds(mainResults(), Math.floor(Math.random() * 1e9) + 1);
  state.revengeResults = [];
  state.revengeScore = 0;
  // Revenge starts its own streak: the main game's streak (and its
  // multiplier promise) does not carry into flat-+75 rounds.
  state.streak = 0;
  state.index = 0;
  state.playing = true;
  setOverlayVisible(false);
  renderRound();
  focusRoundInput();
}

// Keeps endlessUsed in play order: re-adding a sound moves it to
// the end, so after the library is heard out the engine can keep
// the sound just played from coming straight back.
function rememberEndless(sound) {
  state.endlessUsed.delete(sound);
  state.endlessUsed.add(sound);
}

function startEndless() {
  state.phase = "endless";
  state.endlessRng = makeRng(Math.floor(Math.random() * 1e9) + 1);
  state.endlessUsed = new Set();
  state.endlessStreak = 0;
  state.endlessScore = 0;
  // endlessBest and endlessBestScore survive a replay: a second
  // run can beat the session best, never erase it.
  state.endlessOver = false;
  state.streak = 0;
  state.playing = true;
  state.endlessRound = makeEndlessRound(SETS, state.endlessRng, state.endlessUsed, 0);
  state.endlessRound.endless = true;
  rememberEndless(state.endlessRound.sound);
  setOverlayVisible(false);
  renderRound();
  focusRoundInput();
}

// The results deck line: what the deck just played actually held —
// its three-way count, its FINAL SOUND boss, and (regular games)
// how it measured against the player's previous game. All values
// come from state.report, the deckReport of the real deck.
function deckLineText() {
  const report = state.report;
  if (!report) return "";
  const base = `Deck: 12 sounds · <strong>${report.triples} three-way</strong> · FINAL SOUND <strong>${report.bossSound}</strong>`;
  if (state.dailyDate) {
    return state.dailyReplay
      ? `${base} · Daily deck — practice replay, first run counts`
      : `${base} · Daily deck, same for all`;
  }
  if (!report.hasPrevious) return `${base} · first game — all 12 sounds new`;
  return `${base} (${report.bossRepeat ? "returning boss" : "new boss"}) · ${report.repeatCount} repeat${report.repeatCount === 1 ? "" : "s"} vs last game`;
}

function showResults() {
  state.playing = false;
  stopClock();
  const main = mainResults();
  const summary = summarize(main);
  // The headline score is the 12-round score alone. Revenge and
  // endless points are reported on their own lines below, never
  // folded into the number friends compare.
  const displayScore = summary.score;
  renderHud();

  const revengeTotal = state.revengeRounds.length;
  const revengeCleared = state.revengeResults.filter((r) => r.verdict.correct).length;
  const revengePoints = state.revengeResults.reduce((sum, r) => sum + r.points, 0);
  const revengeDone = revengeTotal > 0 && state.revengeResults.length >= revengeTotal;
  const missedCount = summary.missed.length;
  const revengeOffer = !revengeDone && missedCount > 0 ? Math.min(3, missedCount) : 0;
  const share = shareText(
    summary,
    main.slice(0, ROUNDS_PER_GAME),
    {
      daily: state.dailyDate,
      dailyReplay: state.dailyReplay,
      revengeTotal: revengeDone ? revengeTotal : 0,
      revengeCleared,
      endlessBest: state.endlessBest,
    },
  );
  const recapItems = summary.missed.length
    ? summary.missed
        .map(
          (m) =>
            `<li>“${m.sound}” — you needed <span class="needed">${m.needed}</span> (${m.neededClue})${m.picked ? `, picked <span class="picked">${m.picked}</span>` : ", ran out of time"}</li>`,
        )
        .join("")
    : "<li>No misses — every spelling landed.</li>";

  const card = document.createElement("div");
  card.className = "overlay-card";
  card.innerHTML = `
    <div class="card-head"><h2>${summary.grade}</h2><button class="small-btn sound-toggle" type="button" aria-pressed="true">Sound: ON — tap to mute</button></div>
    <p class="overlay-sub">${summary.note}</p>
    <p class="final-score">${displayScore} of ${summary.maxScore} points</p>
    <p class="final-stats">${summary.correct} of ${ROUNDS_PER_GAME} spellings right · best streak ×${summary.bestStreak}${state.dailyDate ? ` · <span class="daily-stamp">DAILY SOUND ${state.dailyDate}</span>` : ""}${revengeDone ? ` · revenge ${revengeCleared}/${revengeTotal} cleared (+${revengePoints})` : ""}${state.endlessBest ? ` · endless best ×${state.endlessBest} · best endless score ${state.endlessBestScore}` : ""}</p>
    <p class="deck-line">${deckLineText()}</p>
    <div class="recap"><h3>THE PAIRS THAT FOOLED YOU</h3><ul>${recapItems}</ul></div>
    <div class="share-box">
      <label for="share-text">YOUR RESULT — COPY AND CHALLENGE A FRIEND</label>
      <textarea id="share-text" rows="5" readonly>${share}</textarea>
      <button class="small-btn" id="copy-btn" type="button">Copy result</button>
    </div>
    <div class="end-buttons">
      ${revengeOffer ? `<button class="big-btn" id="revenge-btn" type="button">Revenge — ${revengeOffer} pair${revengeOffer > 1 ? "s" : ""} strike${revengeOffer > 1 ? "" : "s"} back</button>` : ""}
      <button class="big-btn alt-btn" id="endless-btn" type="button">Endless streak — one miss ends it</button>
      <button class="big-btn alt-btn" id="again-btn" type="button">Play again — new set of sounds</button>
    </div>`;
  els.overlay.innerHTML = "";
  els.overlay.append(card);
  // The Next button belongs to the round just finished; hide it
  // and move focus onto the results' primary action instead of
  // leaving focus on a control the overlay covers (round-12).
  els.nextBtn.hidden = true;
  setOverlayVisible(true);
  syncSoundButtons();
  card.querySelector(".sound-toggle").addEventListener("click", toggleSound);
  // Focus without scrolling: the grade stays at the top of the
  // card and the sticky buttons stay in view (round-14 audit:
  // plain focus() scrolled phone cards to their bottoms).
  (el("revenge-btn") ?? el("again-btn")).focus({ preventScroll: true });
  el("again-btn").addEventListener("click", () =>
    startGame(Math.floor(Math.random() * 1e9) + 1),
  );
  el("endless-btn").addEventListener("click", startEndless);
  if (revengeOffer) el("revenge-btn").addEventListener("click", startRevenge);
  el("copy-btn").addEventListener("click", async () => {
    const box = el("share-text");
    box.select();
    let copied = false;
    try {
      await navigator.clipboard.writeText(box.value);
      copied = true;
    } catch {
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
    }
    el("copy-btn").textContent = copied ? "Copied!" : "Select the text and copy";
  });
}

function showStart() {
  const stats = libraryStats(SETS);
  const card = document.createElement("div");
  card.className = "overlay-card";
  card.innerHTML = `
    <div class="card-head"><h2>SOUND<span class="brand-alt">ALIKE</span></h2><button class="small-btn sound-toggle" type="button" aria-pressed="true">Sound: ON — tap to mute</button></div>
    <p class="overlay-sub">Right sound. Wrong word. — a spelling game for people who trust their ears too much.</p>
    <div class="example-row">
      <div class="example-sound">SOUNDS LIKE<br><strong>NITE</strong><br>Clue: a soldier in armor</div>
      <div class="example-pick good"><b>knight</b> ✓ right spelling<br><span>the soldier in armor</span></div>
      <div class="example-pick bad"><b>night</b> ✗ right sound, wrong word<br><span>the dark hours — not the soldier</span></div>
    </div>
    <p class="stats-strip"><strong>${stats.sets}</strong> sets · <strong>${stats.words}</strong> words · <strong>${stats.triples}</strong> three-way · <strong>${stats.bossTriples}</strong> boss triples<br>12 ramping rounds · FINAL SOUND · Daily Sound · revenge · endless</p>
    <p class="overlay-rules"><strong>How to play:</strong> read the sound, the clue and the sentence, then pick the spelling that matches the meaning — click, keys 1–3, or type + Enter. Every card sounds right; only one spelling is. Correct pays 100 + a speed bonus of up to 50 (the share of the clock you beat — instant pays 50 on every round), streaks pay 2×/3×. Round 9 turns tricky, rounds 10–11 hide the clue, and the clock tightens as you climb; the FINAL SOUND pays double. Then: your grade, a shareable result, revenge rounds and an endless streak. <strong>Daily Sound</strong> deals one seeded deck per UTC day — the same 12 sounds for every player worldwide. Your first Daily run each day is the one that counts; replays of the same deck are marked practice.</p>
    <p class="proof-line"><strong>Fresh deck every game:</strong> a new game steers around your last game's 12 sounds — the FRESH DECK stamp reports the repeat count. <strong>Tones:</strong> rising = right, buzz = wrong.</p>
    <div class="start-buttons">
      <button class="big-btn" id="start-btn" type="button">Start — 12 sounds</button>
      <button class="big-btn alt-btn" id="daily-btn" type="button">Daily Sound — ${utcTodayStr()} (UTC)${dailyWasAttempted(utcTodayStr()) ? " · practice replay" : ""}</button>
    </div>`;
  els.overlay.innerHTML = "";
  els.overlay.append(card);
  setOverlayVisible(true);
  syncSoundButtons();
  card.querySelector(".sound-toggle").addEventListener("click", toggleSound);
  // Focus without scrolling: the title and worked example stay
  // at the top of the card and the sticky Start button stays in
  // view (round-14 audit: plain focus() scrolled the phone
  // start card 960px to its bottom, hiding both).
  el("start-btn").focus({ preventScroll: true });
  el("start-btn").addEventListener("click", () => startGame(seed));
  el("daily-btn").addEventListener("click", () => startDaily());
}

els.nextBtn.addEventListener("click", nextRound);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tickClock();
});
els.typeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = els.typeInput.value.trim().toLowerCase();
  if (typed) answer(typed);
});
document.addEventListener("keydown", (event) => {
  if (!state.playing || state.answered) return;
  // Modified digits belong to the browser (Ctrl+1 switches
  // tabs), never to the game (round-14 audit: Ctrl+1 answered
  // card 1).
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const n = Number(event.key);
  if (n < 1 || n > 3) return;
  if (document.activeElement === els.typeInput && els.typeInput.value.trim() !== "") return;
  const round = currentRound();
  if (round.options[n - 1]) {
    event.preventDefault();
    answer(round.options[n - 1]);
  }
});

// Staged scenes for the entry screenshots: the real game driven to a
// named state with a fixed seed, so each shot is a true render.
function stageShot() {
  if (shot === "start") {
    startGame(seed);
    showStart();
    return;
  }
  if (shot === "play") {
    // Stage a real previous game first, so the FRESH DECK stamp in
    // this shot reports a measured repeat count (this deck steered
    // around that game's 12 sounds), not a first-game placeholder.
    rememberDeck(makeDeck(SETS, 4242));
    startGame(seed);
    // Nine clean rounds, then freeze on round 10: a HARD
    // sentence-only round with a LEGENDARY EAR streak running.
    for (let i = 0; i < 9; i++) {
      state.secondsLeft = 14;
      answer(currentRound().target.w);
      state.index += 1;
      renderRound();
    }
    state.secondsLeft = 13;
    renderHud();
    return;
  }
  if (shot === "feedback") {
    rememberDeck(makeDeck(SETS, 4242));
    startGame(seed);
    state.secondsLeft = 11;
    const round = currentRound();
    const wrong = round.options.find((w) => w !== round.target.w);
    answer(wrong);
    return;
  }
  if (shot === "end") {
    // A Daily Sound result, so the shot shows the date stamp and
    // the share line every player of that day would compare.
    // Staged as the day's first run regardless of any stored
    // attempt flag, so the shot is deterministic.
    startDaily("2026-12-03");
    state.dailyReplay = false;
    for (let i = 0; i < ROUNDS_PER_GAME; i++) {
      state.secondsLeft = 12;
      const round = currentRound();
      const pick = i % 4 === 3 ? round.options.find((w) => w !== round.target.w) : round.target.w;
      answer(pick);
      if (i + 1 < ROUNDS_PER_GAME) {
        state.index += 1;
        renderRound();
      }
    }
    // Clear two of the three revenge pairs, then show results.
    state.phase = "revenge";
    state.revengeRounds = makeRevengeRounds(state.results, 99);
    state.revengeResults = [];
    state.index = 0;
    state.playing = true;
    renderRound();
    state.revengeRounds.forEach((round, i) => {
      state.secondsLeft = 12;
      answer(i < 2 ? round.target.w : round.options.find((w) => w !== round.target.w));
      if (i + 1 < state.revengeRounds.length) {
        state.index += 1;
        renderRound();
      }
    });
    showResults();
    return;
  }
  showStart();
}

stageShot();

// The boot notice in index.html watches for this flag: if the
// game scripts never run (script blocked, ancient browser), the
// notice explains how to run the game instead of leaving the
// static placeholder round on screen (round-14 audit).
window.__soundalikeBooted = true;
