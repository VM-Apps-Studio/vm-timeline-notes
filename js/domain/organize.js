import { CONFIG } from '../config.js';
export const isExpired = (e, now = Date.now()) => Boolean(e.deletedAt) && now - e.deletedAt > CONFIG.trashDays * 86400000;
export const parseTags = text => [...new Set(text.split(/[,#]/).map(s => s.trim()).filter(Boolean))];
export const nearest = (entries, ts) =>
  [...entries].sort((a, b) => Math.abs(a.createdAt - ts) - Math.abs(b.createdAt - ts))[0];
