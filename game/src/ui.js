// ui.js — SOUNDALIKE's screen: draws the rounds engine.js decides,
// takes clicks, keys and typed spellings, runs the 20-second clock,
// and shows the start and end screens. The ?shot= scenes stage real
// game states for the entry screenshots (same code, seeded deck).

import { SETS } from "./words.js";
import {
  ROUNDS_PER_GAME,
  ROUND_SECONDS,
  makeDeck,
  judgePick,
  judgeTimeout,
  scoreRound,
  summarize,
} from "./engine.js";

const el = (id) => document.getElementById(id);
const els = {
  score: el("hud-score"),
  streak: el("hud-streak"),
  round: el("hud-round"),
  time: el("hud-time"),
  timerFill: el("timerfill"),
  soundWord: el("sound-word"),
  clueText: el("clue-text"),
  sentenceLine: el("sentence-line"),
  options: el("options"),
  typeForm: el("type-form"),
  typeInput: el("type-input"),
  feedback: el("feedback"),
  nextBtn: el("next-btn"),
  overlay: el("overlay"),
  dots: el("progress-dots"),
  streakMeter: el("streak-meter"),
  heardChips: el("heard-chips"),
  tipLine: el("tip-line"),
  pairLesson: el("pair-lesson"),
};

const TIPS = [
  "Tip: say both spellings out loud — they sound identical. Trust the clue, not your ears.",
  "Tip: read the sentence with each spelling in the blank. Only one meaning fits.",
  "Tip: a streak of 3 pays double. Slow down for one round to protect it.",
  "Tip: the wrong card still teaches you — its meaning is in the feedback.",
  "Tip: type the spelling instead of clicking when you are sure; it is faster.",
  "Tip: fast answers pay up to 50 bonus points. Decide, then commit.",
];

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed") ?? 7) || 7;

const state = {
  deck: [],
  index: 0,
  results: [],
  score: 0,
  streak: 0,
  secondsLeft: ROUND_SECONDS,
  timerId: null,
  answered: false,
  playing: false,
};

function currentRound() {
  return state.deck[state.index];
}

function renderProgress() {
  els.dots.innerHTML = "";
  for (let i = 0; i < ROUNDS_PER_GAME; i++) {
    const dot = document.createElement("span");
    dot.className = "dot";
    const result = state.results[i];
    if (result) dot.classList.add(result.verdict.correct ? "dot-good" : "dot-bad");
    else if (state.playing && i === state.index) dot.classList.add("dot-now");
    dot.textContent = result ? (result.verdict.correct ? "✓" : "✗") : String(i + 1);
    els.dots.append(dot);
  }
  const nextMultiplier = state.streak >= 5 ? 3 : state.streak >= 2 ? 2 : 1;
  els.streakMeter.textContent =
    state.streak === 0
      ? "Streak ×0 — 3 in a row pays double"
      : `Streak ×${state.streak} — next correct pays ${nextMultiplier}×`;
  els.heardChips.innerHTML = "";
  if (state.results.length === 0) {
    const chip = document.createElement("span");
    chip.className = "chip chip-empty";
    chip.textContent = "none yet — your first sound is playing";
    els.heardChips.append(chip);
  } else {
    for (const r of state.results) {
      const chip = document.createElement("span");
      chip.className = `chip ${r.verdict.correct ? "chip-good" : "chip-bad"}`;
      chip.textContent = `${r.round.sound} → ${r.round.target.w}`;
      els.heardChips.append(chip);
    }
  }
}

function renderHud() {
  els.score.textContent = String(state.score);
  els.streak.textContent = `×${state.streak}`;
  els.round.textContent = state.playing
    ? `${state.index + 1}/${ROUNDS_PER_GAME}`
    : `–/${ROUNDS_PER_GAME}`;
  els.time.textContent = `${Math.ceil(state.secondsLeft)}s`;
  const share = Math.max(0, state.secondsLeft / ROUND_SECONDS);
  els.timerFill.style.width = `${share * 100}%`;
  els.timerFill.classList.toggle("low", state.secondsLeft <= 5 && state.playing && !state.answered);
}

function renderRound() {
  const round = currentRound();
  els.soundWord.textContent = round.sound;
  els.clueText.textContent = round.target.clue;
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
  els.tipLine.textContent = TIPS[state.index % TIPS.length];
  els.pairLesson.hidden = true;
  els.pairLesson.innerHTML = "";
  state.answered = false;
  state.secondsLeft = ROUND_SECONDS;
  renderHud();
  renderProgress();
  startClock();
}

function startClock() {
  stopClock();
  if (shot) return; // staged scenes hold still for the camera
  state.timerId = setInterval(() => {
    state.secondsLeft -= 0.2;
    if (state.secondsLeft <= 0) {
      state.secondsLeft = 0;
      renderHud();
      answer(null);
      return;
    }
    renderHud();
  }, 200);
}

function stopClock() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function showFeedback(verdict, pointsInfo) {
  const box = document.createElement("div");
  box.className = `feedback-box ${verdict.correct ? "good" : "bad"}`;
  const head = document.createElement("p");
  head.className = "feedback-head";
  head.textContent = `${verdict.correct ? "✓" : "✗"} ${verdict.headline}`;
  const detail = document.createElement("p");
  detail.className = "feedback-detail";
  detail.textContent = verdict.detail;
  box.append(head, detail);
  if (verdict.correct && pointsInfo) {
    const pts = document.createElement("p");
    pts.className = "feedback-points";
    pts.textContent = pointsInfo.multiplier > 1
      ? `+${pointsInfo.points} points (streak ×${pointsInfo.streak} pays ${pointsInfo.multiplier}×)`
      : `+${pointsInfo.points} points`;
    box.append(pts);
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
  if (blank) blank.textContent = round.target.w;
}

function answer(pick) {
  if (!state.playing || state.answered) return;
  const round = currentRound();
  const verdict = pick === null ? judgeTimeout(round) : judgePick(round, pick);
  if (verdict.kind === "unknown") {
    showFeedback(verdict, null);
    return;
  }
  state.answered = true;
  stopClock();
  const pointsInfo = scoreRound(verdict, state.secondsLeft, state.streak);
  state.streak = pointsInfo.streak;
  state.score += pointsInfo.points;
  state.results.push({
    round,
    pick,
    verdict,
    points: pointsInfo.points,
    streakAfter: state.streak,
  });
  markOptions(pick);
  showFeedback(verdict, pointsInfo);
  renderProgress();
  els.pairLesson.innerHTML =
    `<p class="mini-kicker">THE ${round.sound} FAMILY — SAME SOUND, DIFFERENT WORDS</p>` +
    round.set.words
      .map((entry) => `<p class="lesson-line"><strong>${entry.w}</strong> = ${entry.clue}</p>`)
      .join("");
  els.pairLesson.hidden = false;
  els.typeInput.disabled = true;
  els.nextBtn.hidden = false;
  els.nextBtn.textContent =
    state.index + 1 >= ROUNDS_PER_GAME ? "See your results →" : "Next sound →";
  renderHud();
  els.nextBtn.focus();
}

function nextRound() {
  state.index += 1;
  if (state.index >= ROUNDS_PER_GAME) {
    endGame();
    return;
  }
  renderRound();
  els.typeInput.focus();
}

function startGame(gameSeed) {
  state.deck = makeDeck(SETS, gameSeed);
  state.index = 0;
  state.results = [];
  state.score = 0;
  state.streak = 0;
  state.playing = true;
  els.overlay.hidden = true;
  renderRound();
}

function endGame() {
  state.playing = false;
  stopClock();
  const summary = summarize(state.results);
  renderHud();

  const card = document.createElement("div");
  card.className = "overlay-card";
  const recapItems = summary.missed.length
    ? summary.missed
        .map(
          (m) =>
            `<li>“${m.sound}” — you needed <span class="needed">${m.needed}</span> (${m.neededClue})${m.picked ? `, picked <span class="picked">${m.picked}</span>` : ", ran out of time"}</li>`,
        )
        .join("")
    : "<li>No misses — every spelling landed.</li>";
  card.innerHTML = `
    <h2>${summary.grade}</h2>
    <p class="overlay-sub">${summary.note}</p>
    <p class="final-score">${summary.score} points</p>
    <p class="final-stats">${summary.correct} of ${ROUNDS_PER_GAME} spellings right · best streak ×${summary.bestStreak}</p>
    <div class="recap"><h3>THE PAIRS THAT FOOLED YOU</h3><ul>${recapItems}</ul></div>
    <button class="big-btn" id="again-btn" type="button">Play again — new set of sounds</button>`;
  els.overlay.innerHTML = "";
  els.overlay.append(card);
  els.overlay.hidden = false;
  el("again-btn").addEventListener("click", () =>
    startGame(Math.floor(Math.random() * 1e9) + 1),
  );
}

function showStart() {
  const card = document.createElement("div");
  card.className = "overlay-card";
  card.innerHTML = `
    <h2>SOUND<span class="brand-alt">ALIKE</span></h2>
    <p class="overlay-sub">Right sound. Wrong word. — a spelling game for people who trust their ears too much.</p>
    <div class="example-row">
      <div class="example-sound">SOUNDS LIKE<br><strong>NITE</strong><br>Clue: a soldier in armor</div>
      <div class="example-pick good"><b>knight</b> ✓ right spelling</div>
      <div class="example-pick bad"><b>night</b> ✗ right sound, wrong word</div>
    </div>
    <p class="overlay-rules"><strong>How to play:</strong> each round gives you a sound, a meaning clue and a sentence with a blank. Pick the spelling card that matches the meaning (click, keys 1–3, or type it and press Enter) before the 20-second clock runs out. Every card sounds correct — only one spelling is. Correct picks pay 100+ points; streaks of 3+ pay double, 6+ triple. 12 rounds, then your grade and a recap of every pair that fooled you.</p>
    <button class="big-btn" id="start-btn" type="button">Start — 12 sounds</button>`;
  els.overlay.innerHTML = "";
  els.overlay.append(card);
  els.overlay.hidden = false;
  el("start-btn").addEventListener("click", () => startGame(seed));
}

els.nextBtn.addEventListener("click", nextRound);
els.typeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = els.typeInput.value.trim().toLowerCase();
  if (typed) answer(typed);
});
document.addEventListener("keydown", (event) => {
  if (!state.playing || state.answered) return;
  const n = Number(event.key);
  if (n < 1 || n > 3) return;
  // Keys 1-3 pick a card, even while the type box has focus — but
  // only while it is empty, so a typed answer is never hijacked.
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
    startGame(seed);
    // Play four rounds correctly, then freeze on round 5 mid-streak.
    for (let i = 0; i < 4; i++) {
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
    startGame(seed);
    state.secondsLeft = 11;
    const round = currentRound();
    const wrong = round.options.find((w) => w !== round.target.w);
    answer(wrong);
    return;
  }
  if (shot === "end") {
    startGame(seed);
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
    endGame();
    return;
  }
  showStart();
}

stageShot();
