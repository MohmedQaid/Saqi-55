<div align="center">
  <img src="./assets/readme/hero-card.svg" alt="SAQI 55 — Daily date-palm valve minutes from a 50 AED salt meter and open weather data" width="100%" />
</div>

<p align="center">
  <a href="#the-problem"><strong>The Problem</strong></a> &nbsp;·&nbsp;
  <a href="#the-solution"><strong>The Solution</strong></a> &nbsp;·&nbsp;
  <a href="#prototype--2-level-game"><strong>Prototype &amp; Game</strong></a> &nbsp;·&nbsp;
  <a href="#open-data--research-sources"><strong>Open Data &amp; Citations</strong></a> &nbsp;·&nbsp;
  <a href="#repository-structure"><strong>File Structure</strong></a> &nbsp;·&nbsp;
  <a href="#math-background"><strong>Math Background (End)</strong></a>
</p>

> [!NOTE]
> **Quick Guide:** This README explains the core idea, the mobile web prototype (`/app`), the 2-level simulation (`/sim`), and the exact open datasets used. The full **Math Background**—along with a note on how we sourced and validated the equations from published research—is included at the [very end of this document](#math-background).

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## The Problem

In Abu Dhabi's Al Dhafra region alone, there are **8,980 farms** and **2.35 million farm date palms**—about 35% of the Emirate's registered farms and palms ([ADAFSA, 2024](#research-citations)). Around **97%** of Abu Dhabi's groundwater is brackish or saline, and aquifers are pumped roughly **20 times faster** than natural rainfall refills them ([EAD, 2025](#research-citations)). Under **Abu Dhabi Law No. 5 of 2016**, farm wells have strict annual extraction limits tracked by flow meters.

Despite this, field trials in the UAE show that many farms water every adult palm a fixed **275 liters every day**, winter and summer, regardless of well salinity ([Al-Muaini et al., 2019](#research-citations)):

- **Salty water slows root uptake:** At high salinity (`15 dS/m`), osmotic resistance prevents a date palm from drinking `275 L/day`. Even after adding extra water to rinse salt past the roots, an adult palm needs roughly **120–137 L/day** on average across the year.
- **Half the water is wasted, and extra salt is dumped:** Pouring `275 L/day` wastes roughly half the pumped groundwater and imports tens of tons of dissolved salt onto the soil.
- **Existing fixes miss real farm constraints:** Automated soil sensors cost thousands of dirhams per farm, printed brochures do not adjust to daily weather, and the workers opening hand section valves often do not read technical tables in English or Arabic.

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## The Solution

**SAQI 55** turns daily saline irrigation into one spoken number—**how many minutes to open each palm section valve today**—using tools a farm can adopt for ~**50 AED** with **0 AED** recurring server or voice costs:

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>1. One-Time Setup (5 min)</strong><br/>
      The farm owner taps GPS (or selects their UAE oasis) and times how many seconds one palm water bubbler takes to fill a <strong>10-liter bucket</strong> to get exact pipe speed (<code>L/min</code>).
    </td>
    <td width="33%" valign="top">
      <strong>2. Weekly Salt Check (2 min)</strong><br/>
      Once a week, the worker dips a <strong>50 AED handheld EC pen</strong> into running bubbler water in the shade, scans or enters the reading, and taps to confirm (<code>dS/m</code>).
    </td>
    <td width="34%" valign="top">
      <strong>3. Daily Voice Guide (10 sec)</strong><br/>
      Each morning, the web app pulls local daily evaporation (<code>ET0</code>) from Open-Meteo and speaks the exact valve runtime in <strong>English, Arabic, Urdu, Hindi, or Bengali</strong>.
    </td>
  </tr>
</table>

If well salinity reaches dangerous levels (`≥ 15 dS/m` for adult palms or `> 5 dS/m` for young offshoots), the app either calculates a **Sweet-Water Mixing Ratio** (if a sweet tank is available) or activates **Safe Survival Mode** warning the owner not to over-irrigate or plant young offshoots on that well.

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## Prototype & 2-Level Game

Because date palms take months to show biological stress in the field, this project ships two views in a single static web app (zero paid backend, offline-capable PWA, ready for Netlify HTTPS deployment) sharing the exact same calculation engine ([`src/science/irrigationModel.js`](./src/science/irrigationModel.js)):

| Route | Purpose |
| :--- | :--- |
| **`/app`** | **Real-World Farmer Mobile PWA** — Live phone GPS, live Open-Meteo `ET0` fetch, live 10L bucket stopwatch, rear-camera salt-pen scanner with sun-glare Shade Check, unit converter (`dS/m`, `µS/cm`, `ppm`), and 5-language browser voice commands. |
| **`/sim`** | **Illustrative 2-Level Farm Game + 1-Year Data Comparison** — Sequential demonstration of traditional fixed watering vs. the SAQI 55 workflow across 365 days of Al Dhafra weather, with procedural Web Audio desert/water sound effects (strictly no music). |

### Game Walkthrough (`/sim`)

#### Level 1 — Traditional Fixed Habit (`275 L/day`)
The player opens the section hand valve using the common fixed `275 L/palm/day` schedule on a `15.0 dS/m` well. Over 365 days, extraction hits **10,038 m³** per 100 palms (breaching a `6,000 m³` annual legal allowance on **Day 219**) and dumps **96 metric tons** of salt onto the sand basins.

<div align="center">
  <img src="./assets/screenshots/level1-old-habit.png" alt="Level 1 — Traditional 275 L/day fixed watering on an Al Dhafra date palm section" width="96%" />
</div>

<br/>

#### Level 2 — Smart Watering with the Floating SAQI 55 Mobile Widget
In Level 2, SAQI 55 appears directly inside the farm viewport as a **zero-scroll floating mobile phone widget**. The player taps **Locate** on the mini farm map, walks the worker to the first palm's water bubbler to run a physical **10-second bucket flow measurement** (`15 L/min`), tests the `50 AED` salt pen (`15.0 dS/m`), hears the voice command, and runs the 365-day weather-adaptive schedule.

<table>
  <tr>
    <td width="50%">
      <img src="./assets/screenshots/level2-bubbler-test.png" alt="Level 2 — Physical 10-second 10L bucket calibration at the palm bubbler" width="100%" />
      <p align="center"><sub>Physical 10-second 10L bucket test at the palm bubbler</sub></p>
    </td>
    <td width="50%">
      <img src="./assets/screenshots/level2-mobile-widget.png" alt="Level 2 — Unified floating SAQI 55 phone widget with daily valve time and 5-language voice" width="100%" />
      <p align="center"><sub>Unified zero-scroll SAQI 55 phone widget with 5-language voice</sub></p>
    </td>
  </tr>
</table>

#### End-of-Game Numbers Comparison
Only after completing both levels does the game reveal the side-by-side 365-day numbers and legal quota chart—comparing `10,038 m³` (`96 t` salt, limit broken) against **4,392 m³** (`42 t` salt, **56% water saved** on the live 2025 Open-Meteo ERA5 archive, or `5,005 m³` / **50% saved** on the offline seasonal fallback curve).

<div align="center">
  <img src="./assets/screenshots/results-comparison.png" alt="1-Year Comparison — 56% groundwater saved and 54 fewer tons of salt dumped across 100 date palms" width="96%" />
</div>

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## Open Data & Research Sources

### What Is Real Data vs. Simulated Benchmark?
To keep every claim auditable:
1. **Real Open Meteorological Data (Open-Meteo APIs, CC BY 4.0, no API key required):**
   - **Live Daily Weather (`/app`):** Fetches daily FAO-56 Penman-Monteith reference evapotranspiration (`et0_fao_evapotranspiration`) and max temperature for the farm's GPS coordinates:
     [`https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai`](https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai)
   - **365-Day Historical Weather (`/sim`):** Fetches the full 2025 daily ERA5-Land `et0_fao_evapotranspiration` series for Al Dhafra (`23.65°N, 53.70°E`, `2025-01-01` to `2025-12-31`):
     [`https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai`](https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai)
   - **Offline Desert Fallback:** [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json) bundles a local 365-day Al Dhafra seasonal `ET0` curve calibrated to the `~137 L/palm/day` UAE field average so both views keep working without internet access.
2. **Real Published Field & Government Figures:** The `275 L/palm/day` baseline, saline palm uptake behavior at `5` vs. `15 dS/m`, and Abu Dhabi farm/groundwater statistics come directly from the peer-reviewed and official sources cited below.
3. **Modeled Farm Benchmark Parameters:** Because private farm well-meter logs are not public, the game simulates a representative **100-adult-palm valve section** (`A = 22.5 m²`, `Kc = 0.90`, `15.0 L/min` bubbler flow, `15.0 dS/m` well salinity, `6,000 m³/year` reference quota) run day-by-day through our deterministic irrigation engine.

### Research Citations
- **Al-Muaini, A., Green, S., Dakheel, A., Abdullah, A.-H., Abou Dahr, W. A., Dixon, S., Kemp, P., & Clothier, B. (2019).** Irrigation management with saline groundwater of a date palm cultivar in the hyper-arid United Arab Emirates. *Agricultural Water Management*, 211, 123–131. [https://doi.org/10.1016/j.agwat.2018.09.042](https://doi.org/10.1016/j.agwat.2018.09.042)
- **Allen, R. G., Pereira, L. S., Raes, D., & Smith, M. (1998).** *Crop Evapotranspiration — Guidelines for Computing Crop Water Requirements* (FAO Irrigation and Drainage Paper 56). Food and Agriculture Organization of the United Nations, Rome. [https://www.fao.org/3/x0490e/x0490e00.htm](https://www.fao.org/3/x0490e/x0490e00.htm)
- **ADAFSA (2024).** *Annual Statistical Report & Agricultural Wealth Data for the Emirate of Abu Dhabi (2022/2023)*, Indicator `#01.01.01`, p. 4. Abu Dhabi Agriculture and Food Safety Authority / Open Data Platform. [https://data.abudhabi](https://data.abudhabi)
- **EAD (2025) & Abu Dhabi Law No. (5) of 2016.** *Climate Change Adaptation Plan for the Environment Sector (2025–2050)* & Groundwater Salinity Reports, p. 24; alongside *Law No. (5) of 2016 Concerning Groundwater Regulation in the Emirate of Abu Dhabi*. Environment Agency – Abu Dhabi. [https://www.ead.gov.ae](https://www.ead.gov.ae)

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## Repository Structure

Zero framework bloat or build-step lock-in—native ES modules, HTML5 Canvas, Web Audio API, Web Speech API, and an offline Service Worker:

```text
Saqi-55/
├── index.html                      # Single-page entry shell (/sim and /app)
├── manifest.webmanifest            # Mobile PWA install manifest
├── sw.js                           # Offline-first Service Worker
├── netlify.toml                    # Netlify static build & SPA routing config
├── _redirects                      # SPA route rules (/app, /sim -> /index.html)
├── package.json                    # Scripts: npm start, npm test, npm run build
│
├── assets/
│   ├── icons/                      # SAQI 55 brand marks & 512px PWA icon
│   ├── readme/                     # Custom editorial SVG banner & dividers for README
│   └── screenshots/                # In-game screenshots (Levels 1 & 2, Results)
│
├── data/
│   └── al-dhafra-2025-et0.json     # 365-day Al Dhafra offline fallback ET0 series
│
├── styles/
│   ├── theme.css                   # Desert parchment palette, ink borders & buttons
│   ├── app.css                     # Farmer Mobile PWA (/app) layout
│   └── game.css                    # Zero-scroll 2D game & floating mobile widget styles
│
├── src/
│   ├── main.js                     # Route controller (/sim and /app) & sound mute toggle
│   ├── science/                    # Shared deterministic engine (used by both App & Game)
│   │   ├── irrigationModel.js      # Core uptake, bounded salt-flushing & 365-day math
│   │   ├── weatherService.js       # Open-Meteo Forecast & ERA5 Archive client + cache
│   │   └── penOcr.js               # Camera Shade Check glare guard & 7-segment LCD OCR
│   ├── audio/
│   │   ├── soundEffects.js         # Procedural Web Audio desert, valve, bucket & water SFX
│   │   └── voiceGuide.js           # 5-language stitched voice guide (EN, AR, UR, HI, BN)
│   ├── app/                        # Real-World Farmer Mobile PWA (/app)
│   │   ├── farmerAppView.js        # Persisted 3-tab mobile workflow shell
│   │   ├── setupTab.js             # GPS location, live 10L bucket stopwatch & farm config
│   │   ├── saltCheckTab.js         # Camera salt-pen scan, unit conversion & confirmation
│   │   └── dailyCommandTab.js      # Daily valve minutes, safety modes & voice player
│   └── game/                       # 2D Illustrative UAE Date Farm Game (/sim)
│       ├── gameView.js             # Level 1 -> Level 2 -> Final Numbers orchestration
│       ├── farmCanvas.js           # 60fps responsive canvas loop & 10s bucket calibration
│       ├── farmArt.js              # Al Dhafra fort, dunes, date palms, sand rings & bubblers
│       ├── particles.js            # Wind sand motes, bubbler droplets, bucket fill & salt
│       ├── sidePanelApp.js         # In-scene floating SAQI 55 mobile phone widget
│       └── resultsView.js          # 1-year KPI comparison & legal quota chart
│
├── scripts/
│   ├── dev-server.mjs              # Zero-dependency local HTTP server (port 4173)
│   └── verify-build.mjs            # Static asset & 365-day dataset integrity check
│
└── tests/
    └── irrigationModel.test.mjs    # Automated Node unit tests for all equations
```

### Run Locally

```bash
npm test        # Run automated equation & 365-day simulation tests
npm run build   # Verify static files and 365-day dataset integrity
npm start       # Serve locally at http://127.0.0.1:4173 (/sim and /app)
```

<img src="./assets/readme/divider.svg" alt="" width="100%" />

## Math Background

> [!IMPORTANT]
> **Transparency Note from the Developers:** We are software developers, not agricultural scientists or groundwater hydrologists. Some empirical constants in soil-physics and crop-salinity literature go beyond our personal domain expertise—so rather than inventing our own formulas, we built this engine directly from published UAE saline date-palm research ([Al-Muaini et al., 2019](#research-citations)) and standard FAO-56 guidelines ([Allen et al., 1998](#research-citations)), cross-checking outputs across multiple sources so the numbers match measured UAE field ranges without breaking on high-salinity wells.

All calculations run identically inside [`src/science/irrigationModel.js`](./src/science/irrigationModel.js) for both `/app` and `/sim`:

1. **Bubbler Pipe Flow Rate (`Q_Lpm`)** from the 10-liter bucket test (`t_seconds` to fill `10 L`, default `40 s`):
   ```text
   Q_Lpm = (10 / t_seconds) * 60     // 40 s -> 15.0 L/min per palm bubbler
   ```

2. **Salinity Unit Normalization (`ECw` in `dS/m`, clamped to `0.5 – 35.0 dS/m`):**
   - `mS/cm` or `dS/m`: `ECw = value`
   - `µS/cm`: `ECw = value / 1000`
   - `ppm`: `ECw = value / 640`

3. **Osmotic Uptake Reduction Factor (`Ks`)** — empirical reduction in how much water roots pull in as well salinity rises above `4.0 dS/m` (calibrated to Al-Muaini et al., 2019):
   ```text
   If ECw <= 4.0:   Ks = 1.0
   If ECw >  4.0:   Ks = max(0.38, 1.0 - 0.036 * (ECw - 4.0))
   ```
   *(At `ECw = 15.0 dS/m`, `Ks = 0.604` — the tree drinks at ~60% of its freshwater rate.)*

4. **Daily Tree Water Uptake (`ETc_adj` in `Liters/palm/day`)** using Open-Meteo daily `ET0` (`mm/day`), crop coefficient `Kc = 0.90`, and shaded canopy area `A = 22.5 m²` (adult palm) or `6.0 m²` (young offshoot), where `1 mm` over `1 m² = 1 Liter`:
   ```text
   ETc_adj = ET0 * Kc * A * Ks
   ```

5. **Bounded Salt-Flushing Multiplier (`M_leach`) & Daily Target (`V_liters`)** — Textbook leaching fractions (`ECw / (5 * ECe - ECw)`) divide by zero and blow up on hyper-saline desert wells. Following UAE sandy-soil trials, SAQI 55 adds a bounded 15%–50% rinse buffer to push salt below the root zone safely:
   ```text
   M_leach  = min(1.50, 1.15 + 0.023 * ECw)     // 1.495 at 15.0 dS/m
   V_liters = round(ETc_adj * M_leach)
   ```

6. **Section Hand-Valve Runtime (`T_minutes`), Dissolved Salt Mass, & High-Salinity Guards:**
   ```text
   T_minutes      = max(1, round(V_liters / Q_Lpm))
   Salt_grams_day = V_liters * 0.64 * ECw
   ```
   - When `ECw > 15 dS/m` (adult) or `> 5 dS/m` (offshoot) and sweet water (`EC_sweet ≈ 0.5 dS/m`) is available, the dilution blend ratio is `R_sweet = (ECw - EC_limit) / (ECw - EC_sweet)`.
   - When no sweet water tank exists, **Safe Survival Mode** locks guidance to `V_liters` and warns against over-watering or planting young offshoots on that well.
