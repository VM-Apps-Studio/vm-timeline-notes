// नया formatting button जोड़ना हो तो इसी सूची में एक पंक्ति
const exec = (cmd, value) => document.execCommand(cmd, false, value);
export const at = selector => {
  const node = getSelection()?.anchorNode;
  return (node?.nodeType === 1 ? node : node?.parentElement)?.closest(selector);
};
function list(check) {
  const ul = at('ul');
  if (!ul) { exec('insertUnorderedList'); if (check) at('ul')?.classList.add('check'); }
  else if (ul.classList.contains('check') === check) exec('insertUnorderedList');
  else ul.classList.toggle('check', check);
}
// Safely wraps text selections even across nested inline tags (<b>, <i>, <u>, etc.)
function wrapSelection(createEl) {
  const sel = getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  const box = at('.rich');
  if (range.collapsed || !box) return false;

  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    if (range.intersectsNode(walker.currentNode)) textNodes.push(walker.currentNode);
  }
  if (!textNodes.length) return false;

  const { startContainer, startOffset, endContainer, endOffset } = range;
  let lastWrapped = null;
  for (const node of textNodes) {
    const start = node === startContainer ? startOffset : 0;
    const end = node === endContainer ? endOffset : node.length;
    if (end <= start) continue;

    const part = document.createRange();
    part.setStart(node, start);
    part.setEnd(node, end);
    const wrapper = createEl();
    try {
      wrapper.appendChild(part.extractContents());
      part.insertNode(wrapper);
      lastWrapped = wrapper;
    } catch {
      // Fallback if browser blocks partial split
      continue;
    }
  }
  if (lastWrapped) {
    sel.removeAllRanges();
    const after = document.createRange();
    after.selectNodeContents(lastWrapped);
    sel.addRange(after);
  }
  return Boolean(lastWrapped);
}

function highlight() {
  const mark = at('mark');
  if (mark) return mark.replaceWith(...mark.childNodes);
  wrapSelection(() => document.createElement('mark'));
}

export function applyTextColor(color) {
  const existing = at('span[data-color]');
  if (!color) {
    if (existing) existing.replaceWith(...existing.childNodes);
    return;
  }
  const isHex = /^#[0-9a-fA-F]{6}$/.test(color);
  const paint = span => {
    span.setAttribute('data-color', color);
    if (isHex) span.style.color = color;
    else span.style.removeProperty('color');
  };
  if (existing && getSelection()?.isCollapsed) {
    paint(existing);
    return;
  }
  const wrapped = wrapSelection(() => {
    const span = document.createElement('span');
    paint(span);
    return span;
  });
  if (!wrapped && existing) paint(existing);
}

export const FORMAT_ROW_1 = [
  { id: 'undoEdit', label: '↶', run: () => exec('undo'), icon: 'undo' },
  { id: 'redoEdit', label: '↷', run: () => exec('redo'), icon: 'redo' },
  { id: 'bold', label: 'B', run: () => exec('bold'), active: () => document.queryCommandState?.('bold') },
  { id: 'italic', label: 'I', run: () => exec('italic'), icon: 'italic', active: () => document.queryCommandState?.('italic') },
  { id: 'underline', label: 'U', run: () => exec('underline'), icon: 'underline', active: () => document.queryCommandState?.('underline') },
  { id: 'heading', label: 'H', run: () => exec('formatBlock', at('h3') ? 'div' : 'h3'), active: () => Boolean(at('h3')) }
];

export const FORMAT_ROW_2 = [
  { id: 'bullets', label: '•', run: () => list(false), icon: 'bullets', active: () => { const ul = at('ul'); return Boolean(ul && !ul.classList.contains('check')); } },
  { id: 'numbers', label: '1.', run: () => exec('insertOrderedList'), icon: 'numbers', active: () => Boolean(at('ol')) },
  { id: 'check', label: '☑', run: () => list(true), icon: 'check', active: () => Boolean(at('ul.check')) }
];

export const FORMATS = [...FORMAT_ROW_1, ...FORMAT_ROW_2];
