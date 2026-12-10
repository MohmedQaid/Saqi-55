/**
 * SAQI 55 (ساقي 55) — Clean Web Router
 *   /sim (and /) -> 2-Level UAE Date Farm Game & Final Key-Numbers Reveal
 *   /app         -> Real-World Farmer Mobile PWA
 */

import { mountGameExperience } from './game/gameView.js';
import { mountFarmerApp } from './app/farmerAppView.js';
import { sfx } from './audio/soundEffects.js';

const viewRoot = document.getElementById('app-view-root');
const brandLink = document.getElementById('brand-home-link');
const sfxBtn = document.getElementById('sfx-mute-btn');

let unmountCurrentView = null;
let currentMode = null;

function resolveRouteMode() {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.startsWith('/app') || hash.startsWith('#/app')) {
    return 'app';
  }
  return 'sim';
}

function navigateTo(mode, { pushHistory = true } = {}) {
  const targetMode = mode === 'app' ? 'app' : 'sim';
  const targetPath = targetMode === 'app' ? '/app' : '/sim';

  if (pushHistory && window.location.pathname !== targetPath) {
    try {
      window.history.pushState({ mode: targetMode }, '', targetPath);
    } catch {
      window.location.hash = `#/${targetMode}`;
    }
  }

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
  } else {
    unmountCurrentView = mountGameExperience(viewRoot, {
      onNavigateApp: () => navigateTo('app')
    });
  }
}

function syncMuteButtonLabel() {
  if (!sfxBtn) return;
  const muted = sfx.isMuted();
  const iconEl = document.getElementById('sfx-icon');
  const textEl = document.getElementById('sfx-text');
  if (iconEl && textEl) {
    iconEl.textContent = muted ? '🔇' : '🔊';
    textEl.textContent = muted ? 'Muted' : 'Sound';
  }
  sfxBtn.setAttribute('aria-pressed', String(!muted));
}

brandLink?.addEventListener('click', (e) => {
  e.preventDefault();
  sfx.playTap();
  navigateTo(currentMode || resolveRouteMode());
});

sfxBtn?.addEventListener('click', () => {
  const nowMuted = sfx.toggleMuted();
  if (!nowMuted) sfx.playTap();
  syncMuteButtonLabel();
});

window.addEventListener('popstate', () => {
  navigateTo(resolveRouteMode(), { pushHistory: false });
});

window.addEventListener('hashchange', () => {
  navigateTo(resolveRouteMode(), { pushHistory: false });
});

syncMuteButtonLabel();
navigateTo(resolveRouteMode(), { pushHistory: false });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
