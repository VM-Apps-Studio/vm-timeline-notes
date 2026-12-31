import { formatParts } from '../../domain/entry.js';

export const aliveEntries = entries => entries.filter(e => !e.deletedAt);
export const findEntry = (entries, id) => entries.find(e => e.id === id);
export const pageEntries = (entries, pageId, { sortAsc = false } = {}) => {
  const list = aliveEntries(entries).filter(e => e.pageId === pageId);
  return sortAsc ? list.sort((a, b) => a.createdAt - b.createdAt) : list;
};
export const yearOf = ts => formatParts(ts).date.slice(-4);
export const todayIso = () => formatParts(Date.now()).date.split('/').reverse().join('-');
