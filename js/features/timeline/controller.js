import { CONFIG } from '../../config.js';
import { repository } from '../../data/repository.js';
import { createEntry, createBlock, isEmpty, addEvent, pruneBlocks, headingOf, formatParts } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { isExpired, parseTags, nearest } from '../../domain/organize.js';
import { el } from '../../core/dom.js';
import { t, prefs } from '../../i18n/index.js';
import { query, isSearching } from '../search/panel.js';
import { pages, page, currentId, setCurrent, loadPages, savePage, removePage } from '../organize/store.js';
import { openSheet, shut, button } from '../organize/sheet.js';
import { render, setStatus, showToast } from './view.js';

export const state = { entries: [], openId: null, closed: new Set() };
let timer, queue = Promise.resolve();
const find = id => state.entries.find(e => e.id === id);
const alive = () => state.entries.filter(e => !e.deletedAt);
const locked = id => Boolean(page(id)?.locked);
const onPage = () => alive().filter(e => e.pageId === currentId());
const order = () => prefs.get('order', 'new');

export function refresh() {
  const searching = isSearching();
  const list = (searching && query.all ? alive() : onPage())
    .sort((a, b) => order() === 'new' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt);
  const rows = searching ? searchEntries(list, query, state.openId) : list.map(entry => ({ entry }));
  document.getElementById('pageName').textContent = page(currentId()).name + (locked(currentId()) ? ' 🔒' : '');
  document.getElementById('addBtn').hidden = locked(currentId());
  render(rows, state, onEdit, searching ? query : null);
}
export async function load() {
  await loadPages();
  state.entries = await repository.all();
  for (const old of state.entries.filter(e => isExpired(e))) await repository.remove(old.id);
  state.entries = state.entries.filter(e => !isExpired(e));
  refresh();
  scrollTo(0, Number(prefs.get(`y:${currentId()}`, '0')));
  const year = ts => formatParts(ts).date.slice(-4);
  const latest = Math.max(0, ...onPage().map(e => e.createdAt));
  if (latest && year(latest) < year(Date.now())) showToast(t('newYear'), { label: t('newPage'), action: 'newPage' });
}
export const remember = () => prefs.set(`y:${currentId()}`, String(scrollY));

// writes एक के बाद एक होती हैं
function write(job) {
  const result = queue.then(job);
  queue = result.catch(() => {});
  return result;
}
const save = entry => write(() => repository.save(entry));
export async function flush() {
  clearTimeout(timer);
  const entry = find(state.openId);
  if (!entry || isEmpty(entry)) return;
  try { await save(entry); setStatus(t('saved')); }
  catch (err) { console.error(err); setStatus(t('failed')); }
}
function onEdit(entry, change) {
  change(entry);
  entry.updatedAt = Date.now();
  addEvent(entry, 'edit');
  setStatus(t('saving'));
  clearTimeout(timer);
  timer = setTimeout(flush, CONFIG.autosaveMs);
}
async function settle() {
  const entry = find(state.openId);
  if (!entry) return;
  if (isEmpty(entry)) {
    clearTimeout(timer);
    state.entries = state.entries.filter(e => e !== entry);
    await write(() => repository.remove(entry.id));
  } else {
    if (!locked(entry.pageId)) pruneBlocks(entry);
    await flush();
  }
  state.openId = null;
}
async function expand(id) {
  state.openId = id;
  if (!history.state?.open) history.pushState({ open: true }, '');
  refresh();
  document.querySelector('.entry.open')?.scrollIntoView({ block: 'nearest' });
}
export async function close() { await settle(); refresh(); }
// खुली कड़ी पर बदलाव
async function change(patch) {
  const entry = find(state.openId);
  if (!entry || locked(entry.pageId)) return;
  Object.assign(entry, patch(entry), { updatedAt: Date.now() });
  await flush();
  refresh();
}
async function switchPage(id) {
  remember(); await settle(); setCurrent(id); shut(); refresh();
  scrollTo(0, Number(prefs.get(`y:${id}`, '0')));
}
const trash = () => openSheet(t('trash'), ...state.entries.filter(e => e.deletedAt).map(e =>
  el('p', {}, headingOf(e) || t('untitled'), button(t('undo'), 'undo', e.id), button(t('forever'), 'purge', e.id))));
function menu() {
  const date = el('input', { type: 'date', 'aria-label': t('goDate') });
  date.onchange = () => {
    const hit = date.value && nearest(onPage(), Date.parse(`${date.value}T12:00:00+05:30`));
    if (!hit) return;
    state.closed.clear(); shut(); refresh();
    document.querySelector(`[data-entry="${hit.id}"]`)?.scrollIntoView({ block: 'center' });
  };
  const current = page(currentId());
  openSheet(t('pages'),
    ...pages().map(p => {
      const list = alive().filter(e => e.pageId === p.id).map(e => e.createdAt);
      const span = list.length ? ` · ${formatParts(Math.min(...list)).date} – ${formatParts(Math.max(...list)).date}` : '';
      return button(`${p.id === current.id ? '● ' : ''}${p.name}${p.locked ? ' 🔒' : ''} (${list.length})${span}`, 'openPage', p.id);
    }),
    el('div', {}, button(t('newPage'), 'newPage'), button(t('rename'), 'rename'), button(t(current.locked ? 'unlock' : 'lock'), 'lock'),
      current.id === CONFIG.defaultPage ? '' : button(t('delPage'), 'delPage')),
    el('label', {}, t('goDate'), date),
    el('div', {}, button(t('top'), 'top'), button(t('bottom'), 'bottom'), button(t(order() === 'new' ? 'oldFirst' : 'newFirst'), 'order')),
    button(t('trash'), 'trash'), button(t('settings'), 'settings'));
}
const ask = (label, value = '') => (prompt(label, value) || '').trim();

export const actions = {
  async add() {
    if (locked(currentId())) return;
    if (isSearching()) document.getElementById('clearBtn').click();
    await settle();
    const entry = createEntry();
    entry.pageId = currentId();
    state.entries.push(entry);
    state.closed.clear();
    await expand(entry.id);
    document.querySelector('.entry.open .rich')?.focus();
  },
  async toggle(id) {
    if (state.openId === id) return history.state?.open ? history.back() : close();
    await settle();
    addEvent(find(id), 'open');
    await expand(id);
    await flush();
  },
  async section() {
    const entry = find(state.openId);
    if (entry.blocks.at(-1).text.trim()) entry.blocks.push(createBlock());
    refresh();
    [...document.querySelectorAll('.entry.open .rich')].at(-1)?.focus();
  },
  async delete(id) {
    const entry = find(id);
    if (locked(entry.pageId)) return;
    clearTimeout(timer);
    entry.deletedAt = Date.now();
    await save(entry);
    state.openId = null;
    if (history.state?.open) history.back();
    refresh();
    showToast(t('deleted'), { label: t('undo'), action: 'undo', id });
  },
  async undo(id) {
    const entry = find(id);
    if (!page(entry.pageId)) entry.pageId = currentId();
    entry.deletedAt = null;
    await save(entry);
    document.getElementById('toast').hidden = true;
    if (document.getElementById('sheet').open) trash();
    refresh();
  },
  async purge(id) {
    if (!confirm(t('confirmForever'))) return;
    await write(() => repository.remove(id));
    state.entries = state.entries.filter(e => e.id !== id);
    trash();
  },
  pin: () => change(e => ({ pinned: !e.pinned })),
  color: n => change(() => ({ color: Number(n) })),
  tags() {
    const text = prompt(t('tagsAsk'), (find(state.openId).tags || []).join(', '));
    if (text !== null) return change(() => ({ tags: parseTags(text) }));
  },
  moveMenu: () => openSheet(t('move'), ...pages().filter(p => !p.locked && p.id !== find(state.openId).pageId)
    .map(p => button(p.name, 'move', p.id))),
  async move(pageId) { await change(() => ({ pageId })); shut(); await close(); },
  month(key) { state.closed.has(key) ? state.closed.delete(key) : state.closed.add(key); return close(); },
  menu, trash, shut,
  openPage: switchPage,
  async newPage() {
    const name = ask(t('pageAsk'), formatParts(Date.now()).date.slice(-4));
    if (!name) return;
    const p = { id: crypto.randomUUID(), name, locked: false, createdAt: Date.now() };
    await savePage(p);
    await switchPage(p.id);
  },
  async rename() {
    const current = page(currentId()), name = ask(t('pageAsk'), current.name);
    if (name) { await savePage({ ...current, name }); refresh(); menu(); }
  },
  async lock() {
    await settle();
    const current = page(currentId());
    await savePage({ ...current, locked: !current.locked });
    refresh(); menu();
  },
  async delPage() {
    const id = currentId();
    if (locked(id) || !confirm(t('confirmPage'))) return;
    await settle();
    for (const e of onPage()) { e.deletedAt = Date.now(); await save(e); }
    await removePage(id);
    await switchPage(CONFIG.defaultPage);
  },
  top() { shut(); scrollTo(0, 0); },
  bottom() { shut(); scrollTo(0, document.documentElement.scrollHeight); },
  order() { prefs.set('order', order() === 'new' ? 'old' : 'new'); refresh(); menu(); }
};
