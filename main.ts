// Sunward Orchard — prune the hedges, fight in the sunlight.
// make.fun entry hand-in program (Node 22+, standard library only).
// The playable game is the plain static site in game/ (open game/index.html, or run
// `node serve.ts` and visit the local address it prints). This program copies game/ and
// screenshots/ from beside this file into the output directory (/output in the grader,
// or MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with the vendored library.
// The output is deterministic: same input files, byte-identical output, every run.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer applies; passing them here means a local run refuses exactly
// what the scorer would refuse, instead of handing in a dossier it then rejects.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Sunward Orchard handed in: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
