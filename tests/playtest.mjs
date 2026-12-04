// ECHO ATLAS — playtest. Boots the real game in headless Chrome once per
// screenshot scene and checks the page staged that scene: the document title
// only changes after the module loads, the scene stages and the fixed-time
// frame draws. Any module error, import failure or staging crash leaves the
// original title in place and fails the check.
//
//   node tests/playtest.mjs
// Chrome path via $CHROME_BIN, else the Playwright chromium on this machine.

import { execFile } from 'node:child_process';
import { spawn } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const CHROME = process.env.CHROME_BIN
  ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 8123;
const SHOTS = ['title', 'play', 'bridge', 'complete'];

const server = spawn('node', ['serve.ts'], {
  cwd: new URL('..', import.meta.url).pathname,
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failures = 0;
try {
  await sleep(1200);
  for (const shot of SHOTS) {
    const url = `http://127.0.0.1:${PORT}/?shot=${shot}`;
    try {
      const { stdout } = await run(CHROME, [
        '--headless=new', '--no-sandbox', '--disable-gpu',
        `--user-data-dir=/tmp/echo-playtest-${shot}`,
        '--virtual-time-budget=5000', '--dump-dom', url,
      ], { timeout: 60000, maxBuffer: 8 * 1024 * 1024 });
      const okTitle = stdout.includes(`<title>ECHO ATLAS — shot ${shot}</title>`);
      const okCanvas = stdout.includes('<canvas id="game"');
      console.log(`  ${okTitle && okCanvas ? 'PASS' : 'FAIL'} shot ${shot} (title=${okTitle}, canvas=${okCanvas})`);
      if (!okTitle || !okCanvas) failures += 1;
    } catch (err) {
      failures += 1;
      console.log(`  FAIL shot ${shot}: ${err.message.split('\n')[0]}`);
    }
  }
} finally {
  server.kill();
}

console.log(failures === 0 ? 'playtest: ALL PASSED' : `playtest: ${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
