import { mountGameExperience } from './game/gameView.js';
import { mountFarmerApp } from './app/farmerAppView.js';
import { renderCitationsModalContent } from './citationsView.js';
import { sfx } from './audio/soundEffects.js';

const viewRoot = document.getElementById('app-view-root');
const brandLink = document.getElementById('brand-home-link');
const modeBtns = document.querySelectorAll('[data-navmode]');
const citationsBtn = document.getElementById('open-citations-btn');

const VIDEO_SOURCES = Object.freeze({
  en: './assets/videos/saqi55-intro-en.mp4',
  ar: './assets/videos/saqi55-intro-ar.mp4'
});

const VIDEO_LANG_KEY = 'saqi55_intro_video_lang_v1';

let unmountCurrentView = null;
let currentMode = null;
let citationsModalEl = null;
let installModalEl = null;
let deferredInstallPrompt = null;

function isStandaloneInstalled() {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    window.navigator?.standalone === true
  );
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  closeInstallGuideModal();
});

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

function closeInstallGuideModal() {
  if (!installModalEl) return;
  installModalEl.remove();
  installModalEl = null;
}

function openInstallGuideModal() {
  if (installModalEl) return;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);

  const backdrop = document.createElement('div');
  backdrop.className = 'citations-modal-backdrop';
  backdrop.id = 'install-pwa-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Install SAQI 55 App');

  backdrop.innerHTML = `
    <div class="install-modal-dialog">
      <div class="install-modal-card">
        <div class="install-modal-head">
          <div class="install-modal-brand">
            <img src="./assets/icons/saqi-symbol.png" alt="SAQI 55" class="install-modal-icon" />
            <div>
              <h2 class="install-modal-title">Install SAQI 55 App</h2>
              <p class="install-modal-sub">Works offline · 0 AED recurring cost · No App Store required</p>
            </div>
          </div>
          <button type="button" class="citations-close-btn" id="close-install-modal" aria-label="Close">✕</button>
        </div>

        <div class="install-modal-body">
          <div class="install-platform-card ${isIOS ? 'highlight' : ''}">
            <div class="install-platform-title">iPhone &amp; iPad (Safari)</div>
            <ol class="install-steps-list">
              <li>Tap the <strong>Share</strong> button <span class="install-key-badge">⎋</span> in Safari's bar.</li>
              <li>Scroll and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
            </ol>
          </div>

          <div class="install-platform-card ${!isIOS ? 'highlight' : ''}">
            <div class="install-platform-title">Android &amp; Chrome / Edge</div>
            <ol class="install-steps-list">
              <li>Tap the browser menu <span class="install-key-badge">⋮</span> at the top corner.</li>
              <li>Tap <strong>Install app</strong> (or <strong>Install and create shortcut</strong>).</li>
            </ol>
          </div>

          <div class="install-modal-note">
            Inside the app, select <strong>Just Testing</strong> to load realistic Al Dhafra sample salinity and bubbler ranges (changeable anytime in ⚙ Setup).
          </div>

          <div class="install-modal-actions">
            <button type="button" class="btn-primary install-open-web-btn" id="modal-try-web-btn">
              Try App on Web Now →
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  installModalEl = backdrop;

  backdrop.querySelector('#close-install-modal')?.addEventListener('click', () => {
    sfx.playTap();
    closeInstallGuideModal();
  });

  backdrop.querySelector('#modal-try-web-btn')?.addEventListener('click', () => {
    sfx.playTap();
    closeInstallGuideModal();
    navigateTo('app');
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      sfx.playTap();
      closeInstallGuideModal();
    }
  });
}

async function handleInstallAppClick(installBtnEl) {
  sfx.playTap();

  if (isStandaloneInstalled()) {
    navigateTo('app');
    return;
  }

  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      const promptResult = promptEvent.prompt();
      if (promptResult && typeof promptResult.catch === 'function') {
        promptResult.catch(() => {
          openInstallGuideModal();
        });
      }
      promptEvent.userChoice
        ?.then((choice) => {
          if (choice?.outcome === 'accepted' && installBtnEl) {
            installBtnEl.textContent = '✓ Installed — Open App';
          }
        })
        .catch(() => {});
      return;
    } catch {
      openInstallGuideModal();
      return;
    }
  }

  openInstallGuideModal();
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (installModalEl) {
      sfx.playTap();
      closeInstallGuideModal();
    } else if (citationsModalEl) {
      sfx.playTap();
      closeCitationsModal();
    }
  }
});

function getInitialVideoLang() {
  try {
    const saved = localStorage.getItem(VIDEO_LANG_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {}
  return 'en';
}

function saveVideoLang(lang) {
  try {
    localStorage.setItem(VIDEO_LANG_KEY, lang);
  } catch {}
}

function mountHomeChooser(container) {
  let activeVideoLang = getInitialVideoLang();
  const standalone = isStandaloneInstalled();

  container.innerHTML = `
    <section class="home-landing-page" aria-label="Welcome to SAQI 55">
      <div class="home-landing-grid">
        <div class="home-video-column">
          <div class="home-video-card">
            <div class="home-video-topbar">
              <span class="home-video-badge">1-Min Overview</span>
              <div class="home-lang-toggle" role="tablist" aria-label="Video Language">
                <button
                  type="button"
                  role="tab"
                  class="home-lang-btn ${activeVideoLang === 'en' ? 'active' : ''}"
                  aria-selected="${activeVideoLang === 'en' ? 'true' : 'false'}"
                  data-vlang="en"
                >
                  English
                </button>
                <button
                  type="button"
                  role="tab"
                  class="home-lang-btn home-lang-ar ${activeVideoLang === 'ar' ? 'active' : ''}"
                  aria-selected="${activeVideoLang === 'ar' ? 'true' : 'false'}"
                  data-vlang="ar"
                >
                  العربية
                </button>
              </div>
            </div>

            <div class="home-video-stage">
              <video
                id="home-intro-video"
                class="home-intro-video"
                src="${VIDEO_SOURCES[activeVideoLang]}"
                playsinline
                controls
                preload="metadata"
              ></video>
              <button
                type="button"
                class="home-video-play-overlay"
                id="home-video-play-overlay"
                aria-label="Play overview video"
              >
                <span class="home-play-circle" aria-hidden="true">▶</span>
                <span class="home-play-caption" id="home-play-caption">
                  ${activeVideoLang === 'ar' ? 'شغّل الفيديو التعريفي (عربي)' : 'Watch 1-Min Overview'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div class="home-actions-column">
          <div class="home-hero-card">
            <div class="home-brand-header">
              <img src="./assets/icons/saqi-symbol.png" alt="SAQI 55 Emblem" class="home-hero-logo" />
              <h1 class="home-hero-title">
                SAQI 55 <span class="home-title-ar">ساقي 55</span>
              </h1>
            </div>

            <div class="home-cta-stack">
              <button type="button" class="btn-primary home-primary-install-btn" id="btn-install-pwa">
                <span>${standalone ? 'Open Installed App' : 'Install App'}</span>
              </button>

              <button type="button" class="btn-secondary home-try-web-btn" id="btn-try-app-web">
                <span>Try on Web</span>
              </button>
            </div>

            <a
              class="home-card-github-link"
              href="https://github.com/MohmedQaid/Saqi-55"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14v3.18c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/>
              </svg>
              <span>GitHub Repository ↗</span>
            </a>
          </div>

          <button type="button" class="home-sim-outside-btn" id="btn-enter-sim">
            Try the same simulation in the video →
          </button>
        </div>
      </div>
    </section>
  `;

  const videoEl = container.querySelector('#home-intro-video');
  const overlayBtn = container.querySelector('#home-video-play-overlay');
  const playCaption = container.querySelector('#home-play-caption');
  const langBtns = container.querySelectorAll('[data-vlang]');
  const installBtn = container.querySelector('#btn-install-pwa');

  const syncOverlayVisibility = () => {
    if (!videoEl || !overlayBtn) return;
    const shouldHide = !videoEl.paused && !videoEl.ended;
    overlayBtn.classList.toggle('hidden', shouldHide);
  };

  videoEl?.addEventListener('play', syncOverlayVisibility);
  videoEl?.addEventListener('playing', syncOverlayVisibility);
  videoEl?.addEventListener('pause', () => {
    if (videoEl.currentTime === 0 || videoEl.ended) {
      overlayBtn?.classList.remove('hidden');
    }
  });
  videoEl?.addEventListener('ended', () => {
    overlayBtn?.classList.remove('hidden');
  });

  overlayBtn?.addEventListener('click', () => {
    if (!videoEl) return;
    overlayBtn.classList.add('hidden');
    const p = videoEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        overlayBtn.classList.remove('hidden');
      });
    }
  });

  langBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.dataset.vlang === 'ar' ? 'ar' : 'en';
      if (nextLang === activeVideoLang) return;
      sfx.playTap();
      const wasPlaying = videoEl && !videoEl.paused && !videoEl.ended;
      activeVideoLang = nextLang;
      saveVideoLang(nextLang);

      langBtns.forEach((b) => {
        const active = b.dataset.vlang === nextLang;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      if (playCaption) {
        playCaption.textContent =
          nextLang === 'ar' ? 'شغّل الفيديو التعريفي (عربي)' : 'Watch 1-Min Overview';
      }

      if (videoEl) {
        videoEl.pause();
        videoEl.src = VIDEO_SOURCES[nextLang];
        videoEl.load();
        if (wasPlaying) {
          overlayBtn?.classList.add('hidden');
          videoEl.play().catch(() => {
            overlayBtn?.classList.remove('hidden');
          });
        } else {
          overlayBtn?.classList.remove('hidden');
        }
      }
    });
  });

  container.querySelector('#btn-enter-sim')?.addEventListener('click', () => {
    sfx.playTap();
    videoEl?.pause();
    navigateTo('sim');
  });

  installBtn?.addEventListener('click', () => {
    handleInstallAppClick(installBtn);
  });

  container.querySelector('#btn-try-app-web')?.addEventListener('click', () => {
    sfx.playTap();
    videoEl?.pause();
    navigateTo('app');
  });

  return () => {
    if (videoEl) {
      try {
        videoEl.pause();
      } catch {}
    }
  };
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
  closeInstallGuideModal();
  navigateTo('home');
});

modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.playTap();
    closeCitationsModal();
    closeInstallGuideModal();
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
