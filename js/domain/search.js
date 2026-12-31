import { CONFIG } from '../config.js';
// शुद्ध search logic: हर हिस्सा अपनी तारीख से जाँचा जाता है
const norm = s => s.normalize('NFC').toLocaleLowerCase();
export const countIn = (text, q) => q ? norm(text).split(norm(q)).length - 1 : 0;

// तारीखें 'YYYY-MM-DD' (India समय), दोनों सिरे शामिल
export function dateRange({ mode, from, to }) {
  if (!from) return [-Infinity, Infinity];
  const start = d => Date.parse(`${d}T00:00:00${CONFIG.timeZoneOffset}`);
  const end = d => start(d) + 86400000 - 1;
  if (mode === 'upto') return [-Infinity, end(from)];
  if (mode === 'day') return [start(from), end(from)];
  if (mode === 'month') {
    const [y, m] = from.split('-').map(Number);
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    return [start(`${from.slice(0, 7)}-01`), start(next) - 1];
  }
  const [a, b] = [from, to || from].sort();
  return [start(a), end(b)];
}

export function searchEntries(entries, query, keepId) {
  const q = query.q.trim();
  const [min, max] = dateRange(query);
  const inside = ts => ts >= min && ts <= max;
  const rows = entries.map(entry => {
    if (query.color && String(entry.color || 0) !== query.color) return { entry, match: false };
    const used = entry.blocks.filter(b => inside(b.createdAt));
    const titleIn = inside(entry.createdAt);
    const count = used.reduce((n, b) => n + countIn(b.text, q), titleIn ? countIn(entry.customTitle, q) : 0);
    const outIds = new Set(entry.blocks.filter(b => !inside(b.createdAt)).map(b => b.id));
    const tag = q.startsWith('#') ? norm(q.slice(1)) : null;
    const dated = titleIn || used.length > 0;
    if (tag !== null) return { entry, count: null, outIds, match: dated && (entry.tags || []).some(x => norm(x).includes(tag)) };
    return { entry, count: q ? count : null, outIds, match: q ? count > 0 : dated };
  }).filter(r => r.match || r.entry.id === keepId);
  if (q && !q.startsWith('#') && query.sort === 'count') rows.sort((a, b) => b.count - a.count || b.entry.createdAt - a.entry.createdAt);
  return rows;
}
