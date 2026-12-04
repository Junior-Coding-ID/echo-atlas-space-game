// ECHO ATLAS — screenshot harness. Serves the real game, captures each
// staged scene at 1280x720 in headless Chrome, and converts the captures to
// JPEGs that fit the gate (at most 256 KiB each). Nothing here draws a pixel
// by hand: every frame is the game's own canvas.
//
//   node tests/shoot.mjs
// Chrome path via $CHROME_BIN, else the Playwright chromium on this machine.

import { execFile, spawn } from 'node:child_process';
import { statSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
const CHROME = process.env.CHROME_BIN
  ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 8124;
const MAX_BYTES = 262144;

const SHOTS = [
  ['title', '1-title.jpg'],
  ['play', '2-play.jpg'],
  ['bridge', '3-bridge.jpg'],
  ['complete', '4-complete.jpg'],
];

const root = new URL('..', import.meta.url).pathname;
const server = spawn('node', ['serve.ts'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function convert(png, jpg) {
  for (const quality of [85, 75, 65, 55, 45]) {
    const { stdout } = await run('python3', [
      'tests/shots-to-jpg.py', png, jpg, String(quality),
    ], { cwd: root });
    const [w, h, bytes] = stdout.trim().split(' ').map(Number);
    if (w !== 1280 || h !== 720) throw new Error(`${jpg} is ${w}x${h}, want 1280x720`);
    if (bytes <= MAX_BYTES) return { quality, bytes };
  }
  throw new Error(`${jpg} still over ${MAX_BYTES} bytes at quality 45`);
}

let failures = 0;
try {
  await sleep(1200);
  for (const [shot, out] of SHOTS) {
    const png = `/tmp/echo-shot-${shot}.png`;
    const jpg = `${root}screenshots/${out}`;
    try {
      await run(CHROME, [
        '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
        `--user-data-dir=/tmp/echo-shoot-${shot}`,
        '--window-size=1280,720', `--screenshot=${png}`,
        '--virtual-time-budget=5000',
        `http://127.0.0.1:${PORT}/?shot=${shot}`,
      ], { timeout: 90000 });
      const { quality, bytes } = await convert(png, jpg);
      console.log(`  PASS ${shot} -> ${out} (${bytes} bytes, JPEG q${quality})`);
    } catch (err) {
      failures += 1;
      console.log(`  FAIL ${shot}: ${err.message.split('\n')[0]}`);
    }
  }
} finally {
  server.kill();
}

console.log(failures === 0 ? 'shoot: ALL PASSED' : `shoot: ${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
