import { mountGameExperience } from './game/gameView.js';
import { mountFarmerApp } from './app/farmerAppView.js';
import { renderCitationsModalContent } from './citationsView.js';
import { sfx } from './audio/soundEffects.js';

const viewRoot = document.getElementById('app-view-root');
const brandLink = document.getElementById('brand-home-link');
const modeBtns = document.querySelectorAll('[data-navmode]');
const citationsBtn = document.getElementById('open-citations-btn');

let unmountCurrentView = null;
let currentMode = null;
let citationsModalEl = null;

function resolveRouteMode() {
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();

  if (hash === '#app' || hash === '#/app') return 'app';
  if (hash === '#sim' || hash === '#/sim') return 'sim';
  if (hash === '#home' || hash === '#/') return 'home';

  if (path.endsWith('/app') || path.endsWith('/app/')) return 'app';
  if (path.endsWith('/sim') || path.endsWith('/sim/')) return 'sim';
  return 'home';
}

function syncTopNavState(activeMode) {
  modeBtns.forEach((btn) => {
    const isMatch = btn.dataset.navmode === activeMode;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-current', isMatch ? 'page' : 'false');
  });
}

function openCitationsModal() {
  if (citationsModalEl) return;
  citationsBtn?.classList.add('active');
  citationsBtn?.setAttribute('aria-expanded', 'true');

  const backdrop = document.createElement('div');
  backdrop.className = 'citations-modal-backdrop';
  backdrop.id = 'citations-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Citation and Data Sources');

  const dialog = document.createElement('div');
  dialog.className = 'citations-modal-dialog';
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);
  citationsModalEl = backdrop;

  renderCitationsModalContent(dialog, {
    onClose: () => closeCitationsModal()
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      sfx.playTap();
      closeCitationsModal();
    }
  });
}

function closeCitationsModal() {
  if (!citationsModalEl) return;
  citationsModalEl.remove();
  citationsModalEl = null;
  citationsBtn?.classList.remove('active');
  citationsBtn?.setAttribute('aria-expanded', 'false');
}

function toggleCitationsModal() {
  if (citationsModalEl) {
    closeCitationsModal();
  } else {
    openCitationsModal();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && citationsModalEl) {
    sfx.playTap();
    closeCitationsModal();
  }
});

function mountHomeChooser(container) {
  container.innerHTML = `
    <section class="home-chooser-page" aria-label="Choose SAQI 55 Experience">
      <div class="home-hero-header">
        <img src="./assets/icons/saqi-logo.png" alt="SAQI 55 · ساقي 55" class="home-hero-logo" />
        <h1 class="home-hero-title">Smart Date-Palm Watering Made Simple</h1>
        <p class="home-hero-sub">
          Daily valve minutes for salty UAE groundwater wells, powered by a 50 AED salt pen, Open-Meteo weather, and 5-language voice.
        </p>
        <div class="home-pill-row">
          <span class="ed-badge mint">50 AED Salt Pen</span>
          <span class="ed-badge">Open-Meteo ET₀</span>
          <span class="ed-badge water">0 AED Voice Guide</span>
        </div>
      </div>

      <div class="home-choice-grid">
        <div class="home-choice-card sim-card" id="card-launch-sim" role="button" tabindex="0" aria-label="Try Farm Simulation">
          <div>
            <span class="ed-badge mint">2-Level Interactive Demo</span>
            <h2 class="home-card-title">Farm Simulation</h2>
            <p class="home-card-desc">
              Compare traditional 275 L/day watering vs. SAQI 55 across 365 days of Al Dhafra well &amp; weather data.
            </p>
          </div>
          <span class="btn-primary home-card-cta">Try Simulation →</span>
        </div>

        <div class="home-choice-card app-card" id="card-launch-app" role="button" tabindex="0" aria-label="Try Farmer App">
          <div>
            <span class="ed-badge amber">Live Mobile Field Tool</span>
            <h2 class="home-card-title">Farmer App</h2>
            <p class="home-card-desc">
              Set farm GPS &amp; 10L bucket speed, scan a salt pen reading, and play spoken daily valve minutes.
            </p>
          </div>
          <span class="btn-secondary home-card-cta">Try Farmer App →</span>
        </div>
      </div>
    </section>
  `;

  const bindCard = (el, targetMode) => {
    if (!el) return;
    el.addEventListener('click', () => {
      sfx.playTap();
      navigateTo(targetMode);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sfx.playTap();
        navigateTo(targetMode);
      }
    });
  };

  bindCard(container.querySelector('#card-launch-sim'), 'sim');
  bindCard(container.querySelector('#card-launch-app'), 'app');

  return () => {};
}

function navigateTo(mode, { pushHistory = true } = {}) {
  const validModes = ['app', 'sim'];
  const targetMode = validModes.includes(mode) ? mode : 'home';

  if (pushHistory) {
    const cleanHomePath =
      window.location.protocol === 'file:'
        ? window.location.pathname
        : window.location.pathname.replace(/\/(app|sim)\/?$/i, '/') || './';
    const nextUrl = targetMode === 'home' ? cleanHomePath : `#${targetMode}`;
    try {
      window.history.pushState({ mode: targetMode }, '', nextUrl);
    } catch {
      window.location.hash = targetMode === 'home' ? '' : `#${targetMode}`;
    }
  }

  syncTopNavState(targetMode);

  if (currentMode === targetMode && unmountCurrentView) {
    return;
  }

  if (unmountCurrentView) {
    unmountCurrentView();
    unmountCurrentView = null;
  }

  currentMode = targetMode;
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (targetMode === 'app') {
    unmountCurrentView = mountFarmerApp(viewRoot);
  } else if (targetMode === 'sim') {
    unmountCurrentView = mountGameExperience(viewRoot, {
      onNavigateApp: () => navigateTo('app')
    });
  } else {
    unmountCurrentView = mountHomeChooser(viewRoot);
  }
}

brandLink?.addEventListener('click', (e) => {
  e.preventDefault();
  sfx.playTap();
  closeCitationsModal();
  navigateTo('home');
});

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.playTap();
    closeCitationsModal();
    navigateTo(btn.dataset.navmode);
  });
});

citationsBtn?.addEventListener('click', () => {
  sfx.playTap();
  toggleCitationsModal();
});

window.addEventListener('popstate', () => {
  navigateTo(resolveRouteMode(), { pushHistory: false });
});

window.addEventListener('hashchange', () => {
  navigateTo(resolveRouteMode(), { pushHistory: false });
});

navigateTo(resolveRouteMode(), { pushHistory: false });

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
