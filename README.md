<img src="./assets/readme/01-hero.svg" alt="SAQI 55: Daily date-palm valve minutes for salty UAE wells" width="100%" />

**Live Prototype:** [https://saqi-55.netlify.app](https://saqi-55.netlify.app)

[Brief](#brief) · [Prototype](#prototype) · [Data, Variables & Citations](#data-variables--citations) · [Farm Rollout & Production Plan](#farm-rollout--production-plan) · [Tester Feedback & Iterations](#tester-feedback--iterations) · [Technical Appendix & Math](#technical-appendix--math)

---

## Brief

### For prototyping purposes, SAQI 55 assumes basin bubblers, a single valve setup, and mature adult palms (not young offshoots). Because farms vary in shape and size, we plan to work directly with each farm to build a dedicated minimal version tailored to that specific farm.

SAQI 55 is a research-backed watering guide estimated to save more than 50% of saline groundwater on UAE date farms while keeping wells within Abu Dhabi Law No. 5 of 2016 extraction limits to help owners avoid warnings and fines [1][3].

In regions like Al Dhafra (8,980 farms and 2.35 million date palms), farms rely primarily on groundwater wells where 97% of the water is saline and extraction runs 20× faster than natural recharge, yet most farms still pump a fixed 275 L/day per adult palm year-round [1][4][5].

UAE field trials and FAO-56 guidelines show that high salinity slows root water uptake, meaning an adult palm at 15 dS/m needs only ~118–137 L/day including a +46% to +50% extra salt-flushing rinse [1][2].

SAQI 55 combines daily Open-Meteo evaporation data, a weekly 50 AED salt-pen check, and a one-time 10-liter bucket flow timing to speak exact daily section-valve minutes at 0 AED recurring cost; its name pairs *Saqi* (*ساقي*, "the waterer") with **55** in honor of the UAE's 55th National Day.

---

## Prototype

You can try SAQI 55 directly at [https://saqi-55.netlify.app](https://saqi-55.netlify.app), which opens with a short video walking through the problem, science, and workflow.

The web app speaks daily valve instructions in five worker languages (English, Arabic, Urdu, Hindi, and Bengali) and installs straight to any iPhone or Android home screen as an offline Progressive Web App via [`sw.js`](./sw.js), requiring no `.apk` or App Store build.

It runs completely offline on remote farms using cached audio packs and the last weather reading (we also included an interactive simulation on the site so you can visualize how SAQI 55 operates across a full year compared to the fixed 275 L/day habit).

---

## Data, Variables & Citations

Live daily evaporation (`ET0`) for the Farmer App is fetched from the [Open-Meteo Forecast API](https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai) (CC BY 4.0), while the 365-day simulation uses the [Open-Meteo 2025 ERA5 Historical Archive](https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai) for Al Dhafra (`23.65°N, 53.70°E`), backed offline by [`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json) (yielding 57% water saved / 4,321 m³ on live 2025 ERA5 and 51% / 4,904 m³ on the offline fallback).

Because pipe flow speed and well salinity vary from farm to farm, the simulation uses transparent reference values that are not tuned to inflate results.

Bubbler flow speed (`15.0 L/min` from a `40 s` 10-liter bucket fill) does not change any water-savings percentage or salt total; it only converts the already-calculated daily liter target into valve open minutes (`Minutes = round(V / Q)`).

Seasonal well salinity (`13.6–16.4 dS/m`, `15.0 dS/m` annual mean across 52 weekly checks) is taken directly from the published `15 dS/m` (`S3`) saline groundwater benchmark in Al-Muaini et al. [1] (even fresher `5 dS/m` wells still save ~25% in the same study). On real farms, both inputs are measured on-site. All 16 model variables are listed in the [Technical Appendix](#all-variables-used-in-the-365-day-simulation) below.

### References

1. **Al-Muaini et al. (2019):** UAE saline date-palm uptake & `275 L/day` vs `~137 L/day` trials, *Agricultural Water Management*, 211, 123–131. [DOI: 10.1016/j.agwat.2018.09.042](https://doi.org/10.1016/j.agwat.2018.09.042)
2. **Allen et al. (1998):** *Crop Evapotranspiration (FAO Irrigation and Drainage Paper 56)*. [FAO-56 Document](https://www.fao.org/3/x0490e/x0490e00.htm)
3. **Abu Dhabi Law No. (5) of 2016:** *Law No. (5) of 2016 Concerning the Regulation of Groundwater in the Emirate of Abu Dhabi* (establishes public groundwater ownership, well licensing, flow-meter monitoring, and annual extraction quotas under EAD). [UN FAOLEX (`LEX-FAOC173009`)](https://www.fao.org/faolex/results/details/en/c/LEX-FAOC173009) · [EAD Laws & Legislations](https://www.ead.gov.ae/en/about-us/our-laws-and-legislations)
4. **ADAFSA (2024):** Abu Dhabi Agricultural Statistical Report (`8,980` Al Dhafra farms · `2.35M` palms, Indicator `#01.01.01`). [Abu Dhabi Open Data](https://data.abudhabi)
5. **EAD (2025):** *Climate Change Adaptation Plan for the Environment Sector (2025–2050)* & Groundwater Salinity Reports (`97%` saline groundwater · `20×` extraction vs. recharge). [Environment Agency – Abu Dhabi](https://www.ead.gov.ae)

---

## Farm Rollout & Production Plan

Before rolling SAQI 55 out to working farms, we plan to study each participating farm's valve routine on-site, help complete the one-time setup, and leave the farm running indefinitely at 0 AED recurring cost.

While high-flow basin bubblers (*فوارات*) are the most common emitter on traditional saline UAE farms because they resist clogging [1], modernized farms also use surface or subsurface drip lines under ADAFSA efficiency programs, so we will tailor calibration to either bubblers or dripper emitter flow (`L/hr` × emitters per palm) per farm.

We intentionally kept extra flow-rate menus out of this MVP so the worker interface stays fast and uncluttered; because the repository is open source, an agricultural agency or local service provider can also use it to onboard farms directly.

Once we gather field feedback from farmers, we plan to ship a generalized native version on Google Play and the Apple App Store using active developer accounts our team already maintains on both platforms.

---

## Tester Feedback & Iterations

**Yazan Nawaf Al-Ahmed** — Director of the Innovation and Entrepreneurship Center, Al Ain University (Abu Dhabi Campus)

In our review conversation, he advised making the interface simpler and more user-friendly, adding clearer instructions and next steps, replacing low-quality default speech with tools like ElevenLabs, and exploring opportunities to test the app in real farm environments.

Following his feedback, we redesigned the app into a much cleaner, more intuitive single-screen workflow that keeps all irrigation math abstracted in the background, and we upgraded all five worker languages to studio-grade ElevenLabs voices using our subscription.

We are actively looking for farm partners to run real-world trials, though we could not reliably complete an on-farm test before our submission deadline.

**Abdulrhman Ahmed Drizi** — Software Engineering Student, Al Ain University

In our conversation after those UI updates, he noted that the prototype felt well-researched with clear citations, worked smoothly, and was user-friendly, while pointing out that it currently assumes a single bubbler type, a single valve setup, and no young offshoot support.

In response, we stated those prototyping assumptions prominently at the top of this README along with our plan to work directly with each farm to build a minimal tailored version suited to its specific layout and size.

---

## Technical Appendix & Math

### All Variables Used in the 365-Day Simulation

Every parameter driving the calculations in [`src/science/irrigationModel.js`](./src/science/irrigationModel.js):

| Variable | Value in `/sim` | Role / Notes |
| :--- | :--- | :--- |
| **Coordinates (`lat, lon`)** | `23.65°N, 53.70°E` | Al Dhafra region, Emirate of Abu Dhabi |
| **Daily Evaporation (`ET0`)** | `2.06 – 12.17 mm/day` | 365 daily records (`6.58 mm/day` 2025 ERA5 mean; `7.50 mm/day` offline curve) |
| **Palms per Valve (`N_palms`)** | `100` palms | Single hand-valve irrigation section |
| **Canopy Shaded Area (`A`)** | `22.5 m²` | Adult fruiting date palm canopy area |
| **Crop Coefficient (`Kc`)** | `0.90` | FAO-56 adult date palm coefficient |
| **10L Bucket Fill Time (`t_sec`)** | `40 s` | Timed at one palm water bubbler |
| **Bubbler Flow Rate (`Q_Lpm`)** | `15.0 L/min` | Derived from `(10 / 40) × 60` per palm bubbler |
| **Well Water Salinity (`ECw`)** | `13.6 – 16.4 dS/m` (52 weekly checks) | Seasonal aquifer curve (`15.0 dS/m` annual mean; winter `13.6` to summer `16.4 dS/m`; clamp `0.5 – 35.0`) |
| **Dissolved Salt Factor** | `0.64 g/L` per `dS/m` | `8.7 – 10.5 g/L` across seasons (`9.6 g/L` at `15.0 dS/m` mean) |
| **Osmotic Factor (`Ks`)** | `0.554 – 0.654` (`0.604` at `15 dS/m`) | `1.0` for `ECw ≤ 4.0`; `max(0.38, 1 − 0.036 × (ECw − 4))` above `4.0` |
| **Salt-Flush Multiplier (`M_leach`)** | `1.463 – 1.500` (`1.495` at `15 dS/m`) | `min(1.50, 1.15 + 0.023 × ECw)`, adding `+46%–50%` extra salt-flushing rinse (`+39 L/day` live ERA5; `+44 L/day` offline) |
| **Sweet-Water Tank (`hasSweetWater`)** | `false` | Remote desert well (activates Safe Survival Mode; `EC_sweet = 0.5 dS/m` if `true`) |
| **Salinity Safety Limit (`EC_limit`)** | `15.0 dS/m` | Upper unmixed threshold for adult date palms |
| **Traditional Habit (Level 1)** | `275 L/palm/day` | Fixed `18 min/day` valve open time (`10,037.5 m³/year` for 100 palms) |
| **Annual Well Quota (`Quota`)** | `6,000 m³/year` | Reference legal annual well allowance per 100 palms (`60 m³/palm/year`) |
| **Initial Soil Salinity (`ECe`)** | `9.5 dS/m` | Starting sandy root-zone `ECe` (`~11.6 dS/m` steady with SAQI 55 vs `>17 dS/m` crusted) |

---

### Math Background

The model combines standard FAO-56 weather evapotranspiration [2] with empirical UAE saline date-palm uptake and sandy-soil salt-flushing trials [1].

Literature constants (`Kc = 0.90`, adult canopy `A = 22.5 m²`, `Ks` osmotic curve with `4.0 dS/m` threshold, `0.036` slope, and `0.38` floor, bounded `M_leach = min(1.50, 1.15 + 0.023 · ECw)`, `0.64 g/L` salt factor, and `15.0 dS/m` adult salinity limit) are paired with on-site farm measurements (one-time 10L bucket seconds `t_sec`, palms per valve `N_palms`, sweet-tank availability, GPS, and weekly EC pen `ECw`) plus daily Open-Meteo `ET0 (mm/day)`.

First, `Q_Lpm = (10 / t_sec) × 60` converts the bucket timer into pipe flow speed, and `Ks` lowers tree uptake as well salinity rises above `4.0 dS/m`. Next, daily target water `V = round(ET0 × Kc × A × Ks × M_leach)` adds a capped `15%–50%` leaching rinse so salt is pushed below the root zone without textbook division-by-zero blowups on hyper-saline wells. Finally, dividing `V / Q_Lpm` yields exact section-valve minutes, `V × 0.64 × ECw` tracks dissolved salt load, and `R_sweet = (ECw − EC_limit) / (ECw − EC_sweet)` computes sweet-water mixing when a sweet tank is available.

<img src="./assets/readme/05-math-flow.svg" alt="Shared Equation Pipeline" width="100%" />

> [!NOTE]
> **Student Team Note:** We are students, not agricultural scientists or hydrologists. We do not claim deep personal expertise over every empirical soil-salinity constant; instead, every number and equation above was taken directly from the cited UAE date-palm research [1] and FAO-56 guidelines [2] and cross-checked across multiple sources.

---

### Visual Previews

<img src="./assets/readme/02-how-it-works.svg" alt="How SAQI 55 combines Open-Meteo ET0, 50 AED salt pen, and capped salt rinse into one spoken daily valve command" width="100%" />

<img src="./assets/readme/03-year-data.svg" alt="1-Year Data: 57% Water Saved, -54t Less Salt, Safe under 6,000 m3 legal limit" width="100%" />

<img src="./assets/screenshots/pwa-install-mobile.png" alt="Install SAQI 55 directly from mobile Chrome to the home screen as an offline-capable PWA" width="94%" />

<img src="./assets/screenshots/level1-old-habit.png" alt="Level 1: Fixed 275 L/day habit breaking the 6,000 m³ well legal annual limit during morning watering" width="94%" />

<img src="./assets/screenshots/level2-bubbler-test.png" alt="Level 2: 5s 10L bucket calibration, ? Why equation drawer, and animated 50 AED salt-pen dip" width="94%" />

<img src="./assets/screenshots/level2-mobile-widget.png" alt="Level 2: Compact SAQI 55 phone widget, 3 smooth morning valve cycles, and periodic weekly salt-pen checks" width="94%" />

<img src="./assets/screenshots/results-comparison.png" alt="In-frame Key Numbers comparison screen inside the game UI with Replay button" width="94%" />

---

### Running Locally & Project Structure

No deployment is required—SAQI 55 is live at [https://saqi-55.netlify.app](https://saqi-55.netlify.app). To run a local copy, download the repository and open [`index.html`](./index.html) in any browser, or drag and drop the folder onto [`app.netlify.com/drop`](https://app.netlify.com/drop) (routing is handled automatically by [`netlify.toml`](./netlify.toml)).

```text
Saqi-55/
├── index.html                   # Standalone unified entry (synced via npm run build)
├── sw.js                        # Offline Service Worker
├── netlify.toml                 # Static Netlify routing & SW cache header
├── package.json                 # Local scripts (start, build, test)
├── data/al-dhafra-2025-et0.json # Bundled 365-day Al Dhafra ET0 fallback
├── assets/                      # PWA manifest, audio packs, icons, videos & visuals
├── src/                         # App, 2D simulation, science engine, audio & styles
├── scripts/                     # Local preview server & index.html build sync
└── tests/                       # Node unit tests (irrigationModel.test.mjs)
```

```bash
npm start      # Local preview at http://127.0.0.1:4173
npm run build  # Verify files & sync standalone index.html
npm test       # Run unit tests
```

---

## Project Contributors

1. Mohammed Ahmed Abdulnoor Ahmed
2. Ahmed Aidarous Mohamed Alkaff
3. Khalid Ahmed Al Khawaldah
