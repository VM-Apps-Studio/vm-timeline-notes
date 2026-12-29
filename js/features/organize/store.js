// पन्नों की जानकारी; 'main' पन्ना हमेशा रहता है
import { CONFIG } from '../../config.js';
import { repository } from '../../data/repository.js';
import { prefs, t } from '../../i18n/index.js';

let saved = [];
export const pages = () => saved.some(p => p.id === CONFIG.defaultPage) ? saved
  : [{ id: CONFIG.defaultPage, name: t('mainPage'), locked: false, createdAt: 0 }, ...saved];
export const page = id => pages().find(p => p.id === id);
export const currentId = () => page(prefs.get('page', ''))?.id || CONFIG.defaultPage;
export const setCurrent = id => prefs.set('page', id);
export async function loadPages() { saved = (await repository.all(CONFIG.pageStore)).sort((a, b) => a.createdAt - b.createdAt); }
export async function savePage(p) { await repository.save(p, CONFIG.pageStore); await loadPages(); }
export async function removePage(id) { await repository.remove(id, CONFIG.pageStore); await loadPages(); }
