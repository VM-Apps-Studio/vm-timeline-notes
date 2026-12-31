import { el } from '../../core/dom.js';
import { vmButton } from '../../core/ui/components.js';
import { setIcon } from '../../core/ui/icons.js';
import { t } from '../../i18n/index.js';
import { FORMATS, FORMAT_ROW_1, FORMAT_ROW_2, applyTextColor } from './formats.js';
import { sanitize, TEXT_COLORS } from './sanitize.js';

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

function makeToolButton(f) {
  const btn = vmButton(f.label, 'format', f.id, { variant: 'plain', className: 'focus-tool-btn', ariaLabel: t(f.id) });
  if (f.icon) setIcon(btn, f.icon, 18);
  return btn;
}

export function toolbar({ showAddSection = true } = {}) {
  const paletteRow = el('div', { className: 'focus-color-palette', hidden: true });
  const swatches = ['', ...TEXT_COLORS].map(color => vmButton(color ? '' : 'A', '', '', {
    variant: 'plain',
    className: `tc-swatch${color ? ` tc-${color}` : ' tc-default'}`,
    ariaLabel: color || t('colorDefault'),
    onclick: () => {
      const box = document.activeElement?.closest('.rich') || document.querySelector('#focusEditor .rich');
      if (!box) return;
      applyTextColor(color);
      box.oninput();
      paletteRow.hidden = true;
      syncToolbarState();
    }
  }));
  paletteRow.append(...swatches);

  const row1Buttons = FORMAT_ROW_1.map(makeToolButton);
  const colorBtn = vmButton('', '', '', {
    variant: 'plain',
    className: 'focus-tool-btn',
    ariaLabel: t('textColor'),
    onclick: () => { paletteRow.hidden = !paletteRow.hidden; }
  });
  setIcon(colorBtn, 'palette', 18);
  row1Buttons.push(colorBtn);

  const row2Left = el('div', { className: 'focus-tool-group' }, ...FORMAT_ROW_2.map(makeToolButton));
  const row2Right = showAddSection
    ? vmButton(t('addSection'), 'section', '', { variant: 'plain', className: 'focus-tool-btn focus-tool-pill', ariaLabel: t('addSection') })
    : null;

  const bar = el('div', { className: 'focus-toolbar-wrap' },
    paletteRow,
    el('div', { className: 'focus-toolbar-2row', role: 'toolbar' },
      el('div', { className: 'focus-toolbar-row' }, ...row1Buttons),
      el('div', { className: 'focus-toolbar-row focus-toolbar-row--split' }, row2Left, row2Right)
    )
  );
  // selection और keyboard focus बनाए रखने के लिए pointerdown रोकें
  bar.onpointerdown = e => e.preventDefault();
  return bar;
}

export function syncToolbarState() {
  const host = document.getElementById('focusEditor');
  if (!host || host.hidden) return;
  for (const f of FORMATS) {
    const btn = host.querySelector(`[data-action="format"][data-id="${f.id}"]`);
    if (!btn || !f.active) continue;
    let isActive = false;
    try { isActive = Boolean(f.active()); } catch {}
    btn.classList.toggle('is-active', isActive);
  }
}

export function applyFormat(id) {
  const box = document.activeElement?.closest('.rich') || document.querySelector('#focusEditor .rich');
  if (!box) return;
  box.focus();
  FORMATS.find(f => f.id === id)?.run();
  box.oninput();
  syncToolbarState();
}
