import { repository } from '../../data/repository.js';
import { makeBackup, parseBackup, merge, toText, toCsv, onThisDay } from '../../domain/backup.js';
import { headingOf, formatParts } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { el } from '../../core/dom.js';
import { vmButton, vmChip, vmInput, vmSectionCard, vmActionRow } from '../../core/ui/components.js';
import { vmAlert, vmConfirm, vmPrompt } from '../../core/ui/dialogs.js';
import { openSheet, shut } from '../../core/ui/sheet.js';
import { aliveEntries, pageEntries, findEntry, todayIso } from '../../core/ui/selectors.js';
import { t, prefs, currentLang } from '../../i18n/index.js';
import { query, isSearching } from '../search/panel.js';
import { pages, page, currentId } from '../organize/store.js';
import { state, flush, actions } from '../timeline/controller.js';
import { showToast } from '../timeline/view.js';
import { isNative, shareText, checkForUpdates } from '../../core/native.js';
import { giveFile } from './files.js';
import { hasPin, setPin, clearPin, checkPin } from './lock.js';

const alive = () => aliveEntries(state.entries);
const onPage = () => pageEntries(state.entries, currentId(), { sortAsc: true });
const today = todayIso;

async function backup() {
  await flush();
  const settings = { lang: currentLang(), theme: prefs.get('theme', ''), order: prefs.get('order', 'new') };
  await giveFile(`vm-timeline-notes-backup-${today()}.json`, makeBackup(state.entries, pages(), settings), 'application/json');
  prefs.set('lastBackup', String(Date.now()));
  settingsSheet();
}
async function restore(file) {
  let data;
  try { data = parseBackup(await file.text()); } catch { return vmAlert(t('badFile')); }
  if (!await vmConfirm(`${data.entries.length} ${t('entriesIn')}, ${data.pages.length} ${t('pagesIn')}. ${t('restoreAsk')}`, { title: t('restore') })) return;
  await flush();
  const replace = await vmConfirm(t('replaceAsk'), { title: t('restore'), confirmLabel: 'Replace', cancelLabel: 'Merge' });
  if (replace && !await vmConfirm(t('replaceSure'), { danger: true, title: t('restore') })) return;
  await repository.restore(replace ? data.entries : merge(state.entries, data.entries),
    replace ? data.pages : merge(pages(), data.pages));
  if (replace) for (const key of ['lang', 'theme', 'order']) if (typeof data.settings?.[key] === 'string') prefs.set(key, data.settings[key]);
  location.reload();
}
export function settingsSheet() {
  const last = Number(prefs.get('lastBackup', '0'));
  const file = vmInput({ type: 'file', id: 'restoreFile', accept: '.json,application/json' });
  file.onchange = () => file.files[0] && restore(file.files[0]).catch(() => vmAlert(t('failed')));
  openSheet(t('settings'),
    vmSectionCard(
      el('p', { className: 'vm-muted', textContent: `${t('lastBackup')}: ${last ? formatParts(last).date : t('never')}` }),
      vmActionRow(vmButton(t('backup'), 'backup', '', { variant: 'primary' })),
      el('label', { className: 'vm-file-label' }, el('span', { textContent: t('restore') }), file)
    ),
    vmSectionCard(
      vmActionRow(
        vmChip(t('txt'), 'txt', '', { utility: true }),
        vmChip(t('csv'), 'csv', '', { utility: true }),
        isNative() ? null : vmChip(t('print'), 'print', '', { utility: true })
      )
    ),
    vmSectionCard(
      vmActionRow(
        vmButton(t(hasPin() ? 'removePin' : 'setPin'), 'pinLock', '', { variant: 'secondary' }),
        vmButton(t('checkUpdate'), 'checkUpdate', '', { variant: 'secondary' }),
        vmButton(t('erase'), 'erase', '', { variant: 'danger' })
      )
    ),
    el('p', { className: 'vm-muted', textContent: t('help') })
  );
}
function print() {
  document.getElementById('print').textContent = toText(onPage());
  shut();
  window.print();
}
export function showOnThisDay() {
  const box = document.getElementById('onday');
  const list = prefs.get('dayOff', '') === today() ? [] : onThisDay(alive());
  box.replaceChildren(...(list.length ? [
    el('b', { textContent: t('onDay') }),
    ...list.slice(0, 5).map(e => vmChip(`${formatParts(e.createdAt).date}: ${headingOf(e)}`, 'jumpTo', e.id, { block: true })),
    vmButton(t('close'), 'dayOff', '', { variant: 'ghost' })
  ] : []));
}
export function remind() {
  if (alive().length && Date.now() - Number(prefs.get('lastBackup', '0')) > 7 * 86400000)
    showToast(t('backupDue'), { label: t('backup'), action: 'backup' });
}
export const settingsActions = {
  settings: settingsSheet, backup, print,
  async checkUpdate() {
    const handled = await checkForUpdates(currentLang());
    if (!handled) showToast(t('updateNativeOnly'));
  },
  txt: () => giveFile(`vm-timeline-notes-${today()}.txt`, toText(onPage()), 'text/plain'),
  csv: () => giveFile(`vm-timeline-notes-${today()}.csv`, toCsv(isSearching()
    ? searchEntries(query.all ? alive() : onPage(), query) : onPage().map(entry => ({ entry })), id => page(id)?.name), 'text/csv'),
  async share() {
    const text = toText([findEntry(state.entries, state.openId)]);
    if (isNative()) await shareText(text);
    else if (navigator.share) await navigator.share({ text }).catch(() => {});
    else { await navigator.clipboard.writeText(text); showToast(t('copied')); }
  },
  async pinLock() {
    if (hasPin()) {
      const pin = await vmPrompt(t('enterPin'), '', { type: 'password', inputMode: 'numeric', title: t('removePin') });
      if (pin === null) return;
      if (!await checkPin(pin)) return vmAlert(t('wrongPin'));
      clearPin();
    } else {
      const pin = await vmPrompt(t('newPin'), '', { type: 'password', inputMode: 'numeric', title: t('setPin') });
      if (pin === null) return;
      if (!/^\d{4,8}$/.test(pin)) return vmAlert(t('pinRule'));
      const confirmPin = await vmPrompt(t('again'), '', { type: 'password', inputMode: 'numeric', title: t('setPin') });
      if (confirmPin !== pin) return vmAlert(t('pinRule'));
      await setPin(pin);
      await vmAlert(t('pinNote'));
    }
    settingsSheet();
  },
  async erase() {
    if (!await vmConfirm(t('eraseAsk'), { danger: true, confirmLabel: t('erase') })) return;
    if (!await vmConfirm(t('replaceSure'), { danger: true, confirmLabel: t('erase') })) return;
    await repository.restore([], []);
    try { localStorage.clear(); } catch {}
    location.reload();
  },
  async jumpTo(id) {
    const entry = findEntry(state.entries, id);
    if (entry.pageId !== currentId()) await actions.openPage(entry.pageId);
    state.closed.clear();
    if (state.openId !== id) await actions.toggle(id);
  },
  dayOff() { prefs.set('dayOff', today()); showOnThisDay(); }
};
