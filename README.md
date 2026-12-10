<div align="center">

<br/>

<img src="./assets/readme/01-hero.svg" alt="SAQI 55 — Daily date-palm valve minutes for salty UAE wells" width="100%" />

<br/><br/>

<a href="#brief"><strong>Brief</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#game--prototype"><strong>Game &amp; App</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#open-data--citations"><strong>Open Data &amp; Citations</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#file-structure"><strong>Files</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#math-background"><strong>Math Background (Bottom)</strong></a>

</div>

<br/>

## Brief

- **Current Practice:** Most UAE date farms water every adult palm a fixed **275 L/day** year-round, winter or summer, regardless of well salinity.
- **Why Research Says It Fails:** About **97%** of Abu Dhabi groundwater is salty. UAE field research proves salty water (`15 dS/m`) slows root uptake—so a palm only needs **~120–137 L/day** even with extra water to flush salt past the roots. Pouring `275 L/day` wastes half the well, breaks annual legal quotas, and dumps tons of salt onto the sand.
- **How We Solved It:** **SAQI 55** pairs a one-time **10L bucket** pipe test, a weekly **50 AED salt-pen** reading, and free **Open-Meteo** daily evaporation data to speak exact daily valve minutes in the farm worker's native language at **0 AED** recurring cost.
- **How This README Is Structured:** Visual overview below → **Game & Mobile Prototype** → **Open Data & Research Citations** → **File Structure** → **Math Background & Developer Note** at the very end.

<br/>

<div align="center">

<img src="./assets/readme/02-problem-solution.svg" alt="Problem: 275 L/day fixed habit vs Solution: 11 min spoken daily valve time" width="100%" />

<br/><br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Game & Prototype

Two views sharing one engine ([`src/science/irrigationModel.js`](./src/science/irrigationModel.js)) — **no paid backend, offline-capable PWA**:

- **`/app` (Mobile Farmer PWA):** Phone GPS · 10L bucket timer · camera salt-pen scan with sun-glare check · 5-language voice (`EN, AR, UR, HI, BN`).
- **`/sim` (2-Level Farm Game):** Play **Level 1** (`275 L/day` habit), then **Level 2** (floating SAQI 55 phone widget + 10-second bubbler test), then see the 1-year data.

<br/>

<div align="center">

<img src="./assets/screenshots/level1-old-habit.png" alt="Level 1 — Fixed 275 L/day habit" width="94%" />
<p><sub><strong>Level 1:</strong> Fixed 275 L/day breaks the 6,000 m³ well limit and crusts basins with salt.</sub></p>

<br/>

<img src="./assets/screenshots/level2-bubbler-test.png" alt="Level 2 — 10-second 10L bucket flow test at the palm bubbler" width="94%" />
<p><sub><strong>Level 2 (Calibration):</strong> Walk to the bubbler and measure a 10L bucket for 10 seconds inside one zero-scroll view.</sub></p>

<br/>

<img src="./assets/screenshots/level2-mobile-widget.png" alt="Level 2 — Unified floating SAQI 55 phone widget" width="94%" />
<p><sub><strong>Level 2 (Widget):</strong> GPS, pipe speed, 15.0 dS/m salt confirm, and 5-language voice all inside one floating phone widget.</sub></p>

<br/>

<img src="./assets/readme/03-year-data.svg" alt="1-Year Data: 56% Water Saved, -54t Less Salt, Safe under 6,000 m3 limit" width="100%" />

<br/><br/>

<img src="./assets/screenshots/results-comparison.png" alt="1-Year Results Comparison" width="94%" />

<br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Open Data & Citations

### Exact Datasets Used
- **Live Daily Weather (`/app`):** [Open-Meteo Forecast API — Al Dhafra (`23.65°N, 53.70°E`)](https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai) (`et0_fao_evapotranspiration`, CC BY 4.0).
- **365-Day 2025 Weather (`/sim`):** [Open-Meteo ERA5 Historical Archive (`2025-01-01` to `2025-12-31`)](https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai), with [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json) as offline fallback (`~50%` saved offline / `56%` saved on live 2025 ERA5).
- **Benchmark Scope:** Real daily weather and published UAE palm uptake curves applied to a standardized **100-adult-palm section** (`15.0 dS/m` well, `15 L/min` bubblers, `6,000 m³/yr` legal quota).

### Research
1. **Al-Muaini et al. (2019)** — UAE saline date-palm uptake & `275 L/day` vs `~137 L/day` trials, *Agricultural Water Management*, 211, 123–131. [DOI](https://doi.org/10.1016/j.agwat.2018.09.042)
2. **Allen et al. (1998)** — *FAO Irrigation and Drainage Paper 56* (`ET0` & crop coefficients). [FAO-56](https://www.fao.org/3/x0490e/x0490e00.htm)
3. **ADAFSA (2024)** — Abu Dhabi Agricultural Statistical Report (`8,980` Al Dhafra farms · `2.35M` palms, Indicator `#01.01.01`). [Open Data](https://data.abudhabi)
4. **EAD (2025) & Abu Dhabi Law No. 5 (2016)** — Groundwater salinity (`97%`), extraction (`20×` recharge), and well quotas. [EAD](https://www.ead.gov.ae)

<div align="center">
<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />
</div>

## File Structure

```text
Saqi-55/
├── index.html                  # Unified web entry (/sim and /app)
├── manifest.webmanifest        # Mobile PWA manifest
├── sw.js                       # Offline Service Worker
├── netlify.toml / _redirects   # Static Netlify SPA routing
├── assets/
│   ├── icons/                  # SAQI 55 brand marks & PWA icon
│   ├── readme/                 # Custom animated SVG cards & dividers
│   └── screenshots/            # Padded in-game screenshots
├── data/al-dhafra-2025-et0.json# Offline 365-day Al Dhafra ET0 fallback
├── styles/                     # theme.css, app.css, game.css
├── src/
│   ├── main.js                 # Route switch (/sim, /app) & SFX mute
│   ├── science/                # irrigationModel.js, weatherService.js, penOcr.js
│   ├── audio/                  # soundEffects.js, voiceGuide.js
│   ├── app/                    # Farmer Mobile PWA tabs (Setup, Salt, Today)
│   └── game/                   # 2D Canvas art, particles, widget & results
├── scripts/                    # dev-server.mjs & verify-build.mjs
└── tests/                      # irrigationModel.test.mjs
```

```bash
npm start      # Run locally at http://127.0.0.1:4173 (/sim and /app)
npm test       # Run unit tests
npm run build  # Verify static build & dataset
```

<div align="center">
<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />
</div>

## Math Background

<br/>

<div align="center">
<img src="./assets/readme/05-math-flow.svg" alt="Shared Equation Pipeline" width="100%" />
</div>

<br/>

> [!NOTE]
> **Developer Note:** We are software developers, not agricultural scientists or hydrologists. We do not claim deep personal expertise over every empirical soil-salinity number—instead, every constant and equation above was taken directly from the cited UAE date-palm research ([Al-Muaini et al., 2019](#research)) and FAO-56 guidelines ([Allen et al., 1998](#research)) and cross-checked across multiple sources.
