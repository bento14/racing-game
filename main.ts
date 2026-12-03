// Solaris Ridge GP — the hand-in program.
//
// When the grader runs this file it copies the playable game and the
// screenshots into the output folder and writes the dossier that
// describes them, using the kit's own dossier builder. It writes the
// same bytes every time it runs, and it uses only the Node standard
// library, so it needs nothing installed.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));

// Where the finished entry goes: the platform's folder when the grader
// sets it, a local folder when a person runs this by hand.
const target = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const outDir = resolve(target);
const repoRoot = resolve(here);

// The dossier's own caps for this bounty: the text budget, at most four
// screenshots of at most 256 KiB each, and the game's file limits.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function mirrorTree(from, to) {
  cpSync(from, to, { recursive: true, dereference: true });
}

function clearContentsOnly(dir) {
  // The grader mounts the output folder itself, so it must stay put:
  // wipe what lives inside it, one entry at a time, and leave the
  // folder standing. Creating it first also covers a fresh local run.
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function assemble() {
  clearContentsOnly(outDir);
  const pairs = [
    [join(repoRoot, "game"), join(outDir, "game")],
    [join(repoRoot, "screenshots"), join(outDir, "screenshots")],
  ];
  for (const [from, to] of pairs) mirrorTree(from, to);
  const dossier = buildDossier(outDir, dossierCaps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`Solaris Ridge GP handed in: game/ + 4 screenshots + dossier.json -> ${outDir}`);
}

assemble();
