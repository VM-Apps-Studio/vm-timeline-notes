// APK (Capacitor) और browser का अंतर सिर्फ़ इसी file में
import { closeTopModal } from './ui/sheet.js';
import { isDrawerOpen, closeDrawer } from './ui/drawer.js';
import { isPopoverOpen, closePopover } from './ui/popover.js';

export const isNative = () => Boolean(globalThis.Capacitor?.isNativePlatform?.());
const plugin = name => globalThis.Capacitor.Plugins[name];

async function share(options) {
  try { await plugin('Share').share(options); }
  catch (err) {
    if (/cancel/i.test(err.message)) throw new DOMException('cancelled', 'AbortError');
    throw err;
  }
}
export const shareText = text => share({ text });
export async function shareFile(name, content) {
  const { uri } = await plugin('Filesystem').writeFile({ path: name, data: content, directory: 'CACHE', encoding: 'utf8' });
  await share({ files: [uri] });
}
export async function checkForUpdates(lang = 'hi') {
  if (!isNative()) return false;
  const updater = plugin('VmUpdate');
  if (!updater?.checkForUpdates) return false;
  await updater.checkForUpdates({ lang });
  return true;
}
export function bindBackButton() {
  if (!isNative()) return;
  plugin('App').addListener('backButton', ({ canGoBack }) => {
    if (isPopoverOpen()) { closePopover(); return; }
    if (closeTopModal()) return;
    if (isDrawerOpen()) { closeDrawer(); return; }
    const selBar = document.getElementById('selectBar');
    if (selBar && !selBar.hidden) {
      document.getElementById('selectCloseBtn')?.click();
      return;
    }
    const flt = document.getElementById('filters');
    if (flt && !flt.hidden) {
      flt.hidden = true;
      const bd = document.getElementById('filterBackdrop');
      if (bd) bd.hidden = true;
      document.getElementById('filterBtn')?.setAttribute('aria-expanded', 'false');
      return;
    }
    const bar = document.getElementById('topBar');
    if (bar && bar.classList.contains('search-open')) {
      document.getElementById('searchCloseBtn')?.click();
      return;
    }
    const nb = document.getElementById('notebooksView');
    if (nb && !nb.hidden) { nb.hidden = true; document.body.classList.remove('nb-open'); return; }
    const st = document.getElementById('settingsView');
    if (st && !st.hidden) { st.hidden = true; document.body.classList.remove('st-open'); return; }
    else if (canGoBack) history.back();
    else plugin('App').exitApp();
  });
}
