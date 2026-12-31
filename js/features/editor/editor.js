import { el } from '../../core/dom.js';
import { vmButton } from '../../core/ui/components.js';
import { t } from '../../i18n/index.js';
import { FORMATS } from './formats.js';
import { sanitize } from './sanitize.js';

export function richBox(block, onChange) {
  const box = el('div', { className: 'rich', contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true',
    'aria-label': t('body'), 'data-placeholder': t('body') });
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
export function toolbar() {
  const bar = el('div', { className: 'tools' }, ...FORMATS.map(f =>
    vmButton(f.label, 'format', f.id, { variant: 'plain', ariaLabel: t(f.id) })));
  bar.onpointerdown = e => e.preventDefault(); // selection बनी रहे
  return bar;
}
export function applyFormat(id) {
  const box = document.activeElement?.closest('.rich');
  if (!box) return;
  FORMATS.find(f => f.id === id).run();
  box.oninput();
}
