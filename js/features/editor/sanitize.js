// सिर्फ़ अनुमत tags और safe data-color रहते हैं; बाकी का केवल text बचता है
const TAGS = {
  B: 'b', STRONG: 'b',
  I: 'i', EM: 'i',
  U: 'u',
  H3: 'h3',
  UL: 'ul', OL: 'ol', LI: 'li',
  MARK: 'mark',
  SPAN: 'span',
  BR: 'br', DIV: 'div', P: 'div'
};
const CLASSES = ['check', 'done'];
export const TEXT_COLORS = ['red', 'green', 'blue', 'amber', 'purple', 'muted'];

function copy(from, to) {
  for (const node of from.childNodes) {
    if (node.nodeType === 3) to.append(node.textContent);
    if (node.nodeType !== 1 || ['SCRIPT', 'STYLE'].includes(node.tagName)) continue;
    let tag = TAGS[node.tagName] || (node.style.fontWeight === 'bold' && 'b') || (node.style.fontStyle === 'italic' && 'i');
    if (tag === 'span') {
      const c = node.getAttribute('data-color');
      if (!c || (!TEXT_COLORS.includes(c) && !/^#[0-9a-fA-F]{6}$/.test(c))) { copy(node, to); continue; }
    }
    if (!tag) { copy(node, to); continue; }
    const clean = document.createElement(tag);
    for (const c of CLASSES) if (node.classList.contains(c)) clean.classList.add(c);
    if (tag === 'span') {
      const c = node.getAttribute('data-color');
      clean.setAttribute('data-color', c);
      if (/^#[0-9a-fA-F]{6}$/.test(c)) clean.style.color = c;
    }
    copy(node, clean);
    to.append(clean);
  }
}
function plain(node) {
  if (node.nodeType === 3) return node.textContent;
  if (node.tagName === 'BR') return '\n';
  const inner = [...node.childNodes].map(plain).join('');
  return ['DIV', 'LI', 'H3', 'UL', 'OL'].includes(node.tagName) ? `\n${inner}\n` : inner;
}
export function sanitize(html) {
  const source = new DOMParser().parseFromString(html, 'text/html').body;
  const target = document.createElement('div');
  copy(source, target);
  return { html: target.innerHTML, text: plain(target).replace(/\n{2,}/g, '\n').trim() };
}
