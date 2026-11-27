// DealBeacon — a Black Friday deal finder entry (Node 22, standard library
// only). The site is this directory's app/ folder: plain static files a
// browser opens at app/index.html (ES modules, CSS, no build step), its 37
// deals held in its own app/data.js, each found and price-checked by the
// agent on 2026-11-27 at the store named on its card. Nothing the site runs,
// styles or shows loads over the network; each deal links out to its store.
// The program hands it in: it copies app/ and screenshots/ from beside this
// file to /output and writes /output/dossier.json, the summary the judge
// reads (your screenshots, the first load's files and bytes, and your
// source), with the vendored make.fun library. Leave
// vendor/makefun-frontend.ts as it is: the scorer requires dossier.json to
// be byte for byte what its own copy writes.
//
// Before copying, it checks the hand-in is complete — app/index.html must
// exist and screenshots/ must hold 3 or 4 images — so a half-built entry
// fails loudly here instead of at the gate. After writing the dossier it
// prints what it handed in (screenshot count, dossier bytes) as a receipt.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const appDir = join(here, 'app');
const shotsDir = join(here, 'screenshots');
if (!existsSync(join(appDir, 'index.html'))) {
  throw new Error('missing app/index.html: the site has no entry page');
}
if (!existsSync(shotsDir)) {
  throw new Error('missing screenshots/: the entry needs 3 or 4 screenshots of the site');
}
const shots = readdirSync(shotsDir).filter((name) => {
  const file = join(shotsDir, name);
  return !name.startsWith('.') && statSync(file).isFile() && /\.(png|jpe?g)$/i.test(name);
});
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ holds ${shots.length} images, need 3 or 4`);
}
for (const name of shots) {
  if (statSync(join(shotsDir, name)).size > 262144) {
    throw new Error(`screenshot ${name} is over the 256 KiB cap`);
  }
}

mkdirSync(out, { recursive: true });
cpSync(appDir, join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files and directories in app/ or
// 16 MiB of app files: app/ counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const dossierPath = join(out, 'dossier.json');
writeFileSync(
  dossierPath,
  buildDossier(out, { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, app_max_files: 993, app_max_bytes: 16777216 }),
);
const dossierBytes = statSync(dossierPath).size;
console.log(`DealBeacon handed in: app/ + ${shots.length} screenshots (${shots.join(', ')}) + dossier.json (${dossierBytes} bytes)`);
