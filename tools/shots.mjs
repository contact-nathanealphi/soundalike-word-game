// shots.mjs — renders SOUNDALIKE's four entry screenshots from its
// staged scenes (?shot=start|play|feedback|end) and smoke-tests the
// real game in a browser: a full 12-round game played by clicking,
// a typed answer, a wrong pick, keyboard picks, revenge and endless
// modes, a full Daily Sound game, and a check that no request
// leaves the local server and no page error occurs.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

const SCENES = [
  ['start', '1-start.jpg'],
  ['play', '2-play.jpg'],
  ['feedback', '3-feedback.jpg'],
  ['end', '4-end.jpg'],
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    const fallback = resolve(repoRoot, '..', 'best-survival-game-20261130-2200', 'node_modules', 'playwright-core', 'index.mjs');
    if (existsSync(fallback)) return import(fallback);
    throw new Error('playwright-core not found');
  }
}

function startServer() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const relative = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const filePath = join(gameDir, relative);
    if (!filePath.startsWith(gameDir)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    try {
      const body = await readFile(filePath);
      response.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

const { chromium } = await loadPlaywright();
const server = await startServer();
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const executablePath =
  process.env.CHROMIUM_PATH ||
  join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

// Staged scenes load without a click, so their AudioContext
// would sit suspended and the feedback caption would honestly
// report no tone. A real player's Start click is the gesture
// that unlocks audio; the autoplay flag stages that same
// post-click state. The suspended path itself is smoke-tested
// separately below with a fake suspended context (round-15).
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const externalRequests = [];
const pageErrors = [];
page.on('request', (req) => {
  if (!req.url().startsWith(base)) externalRequests.push(req.url());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') pageErrors.push(`console: ${msg.text()}`);
});

// Screenshots of the staged scenes.
for (const [scene, file] of SCENES) {
  await page.goto(`${base}/index.html?shot=${scene}&seed=7`, { waitUntil: 'load' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(shotsDir, file), type: 'jpeg', quality: 88 });
  console.log(`shot ${file} ok`);
}

// Smoke test: play a real game start to finish, then the revenge
// rounds and endless mode the results screen offers.
await page.goto(`${base}/index.html?seed=42`, { waitUntil: 'load' });
// Start screen proof: computed library numbers + fresh-deck line.
const statsText = await page.$eval('.stats-strip', (e) => e.textContent);
const proofText = await page.$eval('.proof-line', (e) => e.textContent);
const sawStats = ['160', '358', '38', '18'].every((n) => statsText.includes(n)) && proofText.includes('FRESH DECK');
console.log(`smoke: start stats+proof=${sawStats} (${statsText.replace(/\s+/g, ' ').trim().slice(0, 90)})`);
await page.click('#start-btn');
// Round 12: starting hands focus to the type box, so a keyboard
// player is never left on <body> (audit: focus fell to BODY).
const startFocus = await page.evaluate(() => document.activeElement?.id);
const sawStartFocus = startFocus === 'type-input';
console.log(`smoke: start focus on type box=${sawStartFocus} (${startFocus})`);
let roundsPlayed = 0;
let sawCorrect = false;
let sawWrongWord = false;
let sawTyped = false;
let sawKeyboard = false;
let sawHardBadge = false;
let sawBossBadge = false;
let sawHiddenClue = false;
let sawBreakdown = false;
let sawFreshStamp = false;
let sawBossStamp = false;
let sawCue = false;
let cueSample = '';
for (let i = 0; i < 12; i++) {
  const options = await page.$$eval('.option', (els) => els.map((e) => e.dataset.word));
  if (options.length < 2) throw new Error(`round ${i + 1}: expected spelling cards, got ${options.length}`);
  const badge = await page.$eval('#round-badge', (e) => e.textContent);
  if (badge.includes('HARD')) sawHardBadge = true;
  if (badge.includes('FINAL SOUND')) sawBossBadge = true;
  const stamp = await page.$eval('#deck-stamp', (e) => e.textContent);
  if (stamp.includes('FRESH DECK')) sawFreshStamp = true;
  if (badge.includes('FINAL SOUND') && stamp.includes('BOSS')) sawBossStamp = true;
  const clue = await page.$eval('#clue-text', (e) => e.textContent);
  if (clue.includes('hidden')) sawHiddenClue = true;
  if (i === 1) {
    // Round 12: a typed answer with sentence punctuation counts.
    await page.fill('#type-input', `${options[0]}.`);
    await page.press('#type-input', 'Enter');
    sawTyped = true;
  } else if (i === 2) {
    await page.keyboard.press('2');
    sawKeyboard = true;
  } else {
    await page.click('.option >> nth=0');
  }
  await page.waitForSelector('.feedback-box', { timeout: 3000 });
  const head = await page.$eval('.feedback-head', (e) => e.textContent);
  if (head.includes('right spelling')) {
    sawCorrect = true;
    const pts = await page.$eval('.feedback-points', (e) => e.textContent);
    if (!pts.includes('100 +')) throw new Error(`round ${i + 1}: points line lacks breakdown: ${pts}`);
    sawBreakdown = true;
  }
  if (head.includes('Right sound, wrong word')) sawWrongWord = true;
  const cue = await page.$eval('.cue-line', (e) => e.textContent).catch(() => '');
  if (cue.includes('Verdict tone') || cue.includes('Sound off') || cue.includes('unavailable') || cue.includes('Audio paused')) {
    sawCue = true;
    cueSample = cue.trim();
  }
  roundsPlayed++;
  await page.click('#next-btn');
}
await page.waitForSelector('.final-score', { timeout: 3000 });
// Round 12: results focus sits on a results button, and the
// covered Next button is hidden (audit: focus stayed on it).
const resultsFocus = await page.evaluate(() => document.activeElement?.id);
const nextHidden = await page.$eval('#next-btn', (e) => e.hidden);
const sawResultsFocus = (resultsFocus === 'revenge-btn' || resultsFocus === 'again-btn') && nextHidden;
console.log(`smoke: results focus=${resultsFocus} next-hidden=${nextHidden} ok=${sawResultsFocus}`);
const finalText = await page.$eval('.overlay-card', (e) => e.textContent);
const finalScore = await page.$eval('.final-score', (e) => e.textContent);
const shareValue = await page.$eval('#share-text', (e) => e.value);
const sawShare = shareValue.includes('SOUNDALIKE') && /🟩|🟥/.test(shareValue);
console.log(`smoke: ${roundsPlayed} rounds played, final ${finalScore.trim()}`);
console.log(`smoke: correct-feedback=${sawCorrect} wrong-word-feedback=${sawWrongWord} typed=${sawTyped} keyboard=${sawKeyboard}`);
console.log(`smoke: hard-badge=${sawHardBadge} boss-badge=${sawBossBadge} hidden-clue=${sawHiddenClue} share-text=${sawShare}`);
const endTargets = await page.evaluate(() => {
  const out = {};
  for (const [name, sel] of [['copy-btn', '#copy-btn'], ['again-btn', '#again-btn'], ['endless-btn', '#endless-btn'], ['share-text', '#share-text']]) {
    const r = document.querySelector(sel).getBoundingClientRect();
    out[name] = [Math.round(r.height), Math.round(r.width)];
  }
  return out;
});
const sawEndTargets = Object.values(endTargets).every(([h, w]) => h >= 44 && w >= 44);
console.log(`smoke: end-card 1280px targets>=44=${sawEndTargets} (${JSON.stringify(endTargets)})`);
console.log(`smoke: end screen mentions grade: ${/PERFECT EAR|WORDSMITH|SOUND SLEUTH|ECHO ROOKIE|STATIC/.test(finalText)}`);
const deckLine = await page.$eval('.deck-line', (e) => e.textContent);
const sawDeckLine = deckLine.includes('Deck: 12 sounds') && deckLine.includes('FINAL SOUND');
console.log(`smoke: fresh-stamp=${sawFreshStamp} boss-stamp=${sawBossStamp} cue=${sawCue} (${cueSample}) deck-line=${sawDeckLine} (${deckLine.replace(/\s+/g, ' ').trim()})`);

// Revenge rounds, when the run left misses to avenge.
let revengePlayed = 0;
let sawRevengeMeter = false;
if (await page.$('#revenge-btn')) {
  await page.click('#revenge-btn');
  // Revenge pays flat +75: its meter must say so (no multiplier
  // promise) and the streak ladder must stay hidden.
  const meter = await page.$eval('#streak-meter', (e) => e.textContent);
  const ladderHidden = await page.$eval('#streak-ladder', (e) => e.hidden);
  sawRevengeMeter = meter.includes('flat +75') && ladderHidden;
  console.log(`smoke: revenge meter flat+75 & ladder hidden=${sawRevengeMeter} (${meter.trim().slice(0, 80)})`);
  for (let i = 0; i < 3; i++) {
    const badge = await page.$eval('#round-badge', (e) => e.textContent);
    if (!badge.includes('REVENGE')) break;
    await page.click('.option >> nth=0');
    await page.waitForSelector('.feedback-box', { timeout: 3000 });
    revengePlayed++;
    await page.click('#next-btn');
    const back = await page.$eval('#overlay', (e) => !e.hidden).catch(() => false);
    if (back) break;
  }
  await page.waitForSelector('.final-score', { timeout: 3000 });
}
console.log(`smoke: revenge rounds played=${revengePlayed}`);

// Endless streak: survive one round, then miss on purpose to end it.
await page.click('#endless-btn');
const endlessBadge = await page.$eval('#round-badge', (e) => e.textContent);
if (!endlessBadge.includes('ENDLESS')) throw new Error('endless mode did not start');
const endlessStamp = await page.$eval('#deck-stamp', (e) => e.textContent);
const sawEndlessStamp = endlessStamp.includes('/160 SOUNDS HEARD');
console.log(`smoke: endless stamp counted=${sawEndlessStamp} (${endlessStamp.trim()})`);
await page.click('.option >> nth=0');
await page.waitForSelector('.feedback-box', { timeout: 3000 });
await page.click('#next-btn');
let endlessEnded = false;
for (let i = 0; i < 10 && !endlessEnded; i++) {
  const back = await page.$eval('#overlay', (e) => !e.hidden).catch(() => false);
  if (back) {
    endlessEnded = true;
    break;
  }
  // Pick a wrong card deliberately: the correct one is marked only
  // after answering, so try cards until the streak breaks.
  const count = await page.$$eval('.option', (els) => els.length);
  await page.click(`.option >> nth=${count - 1}`);
  await page.waitForSelector('.feedback-box', { timeout: 3000 });
  const head = await page.$eval('.feedback-head', (e) => e.textContent);
  await page.click('#next-btn');
  if (!head.includes('right spelling')) {
    await page.waitForSelector('.final-score', { timeout: 3000 });
    endlessEnded = true;
  }
}
console.log(`smoke: endless ended on a miss=${endlessEnded}`);

// Daily Sound: the start screen offers today's seeded deck, the
// badge says so, and the results carry the date stamp + share line.
await page.goto(`${base}/index.html`, { waitUntil: 'load' });
const dailyBtnText = await page.$eval('#daily-btn', (e) => e.textContent);
const today = new Date();
const pad = (n) => String(n).padStart(2, '0');
// Daily Sound runs on the UTC day, so the smoke check does too.
const todayStr = `${today.getUTCFullYear()}-${pad(today.getUTCMonth() + 1)}-${pad(today.getUTCDate())}`;
if (!dailyBtnText.includes(todayStr)) throw new Error(`daily button lacks today's date: ${dailyBtnText}`);
await page.click('#daily-btn');
const dailyBadge = await page.$eval('#round-badge', (e) => e.textContent);
if (!dailyBadge.includes('DAILY SOUND')) throw new Error(`daily badge missing: ${dailyBadge}`);
const dailyStamp = await page.$eval('#deck-stamp', (e) => e.textContent);
if (!dailyStamp.includes(`DAILY DECK ${todayStr}`)) throw new Error(`daily deck stamp missing: ${dailyStamp}`);
for (let i = 0; i < 12; i++) {
  await page.click('.option >> nth=0');
  await page.waitForSelector('.feedback-box', { timeout: 3000 });
  await page.click('#next-btn');
}
await page.waitForSelector('.final-score', { timeout: 3000 });
const dailyStats = await page.$eval('.final-stats', (e) => e.textContent);
const dailyShareValue = await page.$eval('#share-text', (e) => e.value);
const dailyDeckLine = await page.$eval('.deck-line', (e) => e.textContent);
const sawDaily = dailyStats.includes(`DAILY SOUND ${todayStr}`) && dailyShareValue.includes(`Daily Sound · ${todayStr}`) && dailyDeckLine.includes('Daily deck, same for all');
console.log(`smoke: daily-sound badge+stamp+share=${sawDaily} (${todayStr}) deck-line: ${dailyDeckLine.replace(/\s+/g, ' ').trim()}`);
if (!sawDaily) throw new Error('daily sound stamp or share line missing');

// Phone layout (round-13 audit: the desktop grid overflowed to
// 626px on a 360px screen): at 360px the page must fit the
// screen exactly, tap targets stay >= 44px, and the type box
// must refuse autocorrect so a phone keyboard cannot rewrite
// the spelling being tested.
const phoneCtx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true });
const phonePage = await phoneCtx.newPage();
phonePage.on('pageerror', (e) => pageErrors.push(`phone:${String(e)}`));
await phonePage.goto(`${base}/index.html?seed=42`, { waitUntil: 'load' });
await phonePage.waitForTimeout(200);
// Round-14 audit: the start card must open at its title with
// Start in view (autofocus used to scroll it 960px to the
// bottom), and its sound toggle must mute before the first
// timed round (the HUD button sat inert under the overlay).
const startCard = await phonePage.evaluate(() => {
  const card = document.querySelector('.overlay-card');
  const btn = document.getElementById('start-btn').getBoundingClientRect();
  const title = card.querySelector('h2').getBoundingClientRect();
  const h = (sel) => Math.round(document.querySelector(sel).getBoundingClientRect().height);
  return {
    scrollTop: card.scrollTop,
    startVisible: btn.top >= 0 && btn.bottom <= innerHeight,
    titleVisible: title.top >= 0 && title.bottom <= innerHeight,
    heights: { toggle: h('.sound-toggle'), start: h('#start-btn'), daily: h('#daily-btn') },
  };
});
await phonePage.tap('.sound-toggle');
await phonePage.waitForTimeout(120);
const mutedState = await phonePage.evaluate(() => ({
  pressed: document.querySelector('.sound-toggle').getAttribute('aria-pressed'),
  hud: document.getElementById('sound-btn').textContent,
  hudPressed: document.getElementById('sound-btn').getAttribute('aria-pressed'),
}));
await phonePage.tap('.sound-toggle');
await phonePage.waitForTimeout(120);
const unmutedPressed = await phonePage.evaluate(() => document.querySelector('.sound-toggle').getAttribute('aria-pressed'));
const sawStartCard = startCard.scrollTop === 0 && startCard.startVisible && startCard.titleVisible
  && Object.values(startCard.heights).every((h) => h >= 44)
  && mutedState.pressed === 'false' && mutedState.hud === 'SOUND OFF' && mutedState.hudPressed === 'false'
  && unmutedPressed === 'true';
console.log(`smoke: phone start card top+sticky-start+mute=${sawStartCard} (${JSON.stringify(startCard)} muted=${JSON.stringify(mutedState)})`);
await phonePage.tap('#start-btn');
await phonePage.waitForTimeout(250);
// Round-14 audit: at round start the phone must show the round
// from its first line — page at the top, sound word and clock
// in view (focus used to scroll both off-screen).
const roundStart = await phonePage.evaluate(() => {
  const sound = document.getElementById('sound-word').getBoundingClientRect();
  const time = document.getElementById('hud-time').getBoundingClientRect();
  return {
    scrollY: Math.round(scrollY),
    soundVisible: sound.top >= 0 && sound.bottom <= innerHeight,
    timeVisible: time.top >= 0 && time.bottom <= innerHeight,
  };
});
const sawRoundStart = roundStart.scrollY === 0 && roundStart.soundVisible && roundStart.timeVisible;
console.log(`smoke: phone round-start top+sound+clock visible=${sawRoundStart} (${JSON.stringify(roundStart)})`);
const phoneMetrics = await phonePage.evaluate(() => {
  const heights = {};
  for (const [name, sel] of [['option', '.option'], ['type-go', '#type-go'], ['type-input', '#type-input'], ['sound-btn', '#sound-btn']]) {
    heights[name] = Math.round(document.querySelector(sel).getBoundingClientRect().height);
  }
  const input = document.getElementById('type-input');
  return {
    docW: document.documentElement.scrollWidth,
    innerW: innerWidth,
    heights,
    noAutocorrect: input.getAttribute('autocorrect') === 'off' && input.getAttribute('autocapitalize') === 'off',
  };
});
const sawPhoneFit = phoneMetrics.docW === phoneMetrics.innerW
  && Object.values(phoneMetrics.heights).every((h) => h >= 44)
  && phoneMetrics.noAutocorrect;
console.log(`smoke: phone 360px fit=${sawPhoneFit} (docW=${phoneMetrics.docW} heights=${JSON.stringify(phoneMetrics.heights)} no-autocorrect=${phoneMetrics.noAutocorrect})`);
await phoneCtx.close();

// Round-14 guards: tablet-width long labels, modified-digit
// and Next double-activation input guards, sentence-opening
// capitalization, visible keyboard focus, and playing opened
// straight from disk (file://).
const tabletCtx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
const tabletPage = await tabletCtx.newPage();
tabletPage.on('pageerror', (e) => pageErrors.push(`tablet:${String(e)}`));
await tabletPage.goto(`${base}/index.html?seed=42`, { waitUntil: 'load' });
await tabletPage.waitForTimeout(200);
// Round-16/17 guard: tap targets stay >= 44px tall and wide at
// tablet width too — the 44px floor used to live only in the
// phone query, leaving 35.2-42.8px buttons at 768px.
const measureTargets = (pg, pairs) => pg.evaluate((list) => {
  const out = {};
  for (const [name, sel] of list) {
    const r = document.querySelector(sel).getBoundingClientRect();
    out[name] = [Math.round(r.height), Math.round(r.width)];
  }
  return out;
}, pairs);
const tabletStart = await measureTargets(tabletPage, [['sound-toggle', '.sound-toggle'], ['start-btn', '#start-btn'], ['daily-btn', '#daily-btn']]);
await tabletPage.click('#start-btn');
await tabletPage.waitForTimeout(200);
const tabletPlay = await measureTargets(tabletPage, [['option', '.option'], ['type-input', '#type-input'], ['type-go', '#type-go'], ['sound-btn', '#sound-btn']]);
await tabletPage.click('.option >> nth=0');
await tabletPage.waitForSelector('#next-btn', { state: 'visible', timeout: 3000 });
const tabletNext = await measureTargets(tabletPage, [['next-btn', '#next-btn']]);
const sawTabletTargets = [tabletStart, tabletPlay, tabletNext]
  .every((m) => Object.values(m).every(([h, w]) => h >= 44 && w >= 44));
console.log(`smoke: tablet 768px targets>=44=${sawTabletTargets} (start=${JSON.stringify(tabletStart)} play=${JSON.stringify(tabletPlay)} next=${JSON.stringify(tabletNext)})`);
// Round-18/19 guard: the longest sound labels must stay on ONE
// line at every width 721-1200 (overflow-wrap:anywhere used to
// hide a mid-word wrap from the scrollWidth-only check). The
// round-117 labels KOMPLIMENT/MAR-SHUL/CHIL-EE join the sweep.
const labelLinesAt = async (pg) => pg.evaluate(() => {
  const sw = document.getElementById('sound-word');
  const range = document.createRange();
  const out = {};
  for (const label of ['STATIONARY', 'KOMPLIMENT', 'DIS-KREET', 'PRINCIPAL', 'MAR-SHUL', 'CHIL-EE', 'WEATHER', 'ALLOWED', 'COUNSEL']) {
    sw.textContent = label;
    range.selectNodeContents(sw);
    out[label] = range.getClientRects().length;
  }
  return out;
});
const tabletFit = await tabletPage.evaluate(() => {
  const sw = document.getElementById('sound-word');
  let worst = 0;
  for (const label of ['STATIONARY', 'KOMPLIMENT', 'PRINCIPAL', 'ALLOWED', 'WEATHER', 'MORNING', 'COUNSEL']) {
    sw.textContent = label;
    worst = Math.max(worst, document.documentElement.scrollWidth - innerWidth);
  }
  return { overflow: worst };
});
const sawTabletFit = tabletFit.overflow <= 0;
console.log(`smoke: tablet 768px long labels fit=${sawTabletFit} (overflow=${tabletFit.overflow})`);
const tabletLines = await labelLinesAt(tabletPage);
let sawLabelLines = Object.values(tabletLines).every((n) => n === 1);
console.log(`smoke: tablet 768px label lines=${JSON.stringify(tabletLines)} one-line=${sawLabelLines}`);
await tabletCtx.close();
for (const w of [740, 1024, 1150]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => pageErrors.push(`w${w}:${String(e)}`));
  await pg.goto(`${base}/index.html?seed=42`, { waitUntil: 'load' });
  await pg.click('#start-btn');
  await pg.waitForTimeout(200);
  const lines = await labelLinesAt(pg);
  const opt = await measureTargets(pg, [['option', '.option'], ['type-input', '#type-input'], ['type-go', '#type-go']]);
  const ok = Object.values(lines).every((n) => n === 1) && Object.values(opt).every(([h, wd]) => h >= 44 && wd >= 44);
  sawLabelLines = sawLabelLines && ok;
  console.log(`smoke: width ${w}px label lines=${JSON.stringify(lines)} targets=${JSON.stringify(opt)} ok=${ok}`);
  await ctx.close();
}

// Round 117: seed 40 deals YOR with target you're in round 1
// (seed 16 dealt HOLE after the library grew to 160 sets).
await page.goto(`${base}/index.html?seed=40`, { waitUntil: 'load' });
await page.keyboard.press('Tab');
await page.waitForTimeout(80);
const focusRing = await page.evaluate(() => {
  const cs = getComputedStyle(document.activeElement);
  return { style: cs.outlineStyle, width: cs.outlineWidth };
});
const sawFocusRing = focusRing.style === 'solid' && focusRing.width === '3px';
console.log(`smoke: keyboard focus ring=${sawFocusRing} (${JSON.stringify(focusRing)})`);
await page.click('#start-btn');
await page.waitForTimeout(150);
const ctrlGuard = await page.evaluate(() => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', ctrlKey: true, bubbles: true, cancelable: true }));
  return { answered: !!document.querySelector('.option.correct, .option.wrong') };
});
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.option')].find((o) => o.dataset.word === "you're");
  btn.click();
});
await page.waitForSelector('.feedback-box', { timeout: 3000 });
const filledBlank = await page.$eval('#blank', (e) => e.textContent);
const nextGuard = await page.evaluate(() => {
  const nb = document.getElementById('next-btn');
  nb.click();
  nb.click();
  return document.getElementById('hud-round').textContent;
});
const sawInputGuards = ctrlGuard.answered === false && filledBlank === "You're" && nextGuard === '2/12';
console.log(`smoke: ctrl-digit guard + You're capital + Next single-advance=${sawInputGuards} (ctrlAnswered=${ctrlGuard.answered} blank=${filledBlank} round=${nextGuard})`);

const filePage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
filePage.on('pageerror', (e) => pageErrors.push(`file:${String(e)}`));
await filePage.goto(`file://${join(gameDir, 'index.html')}`, { waitUntil: 'load' });
await filePage.waitForTimeout(300);
const fileBoot = await filePage.evaluate(() => ({
  startBtn: !!document.getElementById('start-btn'),
  booted: window.__soundalikeBooted === true,
  bootNoteHidden: document.getElementById('boot-note').hidden,
}));
const sawFileBoot = fileBoot.startBtn && fileBoot.booted && fileBoot.bootNoteHidden;
console.log(`smoke: plays from disk file://=${sawFileBoot} (${JSON.stringify(fileBoot)})`);
await filePage.close();

// Round-15 guards: revenge after endless deals only the main
// game's promised pairs; the phone verdict headline stays on
// screen after answering; a Daily replay is marked practice;
// a suspended audio context captions honestly; the type-box
// placeholder meets the 4.5:1 text floor.
const r15Page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
r15Page.on('pageerror', (e) => pageErrors.push(`r15:${String(e)}`));
await r15Page.goto(`${base}/index.html?seed=7`, { waitUntil: 'load' });
await r15Page.click('#start-btn');
for (let i = 0; i < 12; i++) {
  const word = await r15Page.evaluate((miss) => {
    const r = currentRound();
    return miss ? r.options.find((w) => w !== r.target.w) : r.target.w;
  }, i < 2);
  await r15Page.click(`.option[data-word="${word}"]`);
  await r15Page.click('#next-btn');
}
const r15Offer = await r15Page.$eval('#revenge-btn', (e) => e.textContent);
await r15Page.click('#endless-btn');
const r15EndlessSound = await r15Page.evaluate(() => currentRound().sound);
const r15EndlessWrong = await r15Page.evaluate(() => currentRound().options.find((w) => w !== currentRound().target.w));
await r15Page.click(`.option[data-word="${r15EndlessWrong}"]`);
await r15Page.click('#next-btn');
await r15Page.waitForSelector('#revenge-btn', { timeout: 3000 });
await r15Page.click('#revenge-btn');
const r15Hud = await r15Page.$eval('#hud-round', (e) => e.textContent);
const r15Sounds = [];
for (let i = 0; i < 3; i++) {
  const s = await r15Page.evaluate(() => (state.playing && state.phase === 'revenge' && currentRound() ? currentRound().sound : null));
  if (!s) break;
  r15Sounds.push(s);
  const t = await r15Page.evaluate(() => currentRound().target.w);
  await r15Page.click(`.option[data-word="${t}"]`);
  await r15Page.click('#next-btn');
}
const sawRevengeAfterEndless = r15Offer.includes('2 pairs') && r15Hud.trim() === '1/2'
  && r15Sounds.length === 2 && !r15Sounds.includes(r15EndlessSound);
console.log(`smoke: revenge after endless deals promised 2 main pairs=${sawRevengeAfterEndless} (offer="${r15Offer.trim()}" hud=${r15Hud.trim()} sounds=${r15Sounds.join(',')} endlessMiss=${r15EndlessSound})`);
await r15Page.close();

const r15PhoneCtx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true });
const r15Phone = await r15PhoneCtx.newPage();
r15Phone.on('pageerror', (e) => pageErrors.push(`r15phone:${String(e)}`));
await r15Phone.goto(`${base}/index.html?seed=7`, { waitUntil: 'load' });
await r15Phone.tap('#start-btn');
await r15Phone.waitForTimeout(200);
const r15Target = await r15Phone.evaluate(() => currentRound().target.w);
await r15Phone.tap(`.option[data-word="${r15Target}"]`);
await r15Phone.waitForTimeout(200);
const r15View = await r15Phone.evaluate(() => {
  const head = document.querySelector('.feedback-head').getBoundingClientRect();
  const box = document.querySelector('.feedback-box').getBoundingClientRect();
  const sticky = document.getElementById('sticky-head').getBoundingClientRect();
  const mark = document.querySelector('.option.correct .verdict-mark').getBoundingClientRect();
  const ph = getComputedStyle(document.getElementById('type-input'), '::placeholder').color;
  const bg = getComputedStyle(document.getElementById('type-input')).backgroundColor;
  function lum(rgb) {
    const [r, g, b] = rgb.match(/[\d.]+/g).map(Number);
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.33 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  const ratio = Math.round(((lum(ph) + 0.05) / (lum(bg) + 0.05)) * 100) / 100;
  const next = document.getElementById('next-btn').getBoundingClientRect();
  return {
    headTop: Math.round(head.top), headBottom: Math.round(head.bottom),
    boxBottom: Math.round(box.bottom), stickyBottom: Math.round(sticky.bottom),
    markTop: Math.round(mark.top), markBottom: Math.round(mark.bottom),
    nextTop: Math.round(next.top), nextBottom: Math.round(next.bottom),
    vh: innerHeight, placeholderRatio: ratio,
  };
});
const sawPhoneVerdict = r15View.headTop >= r15View.stickyBottom && r15View.boxBottom <= r15View.vh && r15View.nextBottom <= r15View.vh;
const sawPlaceholder = r15View.placeholderRatio >= 4.5;
console.log(`smoke: phone 320px verdict fully visible=${sawPhoneVerdict} placeholder>=4.5=${sawPlaceholder} (${JSON.stringify(r15View)})`);
await r15PhoneCtx.close();

const r15AudioCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const r15Audio = await r15AudioCtx.newPage();
r15Audio.on('pageerror', (e) => pageErrors.push(`r15audio:${String(e)}`));
await r15Audio.addInitScript(() => {
  window.AudioContext = class {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() { return { type: '', frequency: { value: 0 }, connect() { return this; }, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() { return this; } }; }
  };
});
await r15Audio.goto(`${base}/index.html?seed=7`, { waitUntil: 'load' });
await r15Audio.click('#start-btn');
const r15AudioTarget = await r15Audio.evaluate(() => currentRound().target.w);
await r15Audio.click(`.option[data-word="${r15AudioTarget}"]`);
await r15Audio.waitForSelector('.cue-line', { timeout: 3000 });
const r15Cue = await r15Audio.$eval('.cue-line', (e) => e.textContent);
const sawAudioCaption = r15Cue.includes('Audio paused by the browser') && !r15Cue.includes('Verdict tone:');
console.log(`smoke: suspended-audio caption honest=${sawAudioCaption} (${r15Cue.trim()})`);
await r15AudioCtx.close();

// Daily replay: the daily smoke above completed today's first
// run on this origin, so a reload must offer a practice replay
// and mark its stamp, deck line and share text.
await page.goto(`${base}/index.html`, { waitUntil: 'load' });
const r15DailyBtn = await page.$eval('#daily-btn', (e) => e.textContent);
await page.click('#daily-btn');
const r15DailyStamp = await page.$eval('#deck-stamp', (e) => e.textContent);
for (let i = 0; i < 12; i++) {
  await page.click('.option >> nth=0');
  await page.waitForSelector('.feedback-box', { timeout: 3000 });
  await page.click('#next-btn');
}
await page.waitForSelector('.final-score', { timeout: 3000 });
const r15DailyShare = await page.$eval('#share-text', (e) => e.value);
const r15DailyLine = await page.$eval('.deck-line', (e) => e.textContent);
const sawDailyReplay = r15DailyBtn.includes('practice replay')
  && r15DailyStamp.includes('PRACTICE REPLAY')
  && r15DailyShare.includes('practice replay (first run counts)')
  && !r15DailyShare.includes('same deck for every player')
  && r15DailyLine.includes('practice replay');
console.log(`smoke: daily replay marked practice=${sawDailyReplay} (btn="${r15DailyBtn.trim()}" stamp="${r15DailyStamp.trim()}")`);

console.log(`smoke: external requests=${externalRequests.length} page errors=${pageErrors.length}`);
if (externalRequests.length) console.error(externalRequests);
if (pageErrors.length) console.error(pageErrors);
if (roundsPlayed !== 12 || !sawTyped || !sawKeyboard || !sawHardBadge || !sawBossBadge || !sawHiddenClue || !sawShare || !sawBreakdown || !endlessEnded || !sawStats || !sawFreshStamp || !sawBossStamp || !sawCue || !sawDeckLine || !sawEndlessStamp || !sawStartFocus || !sawResultsFocus || !sawPhoneFit || !sawStartCard || !sawRoundStart || !sawTabletFit || !sawFocusRing || !sawInputGuards || !sawFileBoot || !sawRevengeAfterEndless || !sawPhoneVerdict || !sawPlaceholder || !sawAudioCaption || !sawDailyReplay || !sawTabletTargets || !sawEndTargets || !sawLabelLines || (revengePlayed > 0 && !sawRevengeMeter)) throw new Error('smoke test incomplete');
if (externalRequests.length || pageErrors.length) throw new Error('smoke test: external request or page error');

await browser.close();
server.close();
console.log('shots + smoke OK');
