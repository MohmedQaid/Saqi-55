<div align="center">

<br/>

<img src="./assets/readme/01-hero.svg" alt="SAQI 55 — Daily date-palm valve minutes for salty UAE wells" width="100%" />

<br/><br/>

<a href="#brief"><strong>Brief</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#game--prototype"><strong>Game &amp; App</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#open-data-variables--citations"><strong>Data, Variables &amp; Law</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#file-structure"><strong>Files</strong></a> &nbsp;&nbsp;·&nbsp;&nbsp;
<a href="#math-background"><strong>Math Background (Bottom)</strong></a>

</div>

<br/>

## Brief

- **Current Practice:** Many UAE date farms give every adult palm a fixed **275 L/day** year-round, winter or summer, regardless of well salinity.
- **Why Research Says It Fails:** About **97%** of Abu Dhabi groundwater is salty. UAE field trials prove high salinity (`15 dS/m`) slows root water uptake—so an adult palm only needs **~120–137 L/day** even with extra rinse water to flush salt below the roots. Pouring `275 L/day` wastes half the water and dumps extra tons of salt onto the soil.
- **Legal Protection (Abu Dhabi Law No. 5 of 2016):** Under *Abu Dhabi Law No. (5) of 2016 Concerning the Regulation of Groundwater*, groundwater is public government property regulated by the Environment Agency – Abu Dhabi (EAD) through metered well permits and maximum extraction quotas. Cutting daily waste keeps farms safely under their annual well allowance, protecting owners from compliance warnings, permit violations, and legal fines.
- **How We Solved It:** **SAQI 55** pairs a one-time **10L bucket** pipe test, a weekly **50 AED salt-pen** check, and daily **Open-Meteo** evaporation data to speak exact daily valve minutes in the worker's language at **0 AED** recurring cost.
- **How This README Is Structured:** Visual overview → **Game & Mobile Prototype** → **Open Data, Full Simulation Variables & Legal/Research Citations** → **File Structure** → **Math Background & Developer Note** at the very end.

<br/>

<div align="center">

<img src="./assets/readme/02-problem-solution.svg" alt="Problem: 275 L/day fixed habit vs Solution: 11 min spoken daily valve time" width="100%" />

<br/><br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Game & Prototype

Two views sharing one engine ([`src/science/irrigationModel.js`](./src/science/irrigationModel.js)) — **no paid backend, offline-capable PWA**:

- **`/app` (Mobile Farmer PWA):** Phone GPS · 10L bucket stopwatch · camera salt-pen scan with sun-glare check · 5-language voice (`EN, AR, UR, HI, BN`).
- **`/sim` (2-Level Farm Game):** Play **Level 1** (`275 L/day` habit), then **Level 2** (floating SAQI 55 phone widget + 10-second bubbler test), then review the 1-year outcome.

<br/>

<div align="center">

<img src="./assets/screenshots/level1-old-habit.png" alt="Level 1 — Fixed 275 L/day habit" width="94%" />
<p><sub><strong>Level 1:</strong> Fixed 275 L/day breaks the 6,000 m³ well limit on Day 219 and crusts basins with salt.</sub></p>

<br/>

<img src="./assets/screenshots/level2-bubbler-test.png" alt="Level 2 — 10-second 10L bucket flow test at the palm bubbler" width="94%" />
<p><sub><strong>Level 2 (Calibration):</strong> Walk to the bubbler and measure a 10L bucket for 10 seconds inside one zero-scroll screen.</sub></p>

<br/>

<img src="./assets/screenshots/level2-mobile-widget.png" alt="Level 2 — Unified floating SAQI 55 phone widget" width="94%" />
<p><sub><strong>Level 2 (Widget):</strong> GPS, pipe speed, 15.0 dS/m salt confirm, and 5-language voice inside one floating phone widget.</sub></p>

<br/>

<img src="./assets/readme/03-year-data.svg" alt="1-Year Data: 56% Water Saved, -54t Less Salt, Safe under 6,000 m3 limit" width="100%" />

<br/><br/>

<img src="./assets/screenshots/results-comparison.png" alt="1-Year Results Comparison" width="94%" />

<br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Open Data, Variables & Citations

### Open Datasets Used
- **Live Daily Weather (`/app`):** [Open-Meteo Forecast API — Al Dhafra (`23.65°N, 53.70°E`)](https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai) (`et0_fao_evapotranspiration`, CC BY 4.0).
- **365-Day 2025 Weather (`/sim`):** [Open-Meteo ERA5 Historical Archive (`2025-01-01` to `2025-12-31`)](https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai), with [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json) as offline fallback (`56%` saved on live 2025 ERA5 / `50%` saved on offline fallback).

### All Variables Used in the 365-Day Simulation
Every parameter driving the end-of-game numbers in [`src/science/irrigationModel.js`](./src/science/irrigationModel.js):

| Variable | Value in `/sim` | Role / Notes |
| :--- | :--- | :--- |
| **Coordinates (`lat, lon`)** | `23.65°N, 53.70°E` | Al Dhafra region, Emirate of Abu Dhabi |
| **Daily Evaporation (`ET0`)** | `2.8 – 10.6 mm/day` | 365 daily records (`~6.58 mm/day` 2025 ERA5 mean; `7.50 mm/day` offline curve) |
| **Palms per Valve (`N_palms`)** | `100` palms | Single hand-valve irrigation section |
| **Canopy Shaded Area (`A`)** | `22.5 m²` | Adult date palm (`6.0 m²` when set to young offshoot in `/app`) |
| **Crop Coefficient (`Kc`)** | `0.90` | FAO-56 adult date palm coefficient |
| **10L Bucket Fill Time (`t_sec`)** | `40 s` | Timed at one palm water bubbler |
| **Bubbler Flow Rate (`Q_Lpm`)** | `15.0 L/min` | Derived from `(10 / 40) × 60` per palm bubbler |
| **Well Water Salinity (`ECw`)** | `15.0 dS/m` | High-salinity brackish groundwater (`1 mS/cm = 1 dS/m`; valid clamp `0.5 – 35.0`) |
| **Dissolved Salt Factor** | `0.64 g/L` per `dS/m` | `9.6 g` dissolved salt per liter at `15.0 dS/m` |
| **Osmotic Factor (`Ks`)** | `0.604` (at `15 dS/m`) | `1.0` for `ECw ≤ 4.0`; `max(0.38, 1 − 0.036 × (ECw − 4))` above `4.0` |
| **Salt-Flush Multiplier (`M_leach`)**| `1.495` (at `15 dS/m`) | `min(1.50, 1.15 + 0.023 × ECw)` bounded desert-sand leaching |
| **Sweet-Water Tank (`hasSweetWater`)**| `false` | Remote desert well (activates Safe Survival Mode; `EC_sweet = 0.5 dS/m` if `true`) |
| **Salinity Safety Limits (`EC_limit`)**| `15.0` / `5.0 dS/m` | Upper unmixed threshold for adult palms (`15.0`) and young offshoots (`5.0`) |
| **Traditional Habit (Level 1)** | `275 L/palm/day` | Fixed `18 min/day` valve open time (`10,037.5 m³/year` for 100 palms) |
| **Annual Well Quota (`Quota`)** | `6,000 m³/year` | Reference legal well allowance per 100 palms (`60 m³/palm/year`) |
| **Initial Soil Salinity (`ECe`)** | `9.5 dS/m` | Starting sandy root-zone `ECe` (`~11.8 dS/m` steady with SAQI 55 vs `>24 dS/m` crusted) |

### Research & Legal Citations
1. **Al-Muaini et al. (2019)** — UAE saline date-palm uptake & `275 L/day` vs `~137 L/day` trials, *Agricultural Water Management*, 211, 123–131. [DOI: 10.1016/j.agwat.2018.09.042](https://doi.org/10.1016/j.agwat.2018.09.042)
2. **Allen et al. (1998)** — *Crop Evapotranspiration (FAO Irrigation and Drainage Paper 56)*. [FAO-56 Document](https://www.fao.org/3/x0490e/x0490e00.htm)
3. **Abu Dhabi Law No. (5) of 2016** — *Law No. (5) of 2016 Concerning the Regulation of Groundwater in the Emirate of Abu Dhabi* (establishes government ownership of groundwater, well licensing, flow-meter monitoring, and permitted extraction limits under EAD). [UN FAOLEX Legal Record (`LEX-FAOC173009`)](https://www.fao.org/faolex/results/details/en/c/LEX-FAOC173009) · [EAD Laws & Legislations](https://www.ead.gov.ae/en/about-us/our-laws-and-legislations)
4. **ADAFSA (2024)** — Abu Dhabi Agricultural Statistical Report (`8,980` Al Dhafra farms · `2.35M` palms, Indicator `#01.01.01`). [Abu Dhabi Open Data](https://data.abudhabi)
5. **EAD (2025)** — *Climate Change Adaptation Plan for the Environment Sector (2025–2050)* & Groundwater Salinity Reports (`97%` saline groundwater · `20×` extraction vs. recharge). [Environment Agency – Abu Dhabi](https://www.ead.gov.ae)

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

- **Where It Comes From:** Combines standard **FAO-56** weather evapotranspiration ([Allen et al., 1998](#research--legal-citations)) with empirical saline date-palm uptake and sandy-soil salt-flushing trials from the UAE ([Al-Muaini et al., 2019](#research--legal-citations)).
- **Fixed Constants vs. Farm Inputs:**
  - *Literature Constants:* `Kc = 0.90`, canopy `A = 22.5` or `6.0 m²`, `Ks` curve (`4.0 dS/m` threshold, `0.036` slope, `0.38` floor), `M_leach` bounds (`1.15 + 0.023·ECw`, capped at `1.50`), `0.64 g/L` salt factor, and `15` / `5 dS/m` safety limits.
  - *Gathered On-Site:* 10L bucket seconds `t_sec`, palm stage, palms per valve `N_palms`, sweet-tank availability, and GPS (set once); handheld EC pen salinity `ECw` (checked weekly).
  - *Fetched Daily:* Local `ET0 (mm/day)` pulled automatically from Open-Meteo.
- **What Each Step Means:**
  1. **Pipe Flow (`Q_Lpm`):** Converts the 10-liter bucket timer into liters per minute per bubbler.
  2. **Osmotic Salt Reduction (`Ks`):** Lowers the tree's water-uptake factor as well salinity rises past `4.0 dS/m`.
  3. **Uptake + Safe Salt Rinse (`V`):** Multiplies daily `ET0` thirst (`ET0 × Kc × A × Ks`) by a capped `15%–50%` leaching multiplier (`M_leach`) so salt is pushed past the roots without textbook division-by-zero blowups on hyper-saline wells.
  4. **Valve Minutes & Salt Load:** Divides target liters `V` by pipe speed `Q_Lpm` to get exact valve minutes, tracks dissolved salt (`V × 0.64 × ECw`), and computes sweet-water dilution `R_sweet = (ECw − EC_limit) / (ECw − EC_sweet)` when a sweet tank is available.

<br/>

<div align="center">
<img src="./assets/readme/05-math-flow.svg" alt="Shared Equation Pipeline" width="100%" />
</div>

<br/>

> [!NOTE]
> **Developer Note:** We are software developers, not agricultural scientists or hydrologists. We do not claim deep personal expertise over every empirical soil-salinity constant—instead, every number and equation above was taken directly from the cited UAE date-palm research ([Al-Muaini et al., 2019](#research--legal-citations)) and FAO-56 guidelines ([Allen et al., 1998](#research--legal-citations)) and cross-checked across multiple sources.
