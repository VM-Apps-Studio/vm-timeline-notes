// शुद्ध logic: कोई DOM या database नहीं
import { CONFIG } from '../config.js';
const uid = () => globalThis.crypto.randomUUID();

export const createBlock = (now = Date.now()) => ({ id: uid(), text: '', html: '', createdAt: now, updatedAt: now });

export function createEntry(now = Date.now()) {
  return { id: uid(), pageId: CONFIG.defaultPage, customTitle: '',
    blocks: [createBlock(now)], log: [],
    createdAt: now, updatedAt: now, deletedAt: null };
}
export function headingOf(entry) {
  if (entry.customTitle.trim()) return entry.customTitle.trim();
  const line = entry.blocks.map(b => b.text).join('\n').split('\n').find(l => l.trim()) || '';
  const words = line.trim().split(/\s+/).slice(0, CONFIG.titleWords).join(' ');
  return Array.from(words).slice(0, CONFIG.titleChars).join('');
}
export const isEmpty = e => !e.customTitle.trim() && e.blocks.every(b => !b.text.trim());
function activeLocale() {
  try {
    const lang = globalThis.localStorage?.getItem('lang');
    if (lang === 'en') return CONFIG.locales?.en || 'en-IN';
    if (lang === 'hi') return CONFIG.locales?.hi || CONFIG.locale;
  } catch {}
  return CONFIG.locale;
}
export function formatParts(ts) {
  const d = new Date(ts), tz = { timeZone: CONFIG.timeZone };
  return {
    date: d.toLocaleDateString('en-GB', tz),
    time: d.toLocaleTimeString('en-US', { ...tz, hour: 'numeric', minute: '2-digit' }),
    month: d.toLocaleDateString(activeLocale(), { ...tz, month: 'long', year: 'numeric' })
  };
}

export const sameDay = (a, b) => formatParts(a).date === formatParts(b).date;

// 5 मिनट के भीतर वही घटना दोबारा नई पंक्ति नहीं बनती; पिछली 5 रहती हैं
export function addEvent(entry, type, now = Date.now()) {
  const log = entry.log || [];
  const last = log.findLast(e => e.type === type);
  const rest = last && now - last.at < CONFIG.logMergeMs ? log.filter(e => e !== last) : log;
  entry.log = [...rest, { type, at: now }].slice(-CONFIG.logSize);
}
export function pruneBlocks(entry) {
  const kept = entry.blocks.filter(b => b.text.trim());
  entry.blocks = kept.length ? kept : entry.blocks.slice(0, 1);
}

export function countWords(entry) {
  let total = 0;
  for (const b of entry?.blocks || []) {
    const txt = (b?.text || '').trim();
    if (!txt) continue;
    total += txt.split(/\s+/).length;
  }
  return total;
}
export function sectionCount(entry) {
  let n = 0;
  for (const b of entry?.blocks || []) {
    if ((b?.text || '').trim()) n++;
  }
  return n;
}
export function formatStats(entry) {
  const words = typeof entry?.wordCount === 'number' ? entry.wordCount : countWords(entry);
  if (!words) return '';
  const sections = sectionCount(entry);
  return sections > 1 ? `${words}w · §${sections}` : `${words}w`;
}
