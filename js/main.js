import { register, listen } from './core/actions.js';
import { t, toggleLang, currentLang, prefs } from './i18n/index.js';
import { setIcon } from './core/ui/icons.js';
import { actions, load, refresh, close, flush, state, remember } from './features/timeline/controller.js';
import { applyFormat, syncToolbarState } from './features/editor/editor.js';
import { bindPanel, labelPanel, closeFilters, isFiltersOpen, clearQueryText } from './features/search/panel.js';
import { jump } from './features/search/highlight.js';
import { bindScroller } from './features/organize/scroller.js';
import { settingsActions, showOnThisDay, remind } from './features/settings/settings.js';
import { showLock } from './features/settings/lock.js';
import { isNative, bindBackButton } from './core/native.js';
import { showToast } from './features/timeline/view.js';

const root = document.documentElement;
const saved = prefs.get('theme', '');
if (saved) root.dataset.theme = saved;
const savedAccent = prefs.get('accent', 'blue');
if (savedAccent) root.dataset.accent = savedAccent;

function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const bar = getComputedStyle(root).getPropertyValue('--vm-bar-bg').trim();
  if (bar) meta.content = bar;
}

export function syncSortIcon() {
  const btn = document.getElementById('sortAlphaBtn');
  if (!btn) return;
  const mode = prefs.get('order', 'new');
  setIcon(btn, mode === 'az' ? 'sortZA' : 'sortAZ', 18);
  btn.classList.toggle('is-active', mode === 'az' || mode === 'za');
}

function bindIcons() {
  setIcon(document.querySelector('[data-action="menu"]'), 'menu', 21);
  setIcon(document.getElementById('searchToggleBtn'), 'search', 18);
  setIcon(document.getElementById('searchCloseBtn'), 'close', 18);
  setIcon(document.getElementById('themeBtn'), 'theme', 18);
  setIcon(document.getElementById('filterBtn'), 'calendar', 18);
  setIcon(document.getElementById('addBtn'), 'plus', 26);
  syncSortIcon();
}

// Android WebView और मोबाइल ब्राउज़र में कीबोर्ड के ठीक ऊपर टूलबार चिपकाने के लिए visualViewport सिंक
function bindViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const sync = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    root.style.setProperty('--kb-offset', `${Math.round(kb)}px`);
  };
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
  sync();
}

function openSearch() {
  closeFilters();
  const bar = document.getElementById('topBar');
  const box = document.getElementById('searchBox');
  bar.classList.add('search-open');
  box.hidden = false;
  document.getElementById('q').focus();
}

function closeSearch() {
  const bar = document.getElementById('topBar');
  const box = document.getElementById('searchBox');
  bar.classList.remove('search-open');
  box.hidden = true;
  clearQueryText();
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (isFiltersOpen()) { closeFilters(); return; }
  if (document.getElementById('topBar')?.classList.contains('search-open')) { closeSearch(); }
});

function labels() {
  labelPanel();
  root.lang = currentLang();
  document.getElementById('langBtn').textContent = t('lang');
  document.getElementById('addBtn').setAttribute('aria-label', t('add'));
  document.getElementById('themeBtn').setAttribute('aria-label', t('theme'));
  document.getElementById('searchToggleBtn').setAttribute('aria-label', t('search'));
  document.getElementById('searchCloseBtn').setAttribute('aria-label', t('closeSearch'));
}
register({
  ...actions,
  ...settingsActions,
  format: applyFormat,
  openSearch,
  closeSearch,
  sortAlpha() {
    actions.sortAlpha();
    syncSortIcon();
  },
  // खोजते समय खुली कड़ी save होकर सिमटती है
  ...bindPanel(() => (state.openId ? close() : refresh())),
  prev: () => jump(-1),
  next: () => jump(1),
  async lang() { await flush(); toggleLang(); labels(); refresh(); },
  theme() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    prefs.set('theme', root.dataset.theme);
    syncThemeColor();
  }
});
listen(err => { if (err.name === 'AbortError') return; console.error(err); showToast(t('actionFailed')); });
addEventListener('popstate', () => { if (state.openId) close(); });
addEventListener('pagehide', () => { remember(); flush(); });
document.addEventListener('selectionchange', syncToolbarState);
bindScroller();
bindIcons();
bindViewport();
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { remember(); flush(); hiddenAt = Date.now(); }
  else if (hiddenAt && Date.now() - hiddenAt > 60000) showLock(); });

syncThemeColor();
labels();
showLock();
load().then(() => { showOnThisDay(); if (document.getElementById('toast').hidden) remind(); }).catch(err => { console.error(err); showToast(t('loadFail')); });
navigator.storage?.persist?.();
bindBackButton();
if (!isNative() && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
