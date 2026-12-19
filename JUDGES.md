# SAQI 55 — Notes for Judges

**Live prototype:** [https://saqi-55.netlify.app](https://saqi-55.netlify.app) · **Full detail:** [README.md](./README.md)

## Overview

A research-to-code tool, based on Al-Muaini et al. (2019), that helps date-palm farms reduce water waste.<br />
Zero recurring cost; the only thing a farm buys is a 50 AED salinity pen.

## Technical Diagram

<img src="./assets/readme/06-judges-flow.svg" alt="Farm sets it up once → Salinity measured weekly → Exact valve opening minutes given" width="100%" />

## Technical Notes

**1. One-time setup.** In Settings the farm picks a voice language, a location (Al Dhafra, Ghayathi, Al Ain, Ras Al Khaimah, or the phone's GPS), and times how many seconds one bubbler takes to fill a 10-liter bucket. That time becomes the bubbler speed: `Q = (10 / seconds) × 60` L/min (40 s gives 15 L/min).

**2. Weather by location.** The app sends the farm's latitude and longitude to the Open-Meteo Forecast API (`api.open-meteo.com/v1/forecast`) and reads today's `et0_fao_evapotranspiration`, the FAO-56 reference evapotranspiration `ET0` in mm/day. It fetches a new reading the first time the app is opened each day (UAE time) and whenever the location is changed, and keeps that reading on the device. With no connection it falls back to the last cached reading, then to a bundled 365-day Al Dhafra dataset ([`data/al-dhafra-2025-et0.json`](./data/al-dhafra-2025-et0.json)), and tries the live API again the next time the app is opened.

**3. Weekly salinity.** The farmer types the pen reading (dS/m, µS/cm, or ppm). The app converts it to dS/m, clamps it to 0.5–35.0, and treats it as valid for 7 days. Once it expires, the app shows no minutes until a new reading is entered.

**4. The calculation.** All of it lives in [`src/science/irrigationModel.js`](./src/science/irrigationModel.js):

```text
Liters per palm = round(ET0 × Kc × A × Ks × M_leach)
Valve minutes   = round(Liters per palm ÷ Q)        (minimum 1)
```

| Term | Value | Meaning |
| :--- | :--- | :--- |
| `ET0` | from Open-Meteo | Daily evaporation at the farm's location (mm/day) |
| `Kc` | `0.90` | FAO-56 crop coefficient for adult date palms |
| `A` | `22.5 m²` | Adult palm canopy area |
| `Ks` | `1.0` up to 4 dS/m, then `max(0.38, 1 − 0.036 × (ECw − 4))` | Salty water slows root uptake, so the palm needs less |
| `M_leach` | `min(1.50, 1.15 + 0.023 × ECw)` | Extra rinse (+15% to +50%) that pushes salt below the roots |
| `ECw` | weekly pen reading | Well salinity in dS/m |
| `Q` | from the bucket test | Bubbler speed in L/min |

The constants come from the two sources the project cites: FAO-56 (Allen et al., 1998) and Al-Muaini et al. (2019).

Worked example, asserted in the unit tests: `ET0 = 7.5`, `ECw = 15 dS/m`, `Q = 15 L/min` gives **137 L per palm, 9 minutes**, against the fixed 275 L/day habit.

**5. Salinity safety.** At or above the 15 dS/m adult-palm limit, a farm with no sweet-water tank gets a high-salinity warning with the minutes. Above the limit, a farm that has a sweet tank gets a sweet-water mixing percentage instead.

**6. Output in five languages.** The result is one large number of minutes plus one sentence ("Open each palm section valve for 9 minutes today."), shown on screen and spoken aloud in **English, Arabic, Urdu, Hindi, and Bengali**, with right-to-left layout for Arabic and Urdu. Settings labels are in English. The app installs to a phone home screen as an offline PWA with the voice packs bundled.

**7. Verification.** `npm test` runs 8 unit tests covering the flow calculation, unit conversion, `Ks` and `M_leach`, the daily result, sweet-water mixing, the 365-day simulation, all five language strings, and the daily weather refresh.

## Novelty

According to our research, no public tool currently translates this paper into a practical, farmer-ready app. SAQI 55 is:

- **Technically accurate.** Every constant and equation is taken from the cited paper and FAO-56, and the math is open and unit-tested.
- **Affordable.** 0 AED recurring cost, and a 50 AED salinity pen is the only purchase.
- **Simple on purpose.** One screen, one number, one spoken sentence in the worker's own language, so every farmer can benefit, not only technical ones. All the math stays in the background.

We are committed to this beyond the hackathon. Our plan is to onboard farms one at a time, tailor the setup to each farm's layout, gather field feedback, and then publish native versions on Google Play and the App Store, so that affordable research-to-code reaches real farms.

## What Is Real

**The research is published and peer-reviewed.** Al-Muaini, A., Green, S., Dakheel, A., Abdullah, A.-H., Abou Dahr, W. A., Dixon, S., Kemp, P., & Clothier, B. (2019). *Irrigation management with saline groundwater of a date palm cultivar in the hyper-arid United Arab Emirates.* **Agricultural Water Management**, 211, 123–131. [DOI: 10.1016/j.agwat.2018.09.042](https://doi.org/10.1016/j.agwat.2018.09.042)

**The app is theoretically functional on a real farm** with basin bubblers and mature adult palms (not young offshoots). The prototype assumes a single valve setup: one bucket-timed bubbler speed and one well salinity per farm. Valve minutes do not depend on how many palms a valve feeds, so the same minutes apply to every valve whose bubblers fill at that speed from that well. Valves with different bubbler speeds would each need their own bucket test, which the prototype does not yet store.

**The simulation uses realistic reference values, not values tuned to inflate savings.**

- Well salinity follows a seasonal 13.6–16.4 dS/m curve averaging 15.0 dS/m, the saline groundwater benchmark from the paper.
- Bubbler speed is 15 L/min (a 10-liter bucket in 40 s). It only converts liters into minutes, so it does not change the water-saving percentage.
- Weather is a full year of 2025 daily `ET0` for Al Dhafra from Open-Meteo.
- The comparison is the fixed 275 L per palm per day habit documented in the paper.

For 100 adult palms over one year, the simulation saves about 57% of pumped water on the live 2025 Open-Meteo archive and 51% (4,904 m³ against 10,037.5 m³) on the bundled offline dataset. These are simulated results, not field measurements.

**No live farm trial yet.** We tried to partner with local farms, but scheduling conflicts with our final exams prevented a live trial during the hackathon. We are still looking for farm partners.
