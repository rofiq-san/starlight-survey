// Checks the built output in out/: dossier.json parses, names the makefun
// dossier schema, lists exactly the four screenshots, and each listed sha256
// matches the screenshot file on disk; game/index.html exists. Run after
// `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
// Node 22, standard library only. Exits 1 on the first failure.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const outDir = join(root, 'out');
const shotsDir = join(root, 'screenshots');
const expected = ['1-start.jpg', '2-play.jpg', '3-survey.jpg', '4-end.jpg'];

function fail(message) {
  console.error(`check: FAIL — ${message}`);
  process.exit(1);
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const dossierPath = join(outDir, 'dossier.json');
if (!existsSync(dossierPath)) fail('out/dossier.json is missing (run main.ts first)');
let dossier;
try {
  dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
} catch (err) {
  fail(`out/dossier.json does not parse: ${err.message}`);
}
if (dossier.schema !== 'makefun/dossier/v1') fail(`dossier schema is ${dossier.schema}, expected makefun/dossier/v1`);
if (typeof dossier.text !== 'string' || !dossier.text.startsWith('## Game')) fail('dossier text does not start with the Game block');
if (!Array.isArray(dossier.images) || dossier.images.length !== 4) fail(`dossier lists ${dossier.images?.length ?? 0} images, expected 4`);

for (let i = 0; i < expected.length; i += 1) {
  const name = expected[i];
  const image = dossier.images[i];
  if (!image || image.name !== name) fail(`dossier image ${i + 1} is ${image?.name ?? 'missing'}, expected ${name}`);
  const file = join(shotsDir, name);
  if (!existsSync(file)) fail(`screenshots/${name} is missing`);
  const hash = sha256(file);
  if (image.sha256 !== hash) fail(`screenshots/${name} sha256 ${hash} does not match dossier ${image.sha256}`);
  console.log(`check: ${name} ok (sha256 ${hash.slice(0, 12)}…)`);
}

const indexPath = join(root, 'game', 'index.html');
if (!existsSync(indexPath)) fail('game/index.html is missing');
const index = readFileSync(indexPath, 'utf8');
if (!index.includes('src/main.js')) fail('game/index.html does not load src/main.js');
for (const source of ['game/src/config.js', 'game/src/world.js', 'game/src/render.js', 'game/src/input.js', 'game/src/shots.js', 'game/src/sound.js', 'game/src/random.js']) {
  if (!dossier.text.includes(source)) fail(`dossier text does not mention ${source}`);
}
console.log(`check: dossier ok (${readFileSync(dossierPath).length} bytes), 4 screenshots match, game/index.html present`);
console.log('check: PASS');
