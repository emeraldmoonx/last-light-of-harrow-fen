// Last Light of Harrow Fen — the entrypoint the grader runs (Node 22, standard library only).
//
// It hands in what this repository holds: game/, the static files a browser plays with no build
// step and no network, and screenshots/, the frames of it. It writes /output/dossier.json with the
// vendored make.fun library, which is the text and images the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** The cap the scorer applies to the dossier's own text, and the ones it refuses an entry over. */
const CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(problems: string[]): never {
  console.error(['main.ts: the entry was not handed in:', ...problems.map((line) => `  ${line}`)].join('\n'));
  process.exit(1);
}

const gameDir = join(repo, 'game');
const shotsDir = join(repo, 'screenshots');

const missing: string[] = [];
for (const [label, path] of [['game/', gameDir], ['game/index.html', join(gameDir, 'index.html')], ['screenshots/', shotsDir]] as const) {
  if (!existsSync(path)) missing.push(`${label} is missing from the repository`);
}
if (missing.length > 0) fail(missing);

mkdirSync(output, { recursive: true });
cpSync(gameDir, join(output, 'game'), { recursive: true });
cpSync(shotsDir, join(output, 'screenshots'), { recursive: true });

let dossier: string;
try {
  dossier = buildDossier(output, CAPS);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at its first refusal; say where it stopped and what it objected to, since
  // the grader keeps a run's output to itself and a local run is the only place to read this.
  console.error(`main.ts: no dossier.json written: ${error.message}`);
  console.error('main.ts: this is the first refusal; fix it and run main.ts again.');
  process.exit(1);
}

writeFileSync(join(output, 'dossier.json'), dossier);

console.log(`main.ts: handed in ${relative(repo, output) || '.'} — dossier.json ${Buffer.byteLength(dossier).toLocaleString('en-US')} bytes`);
