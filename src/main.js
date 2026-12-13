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
    <section class="home-chooser-page" aria-label="Welcome to SAQI 55">
      <div class="home-simple-card">
        <img src="./assets/icons/saqi-symbol.png" alt="SAQI 55 Emblem" class="home-hero-logo" />
        <h1 class="home-hero-title">
          SAQI 55 <span class="home-title-ar">ساقي 55</span>
        </h1>
        <p class="home-hero-sub">
          Enter the interactive 2-level UAE date-palm simulation to compare fixed 275 L/day watering against SAQI 55.
        </p>

        <button type="button" class="btn-primary home-enter-btn" id="btn-enter-sim">
          Enter Simulation →
        </button>

        <a
          class="home-github-link"
          href="https://github.com/MohmedQaid/Saqi-55"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14v3.18c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/>
          </svg>
          <span>View GitHub Repository for Details ↗</span>
        </a>
      </div>
    </section>
  `;

  container.querySelector('#btn-enter-sim')?.addEventListener('click', () => {
    sfx.playTap();
    navigateTo('sim');
  });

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
