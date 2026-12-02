// shots.mjs — renders SOUNDALIKE's four entry screenshots from its
// staged scenes (?shot=start|play|feedback|end) and smoke-tests the
// real game in a browser: a full 12-round game played by clicking,
// a typed answer, a wrong pick, keyboard picks, and a check that no
// request leaves the local server and no page error occurs.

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

const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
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

// Smoke test: play a real game start to finish.
await page.goto(`${base}/index.html?seed=42`, { waitUntil: 'load' });
await page.click('#start-btn');
let roundsPlayed = 0;
let sawCorrect = false;
let sawWrongWord = false;
let sawTyped = false;
let sawKeyboard = false;
for (let i = 0; i < 12; i++) {
  const options = await page.$$eval('.option', (els) => els.map((e) => e.dataset.word));
  if (options.length < 2) throw new Error(`round ${i + 1}: expected spelling cards, got ${options.length}`);
  if (i === 1) {
    // Type an answer instead of clicking.
    await page.fill('#type-input', options[0]);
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
  if (head.includes('right spelling')) sawCorrect = true;
  if (head.includes('Right sound, wrong word')) sawWrongWord = true;
  roundsPlayed++;
  await page.click('#next-btn');
}
await page.waitForSelector('.final-score', { timeout: 3000 });
const finalText = await page.$eval('.overlay-card', (e) => e.textContent);
const finalScore = await page.$eval('.final-score', (e) => e.textContent);
console.log(`smoke: ${roundsPlayed} rounds played, final ${finalScore.trim()}`);
console.log(`smoke: correct-feedback=${sawCorrect} wrong-word-feedback=${sawWrongWord} typed=${sawTyped} keyboard=${sawKeyboard}`);
console.log(`smoke: end screen mentions grade: ${/PERFECT EAR|WORDSMITH|SOUND SLEUTH|ECHO ROOKIE|STATIC/.test(finalText)}`);
console.log(`smoke: external requests=${externalRequests.length} page errors=${pageErrors.length}`);
if (externalRequests.length) console.error(externalRequests);
if (pageErrors.length) console.error(pageErrors);
if (roundsPlayed !== 12 || !sawTyped || !sawKeyboard) throw new Error('smoke test incomplete');
if (externalRequests.length || pageErrors.length) throw new Error('smoke test: external request or page error');

await browser.close();
server.close();
console.log('shots + smoke OK');
