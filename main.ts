// Moonpetal Duel hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; no network, no build step). This program copies game/ and
// screenshots/ next to the output directory and writes dossier.json there
// with the vendored make.fun library, exactly as the bounty requires.
//
//   node serve.ts                                  play it locally
//   MAKEFUN_OUTPUT_DIR=out node main.ts            hand it in to ./out
// (In the grader, /output is the destination and MAKEFUN_OUTPUT_DIR is unset.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: a 160 KiB dossier text, at most 4 screenshots of 256 KiB,
// and game/ held to 993 entries / 48 MiB / 1000-byte paths.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Moonpetal Duel: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Moonpetal Duel: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
