// नया formatting button जोड़ना हो तो इसी सूची में एक पंक्ति
const exec = (cmd, value) => document.execCommand(cmd, false, value);
const at = selector => {
  const node = getSelection().anchorNode;
  return (node?.nodeType === 1 ? node : node?.parentElement)?.closest(selector);
};
function list(check) {
  const ul = at('ul');
  if (!ul) { exec('insertUnorderedList'); if (check) at('ul')?.classList.add('check'); }
  else if (ul.classList.contains('check') === check) exec('insertUnorderedList');
  else ul.classList.toggle('check', check);
}
function highlight() {
  const mark = at('mark');
  if (mark) return mark.replaceWith(...mark.childNodes);
  const range = getSelection().rangeCount && getSelection().getRangeAt(0);
  const box = at('.rich');
  if (!range || range.collapsed) return;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (range.intersectsNode(walker.currentNode)) nodes.push(walker.currentNode);
  const { startContainer, startOffset, endContainer, endOffset } = range;
  for (const node of nodes) {
    const part = document.createRange();
    part.setStart(node, node === startContainer ? startOffset : 0);
    part.setEnd(node, node === endContainer ? endOffset : node.length);
    if (!part.collapsed) part.surroundContents(document.createElement('mark'));
  }
}
export const FORMATS = [
  { id: 'bold', label: 'B', run: () => exec('bold') },
  { id: 'heading', label: 'H', run: () => exec('formatBlock', at('h3') ? 'div' : 'h3') },
  { id: 'bullets', label: '•', run: () => list(false) },
  { id: 'numbers', label: '1.', run: () => exec('insertOrderedList') },
  { id: 'check', label: '☑', run: () => list(true) },
  { id: 'highlight', label: '🖍', run: highlight }
];
