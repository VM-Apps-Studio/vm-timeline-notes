import { register, listen } from './core/actions.js';
import { t, toggleLang, currentLang, prefs } from './i18n/index.js';
import { actions, load, refresh, close, flush, state, remember } from './features/timeline/controller.js';
import { applyFormat } from './features/editor/editor.js';
import { bindPanel, labelPanel } from './features/search/panel.js';
import { jump } from './features/search/highlight.js';
import { bindScroller } from './features/organize/scroller.js';
import { settingsActions, showOnThisDay, remind } from './features/settings/settings.js';
import { showLock } from './features/settings/lock.js';
import { showToast } from './features/timeline/view.js';

const root = document.documentElement;
const saved = prefs.get('theme', '');
if (saved) root.dataset.theme = saved;

function labels() {
  labelPanel();
  root.lang = currentLang();
  document.getElementById('langBtn').textContent = t('lang');
  document.getElementById('addBtn').setAttribute('aria-label', t('add'));
  document.getElementById('themeBtn').setAttribute('aria-label', t('theme'));
}
register({
  ...actions,
  ...settingsActions,
  format: applyFormat,
  // खोजते समय खुली कड़ी save होकर सिमटती है
  ...bindPanel(() => (state.openId ? close() : refresh())),
  prev: () => jump(-1),
  next: () => jump(1),
  async lang() { await flush(); toggleLang(); labels(); refresh(); },
  theme() {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    prefs.set('theme', root.dataset.theme);
  }
});
listen(err => { console.error(err); showToast(t('failed')); });
addEventListener('popstate', () => { if (state.openId) close(); });
addEventListener('pagehide', () => { remember(); flush(); });
bindScroller();
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { remember(); flush(); hiddenAt = Date.now(); }
  else if (hiddenAt && Date.now() - hiddenAt > 60000) showLock(); });

labels();
showLock();
load().then(() => { showOnThisDay(); if (document.getElementById('toast').hidden) remind(); }).catch(err => { console.error(err); showToast(t('loadFail')); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
