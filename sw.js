// पहले network, न मिले तो cache: नया push तुरंत दिखे और offline भी चले
const CACHE = 'vmtn-v14';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/tokens.css', 'css/app.css', 'js/main.js', 'js/config.js',
  'js/core/actions.js', 'js/core/dom.js', 'js/core/native.js',
  'js/core/ui/components.js', 'js/core/ui/dialogs.js', 'js/core/ui/sheet.js', 'js/core/ui/selectors.js', 'js/core/ui/icons.js', 'js/core/ui/drawer.js', 'js/core/ui/popover.js', 'js/core/ui/colorPicker.js',
  'js/data/repository.js', 'js/domain/entry.js', 'js/i18n/index.js',
  'js/features/timeline/controller.js', 'js/features/timeline/view.js',
  'js/features/editor/editor.js', 'js/features/editor/formats.js', 'js/features/editor/sanitize.js',
  'js/domain/search.js', 'js/features/search/panel.js', 'js/features/search/highlight.js',
  'js/domain/organize.js', 'js/features/organize/store.js', 'js/features/organize/sheet.js', 'js/features/organize/scroller.js',
  'js/domain/backup.js', 'js/features/settings/settings.js', 'js/features/settings/files.js', 'js/features/settings/lock.js',
  'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('vmtn-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
