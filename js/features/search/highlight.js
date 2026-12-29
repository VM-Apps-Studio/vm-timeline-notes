// CSS Highlight API: note के text को बदले बिना रंग
let ranges = [], current = -1;

export function highlight(q) {
  ranges = []; current = -1;
  globalThis.CSS?.highlights?.clear();
  const needle = q.trim().normalize('NFC').toLocaleLowerCase();
  if (!needle) return 0;
  for (const box of document.querySelectorAll('.entry.open .rich:not(.out)')) {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let text = '';
    while (walker.nextNode()) { nodes.push([walker.currentNode, text.length]); text += walker.currentNode.data; }
    const lower = text.toLocaleLowerCase();
    const point = (pos, isEnd) => {
      const [node, start] = nodes.findLast(n => (isEnd ? n[1] < pos : n[1] <= pos));
      return [node, pos - start];
    };
    for (let i = lower.indexOf(needle); i >= 0; i = lower.indexOf(needle, i + needle.length)) {
      const range = new Range();
      range.setStart(...point(i, false));
      range.setEnd(...point(i + needle.length, true));
      ranges.push(range);
    }
  }
  if (ranges.length && globalThis.Highlight) CSS.highlights.set('found', new Highlight(...ranges));
  return ranges.length;
}
export function jump(step) {
  if (!ranges.length) return;
  current = (current + step + ranges.length) % ranges.length;
  if (globalThis.Highlight) CSS.highlights.set('now', new Highlight(ranges[current]));
  ranges[current].startContainer.parentElement.scrollIntoView({ block: 'center' });
}
