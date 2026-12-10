import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const REQUIRED_FILES = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'netlify.toml',
  '_redirects',
  'assets/icons/saqi-logo.png',
  'assets/icons/saqi-symbol.png',
  'assets/icons/saqi-symbol-light.png',
  'assets/icons/pwa-icon-512.png',
  'data/al-dhafra-2025-et0.json',
  'styles/theme.css',
  'styles/app.css',
  'styles/game.css',
  'src/main.js',
  'src/science/irrigationModel.js',
  'src/science/weatherService.js',
  'src/science/penOcr.js',
  'src/audio/soundEffects.js',
  'src/audio/voiceGuide.js',
  'src/app/farmerAppView.js',
  'src/app/setupTab.js',
  'src/app/saltCheckTab.js',
  'src/app/dailyCommandTab.js',
  'src/game/gameView.js',
  'src/game/farmCanvas.js',
  'src/game/farmArt.js',
  'src/game/particles.js',
  'src/game/sidePanelApp.js',
  'src/game/resultsView.js'
];

let missing = [];
for (const rel of REQUIRED_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    missing.push(rel);
  }
}

if (missing.length > 0) {
  console.error('Build check failed — missing files:\n  - ' + missing.join('\n  - '));
  process.exit(1);
}

const dataset = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data/al-dhafra-2025-et0.json'), 'utf8')
);
if (!Array.isArray(dataset.days) || dataset.days.length !== 365) {
  console.error('Build check failed — data/al-dhafra-2025-et0.json must contain 365 days.');
  process.exit(1);
}

console.log(`SAQI 55 static build verified (${REQUIRED_FILES.length} core files, 365 Al Dhafra daily records).`);
