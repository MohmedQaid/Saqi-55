<div align="center">

<br/>

<img src="./assets/readme/01-hero.svg" alt="SAQI 55: Daily date-palm valve minutes for salty UAE wells" width="100%" />

</div>

<br/>

**Live Demo (Simulation & Farmer App):** [https://saqi-55.netlify.app](https://saqi-55.netlify.app)

- [2-Page Executive Brief (PDF)](./SAQI-55-Brief.pdf)
- [Brief](#brief)
- [Game, Farmer App & Offline PWA](#game--prototype)
- [Open Data, Variables & Citations](#open-data-variables--citations)
- [Farm Rollout & Production Plan](#farm-rollout--production-plan)
- [Running Locally & Files](#running-locally--files)
- [Math Background (Bottom)](#math-background)

<br/>

## Brief

- **Why the Name "SAQI 55":** *Saqi* (*ساقي*) means *"the waterer"* in Arabic, and **55** honors the **UAE's 55th National Day**, which coincided with our development of this app. We chose it as a clear differentiator that reflects our commitment to serve the UAE as much as we can.
- **Context & Current Practice:** In UAE desert farming regions like **Al Dhafra (Abu Dhabi)**, home to **8,980 farms and 2.35 million date palms** ([ADAFSA, 2024](#research--legal-citations)) where **groundwater wells are the primary water source**, field studies show farms commonly give every adult palm a fixed **275 L/day** year-round, winter or summer ([Al-Muaini et al., 2019](#research--legal-citations)).
- **Why Research Says It Fails:** About **97%** of Abu Dhabi groundwater is brackish/saline and wells are pumped **20× faster** than natural recharge ([EAD, 2025](#research--legal-citations)). UAE date-palm trials ([Al-Muaini et al., 2019](#research--legal-citations)) and FAO-56 crop guidelines ([Allen et al., 1998](#research--legal-citations)) show that high salinity (`15 dS/m`) slows root water uptake, so an adult palm only needs **~118–137 L/day** *including* a **`+49%` extra salt-flushing rinse** (`~79–90 L` tree uptake + `~39–45 L` extra flush). Pouring `275 L/day` wastes half the well and dumps extra tons of salt onto the soil.
- **Legal Protection (Abu Dhabi Law No. 5 of 2016):** Under *Abu Dhabi Law No. (5) of 2016 Concerning the Regulation of Groundwater*, groundwater is public government property regulated by EAD through metered well permits and maximum extraction quotas. Cutting daily waste keeps farms under their annual well allowance, protecting owners from warnings, permit violations, and legal fines.
- **How We Solved It:** **SAQI 55** combines daily **Open-Meteo** evaporation data (`ET0`), a weekly **50 AED salt-pen** check, and calibrated pipe flow to speak one clear morning instruction (exact section-valve minutes) in the worker's own language (`EN, AR, UR, HI, BN`) at **0 AED** recurring cost.
- **How This README Is Structured:** Concept flow diagram below → **Game, Farmer App & Offline PWA** → **Open Data, Full Simulation Variables & Citations** → **Farm Rollout & Production Plan** → **Running Locally & Repository Files** → **Math Background & Student Note** at the very end.

<br/>

<div align="center">

<img src="./assets/readme/02-how-it-works.svg" alt="How SAQI 55 combines Open-Meteo ET0, 50 AED salt pen, and capped salt rinse into one spoken daily valve command" width="100%" />

<br/><br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Game & Prototype

One unified entry page ([`index.html`](./index.html), live at [**saqi-55.netlify.app**](https://saqi-55.netlify.app)) with a **2-button welcome chooser** (**Try Simulation** · **Try Farmer App**), a top **`[ Simulation | Farmer App ]`** switcher, and a separate **`Citation and Data Sources`** modal popup, all sharing [`src/science/irrigationModel.js`](./src/science/irrigationModel.js) as a **100% static, offline-capable PWA**:

- **Farmer App (`#app` / `/app`):** Top **⚙ Setup** popup for one-time calibration (starts at `? MIN` until configured) · left-to-right **Weekly Salt Pen → Daily Valve Timer** flow · separate compact Water (`L/palm`) & Salt (`dS/m`) boxes · 5-language voice (`EN, AR, UR, HI, BN`).
- **Farm Simulation (`#sim` / `/sim`):** 3-step in-frame game progression (**Level 1 · Old Habit → Level 2 · SAQI 55 → Key Numbers**) with live **`☀️ / 🌙 DAY`** counter and **`Daily Water`** (`— L/day` until calibrated) on top + stacked **`Well Legal annual limit`** & **`Year`** bars at the bottom. Features a `5s` (2× speed) bucket test, **`? Why`** equation diagrams, 3 smooth day/night morning valve cycles (`● VALVE OPEN` → water → `● VALVE CLOSED`), periodic morning salt-pen checks (`13.6–16.4 dS/m`), and an in-frame **Key Numbers** comparison screen with **`↺ Replay`**.
- **Installable Offline PWA (No `.apk` or iOS Build Needed):** Even without a native Android `.apk` or iOS App Store build, SAQI 55 is installable directly to any phone's home screen from Chrome or Safari via [`manifest.webmanifest`](./manifest.webmanifest) and continues working **without internet** on remote farms using its **Service Worker** ([`sw.js`](./sw.js)), which caches the app shell and the last Open-Meteo weather reading.

<br/>

<div align="center">

<img src="./assets/screenshots/pwa-install-mobile.png" alt="Install SAQI 55 directly from mobile Chrome to the home screen as an offline-capable PWA" width="94%" />
<p><sub><strong>Installable Offline PWA:</strong> Add SAQI 55 to the home screen directly from Chrome or Safari — works offline via Service Worker (<code>sw.js</code>) with zero APK warnings.</sub></p>

<br/>

<img src="./assets/screenshots/level1-old-habit.png" alt="Level 1: Fixed 275 L/day habit breaking the 6,000 m³ well legal annual limit during morning watering" width="94%" />
<p><sub><strong>Level 1:</strong> Fixed 275 L/day breaks the 6,000 m³ well legal annual limit on Day 219 during morning watering and crusts basins with salt.</sub></p>

<br/>

<img src="./assets/screenshots/level2-bubbler-test.png" alt="Level 2: 5s 10L bucket calibration, ? Why equation drawer, and animated 50 AED salt-pen dip" width="94%" />
<p><sub><strong>Level 2 (Calibration &amp; Salt-Pen Dip):</strong> Time a 10L bucket at the palm bubbler, inspect <code>? Why</code> equation steps, and dip the 50 AED salt pen into fresh bubbler water.</sub></p>

<br/>

<img src="./assets/screenshots/level2-mobile-widget.png" alt="Level 2: Compact SAQI 55 phone widget, 3 smooth morning valve cycles, and periodic weekly salt-pen checks" width="94%" />
<p><sub><strong>Level 2 (Morning Valve Cycles &amp; Weekly Checks):</strong> Worker opens and closes the section valve across 3 smooth day/night cycles while weekly salt-pen checks update daily valve minutes.</sub></p>

<br/>

<img src="./assets/readme/03-year-data.svg" alt="1-Year Data: 57% Water Saved, -54t Less Salt, Safe under 6,000 m3 legal limit" width="100%" />

<br/><br/>

<img src="./assets/screenshots/results-comparison.png" alt="In-frame Key Numbers comparison screen inside the game UI with Replay button" width="94%" />
<p><sub><strong>Key Numbers (Step 3 Inside Game Frame):</strong> Side-by-side 365-day comparison and cumulative well-quota chart inside the same game frame with instant <code>↺ Replay</code>.</sub></p>

<br/>

<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />

</div>

## Open Data, Variables & Citations

### Open Datasets Used
- **Live Daily Weather (`/app`):** [Open-Meteo Forecast API (Al Dhafra `23.65°N, 53.70°E`)](https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai) (`et0_fao_evapotranspiration`, CC BY 4.0).
- **365-Day 2025 Weather (`/sim`):** [Open-Meteo ERA5 Historical Archive (`2025-01-01` to `2025-12-31`)](https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai), with [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json) as the bundled offline fallback (`57%` saved / `4,321 m³` on live 2025 ERA5; `51%` saved / `4,904 m³` on offline fallback).

### Simulation Data & Farm Assumptions
Our simulation uses real historical Al Dhafra weather (`ET0` from Open-Meteo, backed offline by [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json)). Because well salinity (`ECw`) and bubbler flow speed (`Q`) differ from farm to farm, the simulation sets standard baseline values — **not** tuned to inflate results:
- **Bubbler speed (`40 s` for 10 L → `15.0 L/min`):** Does **not** alter any water-savings statistic (`m³`, `% saved`, or salt tons). In `Minutes = round(V / Q)`, flow rate only converts the already-calculated daily liter target `V` into valve open minutes.
- **Well salinity (`13.6–16.4 dS/m`, `15.0 dS/m` mean):** Taken directly from the published `15 dS/m` (`S3`) saline groundwater benchmark in [Al-Muaini et al. (2019)](#research--legal-citations), not chosen to skew savings (even fresher `5 dS/m` wells save `~25%` in the same study). On real farms, the Farmer App measures both inputs on-site.

### All Variables Used in the 365-Day Simulation
Every parameter driving the end-of-game numbers in [`src/science/irrigationModel.js`](./src/science/irrigationModel.js):

| Variable | Value in `/sim` | Role / Notes |
| :--- | :--- | :--- |
| **Coordinates (`lat, lon`)** | `23.65°N, 53.70°E` | Al Dhafra region, Emirate of Abu Dhabi |
| **Daily Evaporation (`ET0`)** | `2.06 – 12.17 mm/day` | 365 daily records (`6.58 mm/day` 2025 ERA5 mean; `7.50 mm/day` offline curve) |
| **Palms per Valve (`N_palms`)** | `100` palms | Single hand-valve irrigation section |
| **Canopy Shaded Area (`A`)** | `22.5 m²` | Adult fruiting date palm canopy area |
| **Crop Coefficient (`Kc`)** | `0.90` | FAO-56 adult date palm coefficient |
| **10L Bucket Fill Time (`t_sec`)** | `40 s` | Timed at one palm water bubbler |
| **Bubbler Flow Rate (`Q_Lpm`)** | `15.0 L/min` | Derived from `(10 / 40) × 60` per palm bubbler |
| **Well Water Salinity (`ECw`)** | `13.6 – 16.4 dS/m` (52 weekly checks) | Seasonal aquifer curve (`15.0 dS/m` annual mean; winter `13.6` to peak summer `16.4 dS/m`; clamp `0.5 – 35.0`) |
| **Dissolved Salt Factor** | `0.64 g/L` per `dS/m` | `8.7 – 10.5 g/L` across seasons (`9.6 g/L` at `15.0 dS/m` mean) |
| **Osmotic Factor (`Ks`)** | `0.554 – 0.654` (`0.604` at `15 dS/m`) | `1.0` for `ECw ≤ 4.0`; `max(0.38, 1 − 0.036 × (ECw − 4))` above `4.0` |
| **Salt-Flush Multiplier (`M_leach`)**| `1.463 – 1.500` (`1.495` at `15 dS/m`) | `min(1.50, 1.15 + 0.023 × ECw)`, adding **`+46%–50%` extra salt-flushing rinse** (`+39 L/day` mean on live ERA5; `+44 L/day` offline) |
| **Sweet-Water Tank (`hasSweetWater`)**| `false` | Remote desert well (activates Safe Survival Mode; `EC_sweet = 0.5 dS/m` if `true`) |
| **Salinity Safety Limit (`EC_limit`)**| `15.0 dS/m` | Upper unmixed threshold for adult date palms |
| **Traditional Habit (Level 1)** | `275 L/palm/day` | Fixed `18 min/day` valve open time (`10,037.5 m³/year` for 100 palms) |
| **Annual Well Quota (`Quota`)** | `6,000 m³/year` | Reference legal annual well allowance per 100 palms (`60 m³/palm/year`) |
| **Initial Soil Salinity (`ECe`)** | `9.5 dS/m` | Starting sandy root-zone `ECe` (`~11.6 dS/m` steady with SAQI 55 vs `>17 dS/m` crusted) |

### Research & Legal Citations
1. **Al-Muaini et al. (2019):** UAE saline date-palm uptake & `275 L/day` vs `~137 L/day` trials, *Agricultural Water Management*, 211, 123–131. [DOI: 10.1016/j.agwat.2018.09.042](https://doi.org/10.1016/j.agwat.2018.09.042)
2. **Allen et al. (1998):** *Crop Evapotranspiration (FAO Irrigation and Drainage Paper 56)*. [FAO-56 Document](https://www.fao.org/3/x0490e/x0490e00.htm)
3. **Abu Dhabi Law No. (5) of 2016:** *Law No. (5) of 2016 Concerning the Regulation of Groundwater in the Emirate of Abu Dhabi* (establishes government ownership of groundwater, well licensing, flow-meter monitoring, and permitted extraction limits under EAD). [UN FAOLEX Legal Record (`LEX-FAOC173009`)](https://www.fao.org/faolex/results/details/en/c/LEX-FAOC173009) · [EAD Laws & Legislations](https://www.ead.gov.ae/en/about-us/our-laws-and-legislations)
4. **ADAFSA (2024):** Abu Dhabi Agricultural Statistical Report (`8,980` Al Dhafra farms · `2.35M` palms, Indicator `#01.01.01`). [Abu Dhabi Open Data](https://data.abudhabi)
5. **EAD (2025):** *Climate Change Adaptation Plan for the Environment Sector (2025–2050)* & Groundwater Salinity Reports (`97%` saline groundwater · `20×` extraction vs. recharge). [Environment Agency – Abu Dhabi](https://www.ead.gov.ae)

<div align="center">
<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />
</div>

## Farm Rollout & Production Plan

- **Per-Farm Workflow Study & `0 AED` Ongoing Cost:** Before distributing SAQI 55 in production, we plan to study each participating farm's daily valve routine on-site, tailor calibration to its layout, and assist with one-time initial setup, after which the system runs indefinitely at **0 AED** recurring cost.
- **Bubblers vs. Drippers (UAE Field Reality):** High-flow basin bubblers (*فوارات*) are historically the most common emitter on UAE date farms because they resist clogging in saline well water (`10–15+ dS/m`), which is why our MVP uses the 10-liter bucket timer ([Al-Muaini et al., 2019](#research--legal-citations)). Modernized UAE farms also use **surface and subsurface drip irrigation** lines promoted under ADAFSA water-efficiency programs, so for drip-equipped farms we tailor setup directly to dripper emitter flow (`L/hr` × emitters per palm).
- **Intentional MVP Simplicity & Agency Service Model:** Extra flow-rate menus were intentionally excluded from this MVP to keep the worker screen fast and clutter-free. Because the source code is open, an agricultural agency or local service team can adopt the repo and provide custom per-farm setup as an onboarding service.
- **Google Play & Apple App Store Roadmap:** SAQI 55 ships today as an instant zero-install Web PWA, and our next milestone is meeting farmers in the field to shape a generalized native release for **Google Play** and the **Apple App Store**, using active developer accounts our team already holds on both platforms for other projects.

<div align="center">
<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />
</div>

## Running Locally & Files

**No deployment is needed** — SAQI 55 is already live and ready to try at [**https://saqi-55.netlify.app**](https://saqi-55.netlify.app).

If you want to run your own copy:
- **Open Locally:** Download the repository and open [`index.html`](./index.html) directly in any browser (no server or build step needed).
- **Optional Netlify Hosting:** Drag and drop the repository folder (or [`index.html`](./index.html)) onto [`app.netlify.com/drop`](https://app.netlify.com/drop). [`_redirects`](./_redirects) and [`netlify.toml`](./netlify.toml) handle routing automatically.

```text
Saqi-55/
├── index.html                  # Standalone-ready unified entry (synced via npm run build)
├── SAQI-55-Brief.pdf           # Concise 2-page executive brief & demo handout
├── manifest.webmanifest        # Mobile PWA manifest
├── sw.js                       # Offline Service Worker
├── netlify.toml / _redirects   # Zero-build static Netlify routing
├── assets/
│   ├── audio/                  # Offline 5-language studio voice packs (EN, AR, UR, HI, BN)
│   ├── icons/                  # SAQI 55 brand marks & PWA icon
│   ├── readme/                 # Custom animated SVG cards & dividers
│   ├── screenshots/            # Padded in-game & PWA screenshots
│   └── videos/                 # 1-minute vertical EN & AR overview videos
├── data/al-dhafra-2025-et0.json# Offline 365-day Al Dhafra ET0 fallback
├── styles/                     # theme.css, app.css, game.css
├── src/
│   ├── main.js                 # Video landing page, PWA install guide & mode router
│   ├── citationsView.js        # Open data, research DOIs, assumptions & limits
│   ├── science/                # irrigationModel.js, weatherService.js, penOcr.js
│   ├── audio/                  # soundEffects.js, elevenVoiceSprites.js, voiceGuide.js
│   ├── app/                    # Farmer PWA (Testing/Farmer mode, Setup, Salt Pen, Timer)
│   └── game/                   # 2D Canvas art, particles, widget & results
├── scripts/                    # Local preview server & index.html build sync
└── tests/                      # Local Node unit tests (irrigationModel.test.mjs)
```

```bash
npm start      # Local preview at http://127.0.0.1:4173
npm run build  # Verify files & sync standalone index.html
npm test       # Run unit tests
```

<div align="center">
<img src="./assets/readme/04-wave-divider.svg" alt="" width="100%" />
</div>

## Math Background

- **Where It Comes From:** Combines standard **FAO-56** weather evapotranspiration ([Allen et al., 1998](#research--legal-citations)) with empirical saline date-palm uptake and sandy-soil salt-flushing trials from the UAE ([Al-Muaini et al., 2019](#research--legal-citations)).
- **Fixed Constants vs. Farm Inputs:**
  - *Literature Constants:* `Kc = 0.90`, adult canopy `A = 22.5 m²`, `Ks` curve (`4.0 dS/m` threshold, `0.036` slope, `0.38` floor), `M_leach` bounds (`1.15 + 0.023·ECw`, capped at `1.50`), `0.64 g/L` salt factor, and `15.0 dS/m` adult salinity limit.
  - *Gathered On-Site:* 10L bucket seconds `t_sec`, adult palms per valve `N_palms`, sweet-tank availability, and GPS (set once); handheld EC pen salinity `ECw` (checked weekly).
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
> **Student Team Note:** We are students, not agricultural scientists or hydrologists. We do not claim deep personal expertise over every empirical soil-salinity constant; instead, every number and equation above was taken directly from the cited UAE date-palm research ([Al-Muaini et al., 2019](#research--legal-citations)) and FAO-56 guidelines ([Allen et al., 1998](#research--legal-citations)) and cross-checked across multiple sources.

<br/>

## Project Contributors

1. Mohammed Ahmed Abdulnoor Ahmed
2. Ahmed Aidarous Mohamed Alkaff
3. Khalid Ahmed Al Khawaldah
