import { el } from '../dom.js';

const VARIANT_CLASS = {
  primary: 'vm-btn vm-btn--primary',
  secondary: 'vm-btn vm-btn--secondary',
  ghost: 'vm-btn vm-btn--ghost',
  danger: 'vm-btn vm-btn--danger',
  dangerSolid: 'vm-btn vm-btn--danger-solid',
  icon: 'vm-btn vm-btn--icon',
  plain: ''
};

export function vmButton(label, action = '', id = '', opts = {}) {
  const { variant = 'secondary', className = '', type = 'button', ariaLabel, ariaExpanded, onclick } = opts;
  const props = { type, textContent: label };
  const cls = [VARIANT_CLASS[variant] ?? '', className].filter(Boolean).join(' ');
  if (cls) props.className = cls;
  if (action) props['data-action'] = action;
  if (id) props['data-id'] = id;
  if (ariaLabel) props['aria-label'] = ariaLabel;
  if (ariaExpanded !== undefined) props['aria-expanded'] = String(ariaExpanded);
  if (onclick) props.onclick = onclick;
  return el('button', props);
}

export function vmChip(label, action = '', id = '', opts = {}) {
  const { selected = false, utility = false, block = false, className = '', ariaLabel } = opts;
  const cls = [
    'vm-chip',
    selected ? 'vm-chip--selected' : '',
    utility ? 'vm-chip--utility' : '',
    block ? 'vm-chip--block' : '',
    className
  ].filter(Boolean).join(' ');
  const props = { type: 'button', textContent: label, className: cls };
  if (action) props['data-action'] = action;
  if (id) props['data-id'] = id;
  if (ariaLabel) props['aria-label'] = ariaLabel;
  return el('button', props);
}

export function vmInput(props = {}) {
  const cls = ['vm-input', props.className || ''].filter(Boolean).join(' ');
  return el('input', { ...props, className: cls });
}

export function vmField(label, inputEl, { hint = '' } = {}) {
  return el('label', { className: 'vm-field' },
    el('span', { textContent: label }),
    inputEl,
    hint ? el('small', { className: 'vm-muted', textContent: hint }) : null
  );
}

export const vmSectionCard = (...children) => el('section', { className: 'vm-section-card' }, ...children);
export const vmActionRow = (...children) => el('div', { className: 'vm-action-row' }, ...children);
export const vmDivider = () => el('hr', { className: 'vm-divider' });

export function vmDialogFooter({ left = null, right = null } = {}) {
  return el('footer', { className: 'vm-dialog-footer' },
    el('div', { className: 'vm-action-row' }, left),
    el('div', { className: 'vm-action-row' }, right)
  );
}
