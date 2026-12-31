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
function wrapSelection(createEl) {
  const sel = getSelection();
  const range = sel?.rangeCount && sel.getRangeAt(0);
  const box = at('.rich');
  if (!range || range.collapsed || !box) return false;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (range.intersectsNode(walker.currentNode)) nodes.push(walker.currentNode);
  const { startContainer, startOffset, endContainer, endOffset } = range;
  for (const node of nodes) {
    const part = document.createRange();
    part.setStart(node, node === startContainer ? startOffset : 0);
    part.setEnd(node, node === endContainer ? endOffset : node.length);
    if (!part.collapsed) part.surroundContents(createEl());
  }
  return true;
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
  if (existing) {
    existing.setAttribute('data-color', color);
    return;
  }
  wrapSelection(() => {
    const span = document.createElement('span');
    span.setAttribute('data-color', color);
    return span;
  });
}

export const FORMATS = [
  { id: 'undoEdit', label: '↶', run: () => exec('undo'), icon: 'undo' },
  { id: 'redoEdit', label: '↷', run: () => exec('redo'), icon: 'redo' },
  { id: 'bold', label: 'B', run: () => exec('bold'), active: () => document.queryCommandState?.('bold') },
  { id: 'italic', label: 'I', run: () => exec('italic'), icon: 'italic', active: () => document.queryCommandState?.('italic') },
  { id: 'underline', label: 'U', run: () => exec('underline'), icon: 'underline', active: () => document.queryCommandState?.('underline') },
  { id: 'heading', label: 'H', run: () => exec('formatBlock', at('h3') ? 'div' : 'h3'), active: () => Boolean(at('h3')) },
  { id: 'bullets', label: '•', run: () => list(false), icon: 'bullets', active: () => { const ul = at('ul'); return Boolean(ul && !ul.classList.contains('check')); } },
  { id: 'numbers', label: '1.', run: () => exec('insertOrderedList'), icon: 'numbers', active: () => Boolean(at('ol')) },
  { id: 'check', label: '☑', run: () => list(true), icon: 'check', active: () => Boolean(at('ul.check')) },
  { id: 'highlight', label: '🖍', run: highlight, icon: 'highlight', active: () => Boolean(at('mark')) }
];
