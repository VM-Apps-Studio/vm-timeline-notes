import { repository } from '../../data/repository.js';
import { makeBackup, parseBackup, merge, toText, toMarkdown, toCsv, onThisDay } from '../../domain/backup.js';
import { headingOf, formatParts } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { el } from '../../core/dom.js';
import { vmButton, vmChip, vmInput, vmSectionCard, vmActionRow } from '../../core/ui/components.js';
import { vmAlert, vmConfirm, vmPrompt } from '../../core/ui/dialogs.js';
import { openSheet, shut } from '../../core/ui/sheet.js';
import { closeDrawer } from '../../core/ui/drawer.js';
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
  const replace = await vmConfirm(t('replaceAsk'), { title: t('restore'), confirmLabel: t('replace'), cancelLabel: t('merge') });
  if (replace && !await vmConfirm(t('replaceSure'), { danger: true, title: t('restore') })) return;
  await repository.restore(replace ? data.entries : merge(state.entries, data.entries),
    replace ? data.pages : merge(pages(), data.pages));
  if (replace) for (const key of ['lang', 'theme', 'order']) if (typeof data.settings?.[key] === 'string') prefs.set(key, data.settings[key]);
  location.reload();
}
export function settingsSheet() {
  closeDrawer();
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
async function exportBackupFile() {
  await flush();
  const settings = { lang: currentLang(), theme: prefs.get('theme', ''), order: prefs.get('order', 'new') };
  await giveFile(`vm-timeline-notes-backup-${today()}.json`, makeBackup(state.entries, pages(), settings), 'application/json');
  prefs.set('lastBackup', String(Date.now()));
}

async function eraseGuard({ skipPin = false } = {}) {
  // Layer 4: If PIN lock is active (and not using Lock-screen recovery), verify current PIN first
  if (!skipPin && hasPin()) {
    const pin = await vmPrompt(t('eraseNeedPin'), '', { type: 'password', inputMode: 'numeric', title: t('eraseTitle') });
    if (pin === null) return;
    if (!await checkPin(pin)) return vmAlert(t('wrongPin'));
  }

  // Layer 1: Live impact summary
  const totalPages = pages().length;
  const totalNotes = alive().length;
  const totalTrash = state.entries.filter(e => e.deletedAt).length;

  const impact = el('div', { className: 'vm-erase-impact' },
    el('strong', { textContent: t('eraseImpact') }),
    el('p', { className: 'vm-muted', textContent: `${totalPages} ${t('pagesIn')} · ${totalNotes} ${t('entriesIn')} · ${totalTrash} ${t('eraseTrashIn')}` })
  );

  // Layer 2: 1-tap pre-erase safety backup
  const backupStatus = el('p', { className: 'vm-muted vm-erase-status', role: 'status', textContent: '' });
  const backupBtn = el('button', {
    type: 'button',
    className: 'vm-btn vm-btn-secondary vm-btn-block',
    textContent: t('eraseBackupFirst')
  });
  backupBtn.onclick = async () => {
    try {
      await exportBackupFile();
      backupStatus.textContent = t('eraseBackupDone');
    } catch {
      backupStatus.textContent = t('failed');
    }
  };

  // Layer 3: Type DELETE + 3-second Hold-to-Erase gate
  const typeInput = vmInput({
    type: 'text',
    placeholder: 'DELETE',
    autocomplete: 'off',
    autocapitalize: 'characters',
    'aria-label': t('eraseTypeHint')
  });

  const holdFill = el('span', { className: 'vm-hold-fill', 'aria-hidden': 'true' });
  const holdText = el('span', { className: 'vm-hold-text', textContent: t('eraseHoldBtn') });
  const holdBtn = el('button', {
    type: 'button',
    className: 'vm-btn vm-btn-danger vm-btn-block vm-hold-btn',
    disabled: true
  }, holdFill, holdText);

  const HOLD_MS = 3000;
  let rafId = 0;
  let holdStart = 0;
  let wiped = false;

  const resetHold = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    holdStart = 0;
    holdFill.style.transform = 'scaleX(0)';
    if (!wiped) holdText.textContent = t('eraseHoldBtn');
  };

  const executeWipe = async () => {
    if (wiped) return;
    wiped = true;
    holdBtn.disabled = true;
    await repository.restore([], []);
    try { localStorage.clear(); } catch {}
    location.reload();
  };

  const tickHold = now => {
    const pct = Math.min(1, (now - holdStart) / HOLD_MS);
    holdFill.style.transform = `scaleX(${pct})`;
    if (pct >= 1) {
      executeWipe();
      return;
    }
    rafId = requestAnimationFrame(tickHold);
  };

  typeInput.oninput = () => {
    const unlocked = typeInput.value.trim().toUpperCase() === 'DELETE';
    holdBtn.disabled = !unlocked;
    if (!unlocked) resetHold();
  };

  holdBtn.addEventListener('pointerdown', e => {
    if (holdBtn.disabled || wiped) return;
    e.preventDefault();
    holdStart = performance.now();
    holdText.textContent = t('eraseHolding');
    rafId = requestAnimationFrame(tickHold);
  });
  for (const evt of ['pointerup', 'pointerleave', 'pointercancel']) {
    holdBtn.addEventListener(evt, () => { if (!wiped) resetHold(); });
  }

  openSheet(t('eraseTitle'),
    vmSectionCard(impact, backupBtn, backupStatus),
    vmSectionCard(
      el('p', { className: 'vm-erase-hint', textContent: t('eraseTypeHint') }),
      typeInput,
      el('p', { className: 'vm-muted', textContent: t('eraseHoldHint') }),
      holdBtn
    )
  );
  typeInput.focus();
}

export const settingsActions = {
  settings: settingsSheet, backup, print,
  async checkUpdate() {
    closeDrawer();
    const handled = await checkForUpdates(currentLang());
    if (!handled) showToast(t('updateNativeOnly'));
  },
  txt: () => giveFile(`vm-timeline-notes-${today()}.txt`, toText(onPage()), 'text/plain'),
  csv: () => giveFile(`vm-timeline-notes-${today()}.csv`, toCsv(isSearching()
    ? searchEntries(query.all ? alive() : onPage(), query) : onPage().map(entry => ({ entry })), id => page(id)?.name), 'text/csv'),
  share(id) {
    const target = findEntry(state.entries, id || state.openId || state.menuId);
    if (!target) return showToast(t('actionFailed'));
    const slug = (headingOf(target) || 'note').replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '-').slice(0, 32) || 'note';

    const makeOption = (title, hint, badge, onPick) => {
      const btn = el('button', { type: 'button', className: 'vm-share-opt' },
        el('span', { className: 'vm-share-badge', textContent: badge }),
        el('span', { className: 'vm-share-copy' },
          el('strong', { textContent: title }),
          el('small', { className: 'vm-muted', textContent: hint })
        )
      );
      btn.onclick = () => { shut(); onPick(); };
      return btn;
    };

    const shareMd = async () => {
      const md = toMarkdown([target]);
      await giveFile(`${slug}.md`, md, 'text/markdown');
    };

    const shareTxt = async () => {
      const text = toText([target]);
      if (isNative()) await shareText(text);
      else if (navigator.share) await navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); showToast(t('copied')); }
      else await giveFile(`${slug}.txt`, text, 'text/plain');
    };

    openSheet(t('shareTitle'),
      vmSectionCard(
        makeOption(t('shareAsMd'), t('shareAsMdHint'), 'MD', shareMd),
        makeOption(t('shareAsTxt'), t('shareAsTxtHint'), 'TXT', shareTxt)
      )
    );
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
  erase: () => eraseGuard({ skipPin: false }),
  eraseRecovery: () => eraseGuard({ skipPin: true }),
  async jumpTo(id) {
    const entry = findEntry(state.entries, id);
    if (entry.pageId !== currentId()) await actions.openPage(entry.pageId);
    state.closed.clear();
    if (state.openId !== id) await actions.toggle(id);
  },
  dayOff() { prefs.set('dayOff', today()); showOnThisDay(); }
};
