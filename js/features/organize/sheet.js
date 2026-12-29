import { el } from '../../core/dom.js';
import { t } from '../../i18n/index.js';
export const button = (label, action, id = '') => el('button', { type: 'button', textContent: label, 'data-action': action, 'data-id': id });
export function openSheet(title, ...nodes) {
  const sheet = document.getElementById('sheet');
  sheet.replaceChildren(el('h2', { textContent: title }), ...nodes, button(t('close'), 'shut'));
  if (!sheet.open) sheet.showModal();
}
export const shut = () => document.getElementById('sheet').close();
