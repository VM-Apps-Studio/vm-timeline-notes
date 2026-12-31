import { el } from '../dom.js';
import { t } from '../../i18n/index.js';
import { vmButton, vmDialogFooter } from './components.js';
import { isModalOpen, closeModal } from './dialogs.js';

const getSheet = () => document.getElementById('sheet');

export const isSheetOpen = () => Boolean(getSheet()?.open);
export const shut = () => {
  const sheet = getSheet();
  if (sheet?.open) sheet.close();
};

export function closeTopModal() {
  if (isModalOpen()) { closeModal(); return true; }
  if (isSheetOpen()) { shut(); return true; }
  return false;
}

export function openSheet(title, ...nodes) {
  const sheet = getSheet();
  const header = el('header', { className: 'vm-sheet-header' },
    el('h2', { textContent: title }),
    vmButton('✕', 'shut', '', { variant: 'icon', ariaLabel: t('close') })
  );
  const body = el('div', { className: 'vm-sheet-body' }, ...nodes);
  const footer = vmDialogFooter({
    left: vmButton(t('close'), 'shut', '', { variant: 'ghost' })
  });
  sheet.replaceChildren(header, body, footer);
  if (!sheet.open) sheet.showModal();
}
