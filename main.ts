// ECHO ATLAS: Rift Odyssey v1.2 LEAN — entrypoint (main.ts).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor library. Node standard library only; no arguments.
// Output directory: MAKEFUN_OUTPUT_DIR outside the grader, /output in it.
// The output directory itself is never removed (on the grader it is a
// bind-mount); only its previous contents are cleared.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearDirContents(dir: string): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function main(): void {
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!statSync(gameSrc).isDirectory()) throw new Error('game/ missing in repository');
  if (!statSync(shotsSrc).isDirectory()) throw new Error('screenshots/ missing in repository');
  const indexHtml = join(gameSrc, 'index.html');
  if (!existsSync(indexHtml)) throw new Error('game/index.html missing in repository');
  const shotFiles = readdirSync(shotsSrc).filter((n) => !n.startsWith('.'));
  if (shotFiles.length === 0) throw new Error('screenshots/ holds no image: the first is the cover');
  // Safety: never clear the repository itself if the output dir is misconfigured.
  if (resolve(outDir) === resolve(repoRoot)) throw new Error('refusing to use the repository as the output directory');
  mkdirSync(outDir, { recursive: true });
  clearDirContents(outDir);
  copyTree(gameSrc, join(outDir, 'game'));
  copyTree(shotsSrc, join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`ECHO ATLAS v1.2 LEAN: game/ + ${shotFiles.length} screenshots copied, dossier.json ${dossier.length} bytes -> ${outDir}`);
}

main();
