// backup, export और "पिछले साल आज" का शुद्ध logic
import { headingOf, formatParts } from './entry.js';
const APP = 'timeline-notes';
export const makeBackup = (entries, pages, settings) => JSON.stringify({ app: APP, version: 1, exportedAt: Date.now(), entries, pages, settings });

export function parseBackup(text) {
  const data = JSON.parse(text);
  const str = v => typeof v === 'string', num = v => Number.isFinite(v);
  const entryOk = e => e && str(e.id) && str(e.pageId) && str(e.customTitle) && num(e.createdAt) && Array.isArray(e.blocks) && e.blocks.length > 0
    && e.blocks.every(b => b && str(b.id) && str(b.text) && num(b.createdAt))
    && (e.tags === undefined || (Array.isArray(e.tags) && e.tags.every(str)))
    && (e.color === undefined || [0, 1, 2, 3].includes(e.color))
    && (e.log === undefined || (Array.isArray(e.log) && e.log.every(x => x && ['open', 'edit'].includes(x.type) && num(x.at))));
  if (data?.app !== APP || !Array.isArray(data.entries) || !Array.isArray(data.pages)
    || !data.entries.every(entryOk) || !data.pages.every(p => p && str(p.id) && str(p.name))) throw new Error('invalid backup');
  return data;
}
// merge: एक ही id हो तो ताज़ा बदलाव वाला रहता है
export function merge(current, incoming) {
  const map = new Map(current.map(x => [x.id, x]));
  for (const item of incoming) {
    const old = map.get(item.id);
    if (!old || (item.updatedAt || 0) > (old.updatedAt || 0)) map.set(item.id, item);
  }
  return [...map.values()];
}
const stamp = ts => `${formatParts(ts).date} ${formatParts(ts).time}`;
export const toText = entries => entries.map(e =>
  [headingOf(e), stamp(e.createdAt), ...e.blocks.map((b, i) => (i ? `\n[${stamp(b.createdAt)}]\n` : '') + b.text)].join('\n')).join('\n\n----------\n\n');

export function toCsv(rows, pageName) {
  // formula जैसे text को Excel में चलने से रोकना
  const cell = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = rows.map(({ entry: e, count }) => [pageName(e.pageId), stamp(e.createdAt), headingOf(e),
    e.blocks.map(b => b.text).join('\n'), (e.tags || []).join(', '), count ?? ''].map(cell).join(','));
  return '\ufeff' + ['page,created,heading,text,tags,matches', ...lines].join('\r\n');
}
export function onThisDay(entries, now = Date.now()) {
  const today = formatParts(now).date;
  return entries.filter(e => {
    const date = formatParts(e.createdAt).date;
    return !e.deletedAt && date.slice(0, 5) === today.slice(0, 5) && date.slice(6) < today.slice(6);
  });
}
