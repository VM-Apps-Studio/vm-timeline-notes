import { repository } from '../../data/repository.js';
import { makeBackup, parseBackup, merge, toText, toCsv, onThisDay } from '../../domain/backup.js';
import { headingOf, formatParts } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { el } from '../../core/dom.js';
import { t, prefs, currentLang } from '../../i18n/index.js';
import { query, isSearching } from '../search/panel.js';
import { pages, page, currentId } from '../organize/store.js';
import { openSheet, button, shut } from '../organize/sheet.js';
import { state, flush, actions } from '../timeline/controller.js';
import { showToast } from '../timeline/view.js';
import { giveFile } from './files.js';
import { hasPin, setPin, clearPin, checkPin } from './lock.js';

const alive = () => state.entries.filter(e => !e.deletedAt);
const onPage = () => alive().filter(e => e.pageId === currentId()).sort((a, b) => a.createdAt - b.createdAt);
const today = () => formatParts(Date.now()).date.split('/').reverse().join('-');

async function backup() {
  await flush();
  const settings = { lang: currentLang(), theme: prefs.get('theme', ''), order: prefs.get('order', 'new') };
  await giveFile(`vm-timeline-notes-backup-${today()}.json`, makeBackup(state.entries, pages(), settings), 'application/json');
  prefs.set('lastBackup', String(Date.now()));
  settingsSheet();
}
async function restore(file) {
  let data;
  try { data = parseBackup(await file.text()); } catch { return alert(t('badFile')); }
  if (!confirm(`${data.entries.length} ${t('entriesIn')}, ${data.pages.length} ${t('pagesIn')}. ${t('restoreAsk')}`)) return;
  await flush();
  const replace = confirm(t('replaceAsk'));
  if (replace && !confirm(t('replaceSure'))) return;
  await repository.restore(replace ? data.entries : merge(state.entries, data.entries),
    replace ? data.pages : merge(pages(), data.pages));
  if (replace) for (const key of ['lang', 'theme', 'order']) if (typeof data.settings?.[key] === 'string') prefs.set(key, data.settings[key]);
  location.reload();
}
export function settingsSheet() {
  const last = Number(prefs.get('lastBackup', '0'));
  const file = el('input', { type: 'file', id: 'restoreFile', accept: '.json,application/json' });
  file.onchange = () => file.files[0] && restore(file.files[0]).catch(() => alert(t('failed')));
  openSheet(t('settings'),
    el('p', { textContent: `${t('lastBackup')}: ${last ? formatParts(last).date : t('never')}` }),
    button(t('backup'), 'backup'), el('label', {}, t('restore'), file),
    el('div', {}, button(t('txt'), 'txt'), button(t('csv'), 'csv'), button(t('print'), 'print')),
    el('div', {}, button(t(hasPin() ? 'removePin' : 'setPin'), 'pinLock'), button(t('erase'), 'erase')),
    el('p', { textContent: t('help') }));
}
function print() {
  document.getElementById('print').textContent = toText(onPage());
  shut();
  window.print();
}
export function showOnThisDay() {
  const box = document.getElementById('onday');
  const list = prefs.get('dayOff', '') === today() ? [] : onThisDay(alive());
  box.replaceChildren(...(list.length ? [el('b', { textContent: t('onDay') }),
    ...list.slice(0, 5).map(e => button(`${formatParts(e.createdAt).date}: ${headingOf(e)}`, 'jumpTo', e.id)), button(t('close'), 'dayOff')] : []));
}
export function remind() {
  if (alive().length && Date.now() - Number(prefs.get('lastBackup', '0')) > 7 * 86400000)
    showToast(t('backupDue'), { label: t('backup'), action: 'backup' });
}
export const settingsActions = {
  settings: settingsSheet, backup, print,
  txt: () => giveFile(`vm-timeline-notes-${today()}.txt`, toText(onPage()), 'text/plain'),
  csv: () => giveFile(`vm-timeline-notes-${today()}.csv`, toCsv(isSearching()
    ? searchEntries(query.all ? alive() : onPage(), query) : onPage().map(entry => ({ entry })), id => page(id)?.name), 'text/csv'),
  async share() {
    const text = toText([state.entries.find(e => e.id === state.openId)]);
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else { await navigator.clipboard.writeText(text); showToast(t('copied')); }
  },
  async pinLock() {
    if (hasPin()) {
      const pin = prompt(t('enterPin'));
      if (pin === null) return;
      if (!await checkPin(pin)) return alert(t('wrongPin'));
      clearPin();
    } else {
      const pin = prompt(t('newPin'));
      if (pin === null) return;
      if (!/^\d{4,8}$/.test(pin) || prompt(t('again')) !== pin) return alert(t('pinRule'));
      await setPin(pin);
      alert(t('pinNote'));
    }
    settingsSheet();
  },
  async erase() {
    if (!confirm(t('eraseAsk')) || !confirm(t('replaceSure'))) return;
    await repository.restore([], []);
    try { localStorage.clear(); } catch {}
    location.reload();
  },
  async jumpTo(id) {
    const entry = state.entries.find(e => e.id === id);
    if (entry.pageId !== currentId()) await actions.openPage(entry.pageId);
    state.closed.clear();
    if (state.openId !== id) await actions.toggle(id);
  },
  dayOff() { prefs.set('dayOff', today()); showOnThisDay(); }
};
