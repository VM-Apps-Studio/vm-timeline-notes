import { el } from '../../core/dom.js';
import { vmButton } from '../../core/ui/components.js';
import { setIcon } from '../../core/ui/icons.js';
import { t } from '../../i18n/index.js';
import { FORMATS } from './formats.js';
import { sanitize } from './sanitize.js';

const ICON_MAP = {
  bullets: 'bullets',
  numbers: 'numbers',
  check: 'check',
  highlight: 'highlight'
};

export function richBox(block, onChange) {
  const box = el('div', {
    className: 'rich',
    contentEditable: 'true',
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': t('body'),
    'data-placeholder': t('body')
  });
  if (block?.html !== undefined) box.innerHTML = sanitize(block.html).html;
  else box.innerText = block?.text || ''; // चरण 1 का सादा text
  box.oninput = () => {
    box.querySelectorAll('li.done').forEach(li => { if (!li.textContent) li.classList.remove('done'); });
    onChange(sanitize(box.innerHTML));
  };
  box.onpaste = e => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  };
  box.onclick = e => {
    const li = e.target.closest('ul.check > li');
    if (li && e.clientX < li.getBoundingClientRect().left + 6) { li.classList.toggle('done'); box.oninput(); }
  };
  return box;
}

export function toolbar({ showAddSection = true } = {}) {
  const buttons = FORMATS.map(f => {
    const btn = vmButton(f.label, 'format', f.id, { variant: 'plain', className: 'focus-tool-btn', ariaLabel: t(f.id) });
    if (ICON_MAP[f.id]) setIcon(btn, ICON_MAP[f.id], 18);
    return btn;
  });
  if (showAddSection) {
    const addBtn = vmButton(t('addSection'), 'section', '', { variant: 'plain', className: 'focus-tool-btn focus-tool-pill', ariaLabel: t('addSection') });
    buttons.push(el('span', { className: 'focus-tool-sep', 'aria-hidden': 'true' }), addBtn);
  }
  const bar = el('div', { className: 'focus-toolbar', role: 'toolbar' },
    el('div', { className: 'focus-toolbar-scroll' }, ...buttons)
  );
  // selection और keyboard focus बनाए रखने के लिए pointerdown रोकें
  bar.onpointerdown = e => e.preventDefault();
  return bar;
}

export function applyFormat(id) {
  const box = document.activeElement?.closest('.rich') || document.querySelector('#focusEditor .rich');
  if (!box) return;
  box.focus();
  FORMATS.find(f => f.id === id)?.run();
  box.oninput();
}
