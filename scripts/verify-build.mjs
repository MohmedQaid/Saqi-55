import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MODULE_ORDER = [
  'src/science/irrigationModel.js',
  'src/science/weatherService.js',
  'src/science/penOcr.js',
  'src/audio/soundEffects.js',
  'src/audio/elevenVoiceSprites.js',
  'src/audio/voiceGuide.js',
  'src/app/setupTab.js',
  'src/app/saltCheckTab.js',
  'src/app/dailyCommandTab.js',
  'src/app/farmerAppView.js',
  'src/game/farmArt.js',
  'src/game/particles.js',
  'src/game/farmCanvas.js',
  'src/game/sidePanelApp.js',
  'src/game/resultsView.js',
  'src/game/gameView.js',
  'src/citationsView.js',
  'src/main.js'
];

const CSS_ORDER = [
  'styles/theme.css',
  'styles/app.css',
  'styles/game.css'
];

const REQUIRED_FILES = [
  'manifest.webmanifest',
  'sw.js',
  'netlify.toml',
  '_redirects',
  'assets/icons/saqi-logo.png',
  'assets/icons/saqi-symbol.png',
  'assets/icons/saqi-symbol-light.png',
  'assets/icons/favicon.png',
  'assets/icons/pwa-icon-512.png',
  'assets/audio/voice-en.mp3',
  'assets/audio/voice-ar.mp3',
  'assets/audio/voice-ur.mp3',
  'assets/audio/voice-hi.mp3',
  'assets/audio/voice-bn.mp3',
  'assets/videos/saqi55-intro-en.mp4',
  'assets/videos/saqi55-intro-ar.mp4',
  'data/al-dhafra-2025-et0.json',
  ...CSS_ORDER,
  ...MODULE_ORDER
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

const datasetRaw = fs.readFileSync(
  path.join(ROOT, 'data/al-dhafra-2025-et0.json'),
  'utf8'
);
const dataset = JSON.parse(datasetRaw);
if (!Array.isArray(dataset.days) || dataset.days.length !== 365) {
  console.error('Build check failed — data/al-dhafra-2025-et0.json must contain 365 days.');
  process.exit(1);
}

function pngDataUri(relPath) {
  const b64 = fs.readFileSync(path.join(ROOT, relPath)).toString('base64');
  return `data:image/png;base64,${b64}`;
}

const VOICE_B64_MAP = {
  en: fs.readFileSync(path.join(ROOT, 'assets/audio/voice-en.mp3')).toString('base64'),
  ar: fs.readFileSync(path.join(ROOT, 'assets/audio/voice-ar.mp3')).toString('base64'),
  ur: fs.readFileSync(path.join(ROOT, 'assets/audio/voice-ur.mp3')).toString('base64'),
  hi: fs.readFileSync(path.join(ROOT, 'assets/audio/voice-hi.mp3')).toString('base64'),
  bn: fs.readFileSync(path.join(ROOT, 'assets/audio/voice-bn.mp3')).toString('base64')
};

const ICON_MAP = {
  './assets/icons/saqi-logo.png': pngDataUri('assets/icons/saqi-logo.png'),
  '/assets/icons/saqi-logo.png': pngDataUri('assets/icons/saqi-logo.png'),
  './assets/icons/saqi-symbol.png': pngDataUri('assets/icons/saqi-symbol.png'),
  '/assets/icons/saqi-symbol.png': pngDataUri('assets/icons/saqi-symbol.png'),
  './assets/icons/saqi-symbol-light.png': pngDataUri('assets/icons/saqi-symbol-light.png'),
  '/assets/icons/saqi-symbol-light.png': pngDataUri('assets/icons/saqi-symbol-light.png')
};

function replaceIconPaths(text) {
  let out = text;
  for (const [key, uri] of Object.entries(ICON_MAP)) {
    out = out.split(key).join(uri);
  }
  return out;
}

function transformEsModuleToCjs(relPath, code) {
  const dir = path.posix.dirname(relPath);
  let out = replaceIconPaths(code).replace(/\bimport\.meta\.url\b/g, 'window.location.href');

  out = out.replace(
    /import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, specifiers, specPath) => {
      const targetId = path.posix.normalize(path.posix.join(dir, specPath));
      const formatted = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/g, ': '))
        .join(', ');
      return `const { ${formatted} } = __req(${JSON.stringify(targetId)});`;
    }
  );

  out = out.replace(
    /export\s+const\s+([A-Za-z0-9_$]+)\s*=/g,
    'const $1 = exports.$1 ='
  );
  out = out.replace(
    /export\s+class\s+([A-Za-z0-9_$]+)/g,
    'const $1 = exports.$1 = class $1'
  );
  out = out.replace(
    /export\s+(async\s+)?function\s+([A-Za-z0-9_$]+)/g,
    (_, asyncKw, fnName) => `exports.${fnName} = ${fnName}; ${asyncKw || ''}function ${fnName}`
  );

  return out;
}

const combinedCss = CSS_ORDER.map((rel) =>
  fs.readFileSync(path.join(ROOT, rel), 'utf8')
).join('\n\n');

const moduleEntries = MODULE_ORDER.map((relPath) => {
  const raw = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const transformed = transformEsModuleToCjs(relPath, raw);
  return `  ${JSON.stringify(relPath)}: function(exports, __req) {\n${transformed}\n  }`;
}).join(',\n');

const compiledJs = `(function () {
  "use strict";
  window.__SAQI55_BUNDLED_WEATHER__ = ${JSON.stringify(dataset)};
  window.__SAQI55_VOICE_B64__ = ${JSON.stringify(VOICE_B64_MAP)};
  var __factories = {
${moduleEntries}
  };
  var __cache = {};
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    var mod = { exports: {} };
    __cache[id] = mod;
    __factories[id](mod.exports, __req);
    return mod.exports;
  }
  __req("src/main.js");
})();`;

new Function(compiledJs);

const safeJsForInlineScript = compiledJs.replace(/<\/script>/gi, '<\\/script>');
const symbolUri = ICON_MAP['./assets/icons/saqi-symbol.png'];
const faviconUri = pngDataUri('assets/icons/favicon.png');

const compiledIndexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#184D4E" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SAQI 55" />
  <meta
    name="description"
    content="SAQI 55 (ساقي 55): Smart Date Palm Watering Made Simple."
  />

  <title>SAQI 55 · ساقي 55</title>

  <link rel="icon" type="image/png" href="${faviconUri}" />
  <link rel="apple-touch-icon" href="${faviconUri}" />
  <script>
    if (window.location.protocol !== 'file:') {
      var m = document.createElement('link');
      m.rel = 'manifest';
      m.href = './manifest.webmanifest';
      document.head.appendChild(m);
    }
  </script>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&family=JetBrains+Mono:wght@600;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
    rel="stylesheet"
  />

  <style id="saqi55-styles">
${combinedCss}
  </style>
</head>
<body>
  <header class="saqi-topbar">
    <a href="./index.html" class="saqi-brand" id="brand-home-link" title="Back to Home">
      <img src="${symbolUri}" alt="SAQI 55 Emblem" class="saqi-brand-icon" />
      <div class="saqi-brand-text">
        <div class="saqi-brand-title">
          <span>SAQI 55</span>
          <span class="saqi-brand-ar">ساقي 55</span>
        </div>
      </div>
    </a>

    <div class="saqi-nav-controls">
      <nav class="saqi-mode-switch" aria-label="Switch Experience">
        <button type="button" class="saqi-mode-btn" data-navmode="sim">
          <span class="mode-lbl-full">Simulation</span>
          <span class="mode-lbl-short">Sim</span>
        </button>
        <button type="button" class="saqi-mode-btn" data-navmode="app">
          <span class="mode-lbl-full">Farmer App</span>
          <span class="mode-lbl-short">App</span>
        </button>
      </nav>

      <button type="button" class="saqi-citations-btn" id="open-citations-btn" aria-haspopup="dialog" aria-expanded="false">
        <span class="mode-lbl-full">Citation and Data Sources</span>
        <span class="mode-lbl-short">Citations</span>
      </button>
    </div>
  </header>

  <main id="app-view-root"></main>

  <script id="saqi55-bundle">
${safeJsForInlineScript}
  </script>
</body>
</html>
`;

const oldFileBundle = path.join(ROOT, 'src/saqi55.file.js');
if (fs.existsSync(oldFileBundle)) {
  fs.unlinkSync(oldFileBundle);
}

fs.writeFileSync(path.join(ROOT, 'index.html'), compiledIndexHtml, 'utf8');

console.log(
  `SAQI 55 static build verified (${REQUIRED_FILES.length + 1} core files, 365 Al Dhafra daily records, self-contained index.html synced).`
);
