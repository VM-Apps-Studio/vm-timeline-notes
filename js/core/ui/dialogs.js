import { el } from '../dom.js';
import { t } from '../../i18n/index.js';
import { vmButton, vmInput, vmDialogFooter } from './components.js';

function getModal() {
  let modal = document.getElementById('vmModal');
  if (!modal) {
    modal = el('dialog', { id: 'vmModal', className: 'vm-dialog' });
    document.body.append(modal);
  }
  return modal;
}

export function isModalOpen() {
  return Boolean(document.getElementById('vmModal')?.open);
}

export function closeModal() {
  const modal = document.getElementById('vmModal');
  if (modal?.open) modal.close();
}

function showModal({ title = '', body, left = null, right = null, initialFocus = null, onCancel }) {
  const modal = getModal();
  return new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      modal.oncancel = null;
      if (modal.open) modal.close();
      resolve(value);
    };
    const header = el('header', { className: 'vm-sheet-header' },
      el('h2', { textContent: title || 'VM Timeline Notes' }),
      vmButton('✕', '', '', { variant: 'icon', ariaLabel: t('close'), onclick: () => finish(onCancel) })
    );
    const content = el('div', { className: 'vm-sheet-body' }, ...(Array.isArray(body) ? body : [body]));
    const footer = vmDialogFooter({
      left: typeof left === 'function' ? left(finish) : left,
      right: typeof right === 'function' ? right(finish) : right
    });
    modal.replaceChildren(header, content, footer);
    modal.oncancel = e => { e.preventDefault(); finish(onCancel); };
    if (!modal.open) modal.showModal();
    if (initialFocus) setTimeout(() => initialFocus.focus(), 0);
  });
}

export function vmAlert(message, { title = 'VM Timeline Notes', okLabel } = {}) {
  return showModal({
    title,
    body: el('p', { className: 'vm-dialog-message', textContent: message }),
    right: finish => vmButton(okLabel || t('close'), '', '', { variant: 'primary', onclick: () => finish(undefined) }),
    onCancel: undefined
  });
}

export function vmConfirm(message, { title = 'VM Timeline Notes', confirmLabel = 'OK', cancelLabel, danger = false } = {}) {
  return showModal({
    title,
    body: el('p', { className: 'vm-dialog-message', textContent: message }),
    left: finish => vmButton(cancelLabel || t('close'), '', '', { variant: 'ghost', onclick: () => finish(false) }),
    right: finish => vmButton(confirmLabel, '', '', {
      variant: danger ? 'dangerSolid' : 'primary',
      onclick: () => finish(true)
    }),
    onCancel: false
  });
}

export function vmPrompt(message, defaultValue = '', { title = 'VM Timeline Notes', type = 'text', inputMode, placeholder = '', confirmLabel = 'OK', cancelLabel } = {}) {
  const inputProps = { type, value: defaultValue, placeholder, 'aria-label': message };
  if (inputMode) inputProps.inputMode = inputMode;
  const input = vmInput(inputProps);
  return showModal({
    title,
    body: [
      el('p', { className: 'vm-dialog-message', textContent: message }),
      input
    ],
    left: finish => vmButton(cancelLabel || t('close'), '', '', { variant: 'ghost', onclick: () => finish(null) }),
    right: finish => {
      input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); finish(input.value); } };
      return vmButton(confirmLabel, '', '', { variant: 'primary', onclick: () => finish(input.value) });
    },
    initialFocus: input,
    onCancel: null
  });
}
