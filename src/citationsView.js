import { sfx } from './audio/soundEffects.js';
import { CLOSE_ICON_SVG } from './app/setupTab.js';

export function renderCitationsModalContent(container, { onClose } = {}) {
  container.innerHTML = `
    <div class="citations-modal-card">
      <header class="citations-modal-topbar">
        <div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <h2 class="citations-modal-title">Citation and data sources</h2>
            <span class="ed-badge mint">Open data and research</span>
          </div>
          <p class="citations-lead">
            Weather datasets, peer-reviewed research, model assumptions, and practical scope boundaries.
          </p>
        </div>
        <button type="button" class="citations-close-btn" id="close-citations-modal-btn" aria-label="Close citations">${CLOSE_ICON_SVG}</button>
      </header>

      <div class="citations-modal-scroll">
        <section class="ed-card citations-section">
          <h3 class="citations-sec-title">1 · Open data sources</h3>
          <div class="citations-list">
            <div class="citation-item">
              <div class="citation-item-head">
                <strong>Open-Meteo Daily Forecast API (FAO-56 ET₀)</strong>
                <span class="ed-badge water">Live API · CC BY 4.0</span>
              </div>
              <p>
                Supplies daily reference evapotranspiration (<code>et0_fao_evapotranspiration</code> in mm/day), max temperature, humidity, and wind speed for the farm’s GPS coordinates (default Al Dhafra <code>23.65°N, 53.70°E</code>).
              </p>
              <a class="citation-link" href="https://api.open-meteo.com/v1/forecast?latitude=23.65&longitude=53.70&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai" target="_blank" rel="noopener noreferrer">
                Inspect live Al Dhafra forecast JSON ↗
              </a>
            </div>

            <div class="citation-item">
              <div class="citation-item-head">
                <strong>Open-Meteo ERA5 2025 Historical Archive (365 days)</strong>
                <span class="ed-badge">Simulation series</span>
              </div>
              <p>
                Full year (<code>2025-01-01</code> to <code>2025-12-31</code>) of daily Al Dhafra FAO-56 <code>ET₀</code> (<code>2.06 – 12.17 mm/day</code>, annual mean <code>6.58 mm/day</code>), paired with an embedded 365-day offline fallback curve (<code>data/al-dhafra-2025-et0.json</code>).
              </p>
              <a class="citation-link" href="https://archive-api.open-meteo.com/v1/archive?latitude=23.65&longitude=53.70&start_date=2025-01-01&end_date=2025-12-31&daily=et0_fao_evapotranspiration,temperature_2m_max&timezone=Asia%2FDubai" target="_blank" rel="noopener noreferrer">
                Inspect 2025 ERA5 365-day archive JSON ↗
              </a>
            </div>
          </div>
        </section>

        <section class="ed-card citations-section">
          <h3 class="citations-sec-title">2 · Research and legal citations</h3>
          <div class="citations-list">
            <div class="citation-item">
              <div class="citation-item-head">
                <strong>Al-Muaini et al. (2019) · UAE saline date-palm field trials</strong>
                <span class="ed-badge mint">Peer-reviewed</span>
              </div>
              <p>
                Al-Muaini, A., Green, S., Dakheel, A., Abdullah, A.-H., Abou Dahr, W. A., Dixon, S., Kemp, P., &amp; Clothier, B. (2019). <em>Irrigation management with saline groundwater of a date palm cultivar in the hyper-arid United Arab Emirates.</em> Agricultural Water Management, 211, 123–131. Documents the <code>275 L/day</code> UAE farm habit, saline osmotic uptake reduction, and <code>~137 L/day</code> schedule including salt-leaching buffer at <code>15 dS/m</code>.
              </p>
              <a class="citation-link" href="https://doi.org/10.1016/j.agwat.2018.09.042" target="_blank" rel="noopener noreferrer">
                DOI: 10.1016/j.agwat.2018.09.042 ↗
              </a>
            </div>

            <div class="citation-item">
              <div class="citation-item-head">
                <strong>Allen et al. (1998) · FAO Irrigation and Drainage Paper 56</strong>
                <span class="ed-badge">FAO standard</span>
              </div>
              <p>
                Allen, R. G., Pereira, L. S., Raes, D., &amp; Smith, M. (1998). <em>Crop Evapotranspiration — Guidelines for Computing Crop Water Requirements.</em> Food and Agriculture Organization of the United Nations, Rome (ISBN <code>92-5-104219-5</code>). Source of the Penman-Monteith <code>ET₀</code> formulation and adult date-palm crop coefficient (<code>Kc = 0.90</code>).
              </p>
              <a class="citation-link" href="https://www.fao.org/3/x0490e/x0490e00.htm" target="_blank" rel="noopener noreferrer">
                FAO-56 official publication ↗
              </a>
            </div>

            <div class="citation-item">
              <div class="citation-item-head">
                <strong>Abu Dhabi Law No. (5) of 2016 · Groundwater regulation</strong>
                <span class="ed-badge amber">UAE law</span>
              </div>
              <p>
                <em>Law No. (5) of 2016 Concerning the Regulation of Groundwater in the Emirate of Abu Dhabi.</em> Establishes public ownership of groundwater, mandatory well licensing, flow-meter tracking, and annual extraction limits enforced by Environment Agency – Abu Dhabi (EAD).
              </p>
              <div style="display:flex; flex-wrap:wrap; gap:16px;">
                <a class="citation-link" href="https://www.fao.org/faolex/results/details/en/c/LEX-FAOC173009" target="_blank" rel="noopener noreferrer">
                  UN FAOLEX record (LEX-FAOC173009) ↗
                </a>
                <a class="citation-link" href="https://www.ead.gov.ae/en/about-us/our-laws-and-legislations" target="_blank" rel="noopener noreferrer">
                  EAD legislation portal ↗
                </a>
              </div>
            </div>

            <div class="citation-item">
              <div class="citation-item-head">
                <strong>ADAFSA (2024) and EAD (2025) · Regional farm and aquifer reports</strong>
                <span class="ed-badge">Official statistics</span>
              </div>
              <p>
                Abu Dhabi Agriculture and Food Safety Authority Statistical Report (Indicator <code>#01.01.01</code>: <code>8,980</code> Al Dhafra farms and <code>2.35M</code> date palms) and EAD Climate Change Adaptation Plan 2025–2050 (<code>97%</code> brackish/saline groundwater; <code>20×</code> extraction vs. natural recharge).
              </p>
              <div style="display:flex; flex-wrap:wrap; gap:16px;">
                <a class="citation-link" href="https://data.abudhabi" target="_blank" rel="noopener noreferrer">
                  Abu Dhabi Open Data ↗
                </a>
                <a class="citation-link" href="https://www.ead.gov.ae" target="_blank" rel="noopener noreferrer">
                  Environment Agency – Abu Dhabi ↗
                </a>
              </div>
            </div>
          </div>
        </section>

        <div class="citations-two-col">
          <section class="ed-card citations-section">
            <h3 class="citations-sec-title">3 · Simulation assumptions</h3>
            <ul class="citations-bullets">
              <li>
                <strong>10L bucket fill speed (<code>40 s</code> = <code>15.0 L/min</code>):</strong> Fixed at <code>15 L/min</code> in the simulation demo. Real pump pressure and nozzle sizes vary from farm to farm, which is why the Farmer App times the farm’s own bubbler during One-Time Setup.
              </li>
              <li>
                <strong>Section size and canopy (<code>100</code> adult palms, <code>22.5 m²</code>):</strong> Models one typical hand-valve zone of mature fruiting date palms (SAQI 55 targets adult palms only).
              </li>
              <li>
                <strong>52-week well salinity (<code>13.6 – 16.4 dS/m</code>):</strong> Models seasonal aquifer drawdown averaging <code>15.0 dS/m</code> without an on-site sweet-water dilution tank (<code>0.64 g/L</code> dissolved salt per <code>dS/m</code>).
              </li>
              <li>
                <strong>Reference well quota (<code>6,000 m³/year</code>):</strong> Benchmark allowance per 100 palms (<code>60 m³/palm/year</code>) used to compare annual well compliance against the fixed <code>275 L/day</code> (<code>10,038 m³/year</code>) habit.
              </li>
            </ul>
          </section>

          <section class="ed-card citations-section">
            <h3 class="citations-sec-title">4 · Scope and data limitations</h3>
            <ul class="citations-bullets">
              <li>
                <strong>Bubblers (<em>فوارات</em>) vs. drip lines:</strong> This MVP calibrates high-flow ring bubblers, the most common emitter on salty UAE wells where fine drippers clog. Farms using surface or subsurface drip lines need emitter-rate (<code>L/hr</code> × emitters/palm) calibration during per-farm onboarding.
              </li>
              <li>
                <strong>Grid weather vs. micro-climate:</strong> Open-Meteo supplies ~9–11 km grid evaporation rather than an in-orchard sensor; dense windbreaks or shade netting can slightly lower local water loss.
              </li>
              <li>
                <strong>Permeable desert-sand profile:</strong> The capped <code>+15%</code> to <code>+50%</code> salt-flushing rinse assumes free-draining desert sand typical of Al Dhafra; shallow hardpan layers require site-specific drainage checks.
              </li>
              <li>
                <strong>Uniform section pressure:</strong> Timing one bubbler assumes even pressure across that valve line; sloped blocks benefit from timing both the first and last palm in the section.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#close-citations-modal-btn')?.addEventListener('click', () => {
    sfx.playTap();
    onClose?.();
  });
}
