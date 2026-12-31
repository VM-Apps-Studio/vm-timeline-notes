import { CONFIG } from '../../config.js';
import { repository } from '../../data/repository.js';
import { createEntry, createBlock, isEmpty, addEvent, pruneBlocks, headingOf, formatParts } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { isExpired, parseTags, nearest } from '../../domain/organize.js';
import { el } from '../../core/dom.js';
import { vmButton, vmChip, vmInput, vmField, vmSectionCard, vmActionRow } from '../../core/ui/components.js';
import { vmConfirm, vmPrompt } from '../../core/ui/dialogs.js';
import { openSheet, shut, isSheetOpen } from '../../core/ui/sheet.js';
import { aliveEntries, pageEntries, findEntry, yearOf } from '../../core/ui/selectors.js';
import { t, prefs } from '../../i18n/index.js';
import { query, isSearching } from '../search/panel.js';
import { pages, page, currentId, setCurrent, loadPages, savePage, removePage } from '../organize/store.js';
import { render, setStatus, showToast, stampText } from './view.js';

export const state = { entries: [], openId: null, menuId: null, closed: new Set() };
let timer, queue = Promise.resolve();
const find = id => findEntry(state.entries, id);
const targetId = id => id || state.menuId || state.openId;
const alive = () => aliveEntries(state.entries);
const locked = id => Boolean(page(id)?.locked);
const onPage = () => pageEntries(state.entries, currentId());
const order = () => prefs.get('order', 'new');

function sortList(list) {
  const mode = order();
  if (mode === 'az') return list.sort((a, b) => (headingOf(a) || '').localeCompare(headingOf(b) || ''));
  if (mode === 'za') return list.sort((a, b) => (headingOf(b) || '').localeCompare(headingOf(a) || ''));
  if (mode === 'old') return list.sort((a, b) => a.createdAt - b.createdAt);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export function refresh() {
  const searching = isSearching();
  const list = sortList(searching && query.all ? alive() : onPage());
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
  const latest = Math.max(0, ...onPage().map(e => e.createdAt));
  if (latest && yearOf(latest) < yearOf(Date.now())) showToast(t('newYear'), { label: t('newPage'), action: 'newPage' });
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
  remember();
  state.openId = id;
  if (!history.state?.open) history.pushState({ open: true }, '');
  refresh();
  const focusBody = document.querySelector('#focusEditor .focus-body');
  if (focusBody) focusBody.scrollTop = 0;
}
export async function close() {
  const y = Number(prefs.get(`y:${currentId()}`, '0'));
  await settle();
  refresh();
  scrollTo(0, y);
}
// किसी भी चुनी कड़ी (खुली या कार्ड से) पर बदलाव
async function changeById(id, patch) {
  const entry = find(targetId(id));
  if (!entry || locked(entry.pageId)) return;
  Object.assign(entry, patch(entry), { updatedAt: Date.now() });
  await write(() => repository.save(entry));
  refresh();
}
async function switchPage(id) {
  remember(); await settle(); setCurrent(id); shut(); refresh();
  scrollTo(0, Number(prefs.get(`y:${id}`, '0')));
}
const trash = () => {
  const items = state.entries.filter(e => e.deletedAt).map(e =>
    vmSectionCard(
      el('p', { className: 'vm-trash-row', textContent: headingOf(e) || t('untitled') }),
      vmActionRow(
        vmButton(t('undo'), 'undo', e.id, { variant: 'secondary' }),
        vmButton(t('forever'), 'purge', e.id, { variant: 'danger' })
      )
    )
  );
  openSheet(t('trash'), ...(items.length ? items : [el('p', { className: 'vm-muted', textContent: t('empty') })]));
};
function noteMenu(id) {
  const eid = targetId(id);
  const entry = find(eid);
  if (!entry) return;
  state.menuId = eid;
  const readOnly = locked(entry.pageId);
  const logRows = [...(entry.log || [])].reverse().map(e => el('li', { textContent: `${t(e.type)}: ${stampText(e.at)}` }));

  const picker = el('input', {
    type: 'color',
    className: 'custom-color-picker',
    value: entry.customColor || '#4D9EFF',
    'aria-label': t('color')
  });
  picker.onchange = async () => {
    await changeById(eid, () => ({ color: 0, customColor: picker.value }));
    if (isSheetOpen()) noteMenu(eid);
  };

  openSheet(headingOf(entry) || t('more'),
    readOnly ? null : vmSectionCard(
      el('p', { className: 'vm-muted', textContent: t('color') }),
      vmActionRow(
        ...[0, 1, 2, 3, 4, 5].map(n => vmButton('', 'color', String(n), {
          variant: 'plain',
          className: `dot c${n}${!entry.customColor && (entry.color || 0) === n ? ' dot-active' : ''}`,
          ariaLabel: `${t('color')} ${n}`
        })),
        picker
      )
    ),
    vmSectionCard(
      vmActionRow(
        readOnly ? null : vmChip(t(entry.pinned ? 'unpin' : 'pin'), 'pin', entry.id, { selected: Boolean(entry.pinned) }),
        readOnly ? null : vmChip(t('tags'), 'tags', entry.id, { utility: true }),
        readOnly ? null : vmChip(t('move'), 'moveMenu', entry.id, { utility: true }),
        vmChip(t('share'), 'share', entry.id, { utility: true })
      )
    ),
    vmSectionCard(
      el('details', { className: 'log' },
        el('summary', { textContent: t('log') }),
        el('ul', {}, ...logRows, el('li', { textContent: `${t('created')}: ${stampText(entry.createdAt)}` }))
      )
    ),
    readOnly ? null : vmSectionCard(
      vmActionRow(
        vmButton(t('del'), 'delete', entry.id, { variant: 'danger' })
      )
    )
  );
}
function menu() {
  const date = vmInput({ type: 'date', 'aria-label': t('goDate') });
  date.onchange = () => {
    const hit = date.value && nearest(onPage(), Date.parse(`${date.value}T12:00:00+05:30`));
    if (!hit) return;
    state.closed.clear(); shut(); refresh();
    document.querySelector(`[data-entry="${hit.id}"]`)?.scrollIntoView({ block: 'center' });
  };
  const current = page(currentId());
  const pageButtons = pages().map(p => {
    const list = alive().filter(e => e.pageId === p.id).map(e => e.createdAt);
    const span = list.length ? ` · ${formatParts(Math.min(...list)).date} – ${formatParts(Math.max(...list)).date}` : '';
    return vmChip(`${p.name}${p.locked ? ' 🔒' : ''} (${list.length})${span}`, 'openPage', p.id, {
      selected: p.id === current.id,
      block: true
    });
  });
  openSheet(t('pages'),
    vmSectionCard(...pageButtons),
    vmSectionCard(
      vmActionRow(
        vmButton(t('newPage'), 'newPage', '', { variant: 'primary' }),
        vmButton(t('rename'), 'rename', '', { variant: 'secondary' }),
        vmButton(t(current.locked ? 'unlock' : 'lock'), 'lock', '', { variant: 'secondary' }),
        current.id === CONFIG.defaultPage ? null : vmButton(t('delPage'), 'delPage', '', { variant: 'danger' })
      )
    ),
    vmSectionCard(vmField(t('goDate'), date)),
    vmSectionCard(
      vmActionRow(
        vmChip(t('top'), 'top', '', { utility: true }),
        vmChip(t('bottom'), 'bottom', '', { utility: true }),
        vmChip(t(order() === 'new' ? 'oldFirst' : 'newFirst'), 'order', '', { utility: true })
      ),
      vmActionRow(
        vmButton(t('trash'), 'trash', '', { variant: 'secondary' }),
        vmButton(t('settings'), 'settings', '', { variant: 'secondary' })
      )
    )
  );
}
const ask = async (label, value = '') => ((await vmPrompt(label, value)) || '').trim();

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
    document.querySelector('#focusEditor .rich')?.focus();
  },
  async toggle(id) {
    if (state.openId === id) return history.state?.open ? history.back() : close();
    await settle();
    addEvent(find(id), 'open');
    await expand(id);
    await flush();
  },
  closeEditor() {
    return history.state?.open ? history.back() : close();
  },
  noteMenu,
  sortAlpha() {
    const cur = order();
    const next = cur === 'az' ? 'za' : cur === 'za' ? 'new' : 'az';
    prefs.set('order', next);
    refresh();
  },
  async section() {
    const entry = find(state.openId);
    if (!entry) return;
    if (entry.blocks.at(-1).text.trim()) entry.blocks.push(createBlock());
    refresh();
    [...document.querySelectorAll('#focusEditor .rich')].at(-1)?.focus();
  },
  async delete(id) {
    const entry = find(id);
    if (!entry || locked(entry.pageId)) return;
    clearTimeout(timer);
    shut();
    entry.deletedAt = Date.now();
    await save(entry);
    if (state.openId === entry.id) {
      state.openId = null;
      if (history.state?.open) history.back();
    }
    state.menuId = null;
    refresh();
    showToast(t('deleted'), { label: t('undo'), action: 'undo', id: entry.id });
  },
  async undo(id) {
    const entry = find(id);
    if (!page(entry.pageId)) entry.pageId = currentId();
    entry.deletedAt = null;
    await save(entry);
    document.getElementById('toast').hidden = true;
    if (isSheetOpen()) trash();
    refresh();
  },
  async purge(id) {
    if (!await vmConfirm(t('confirmForever'), { danger: true, confirmLabel: t('forever') })) return;
    await write(() => repository.remove(id));
    state.entries = state.entries.filter(e => e.id !== id);
    trash();
  },
  async pin(id) {
    await changeById(id, e => ({ pinned: !e.pinned }));
    if (isSheetOpen()) noteMenu(id);
  },
  async color(n) {
    await changeById(state.menuId, () => ({ color: Number(n), customColor: '' }));
    if (isSheetOpen()) noteMenu(state.menuId);
  },
  async tags(id) {
    const eid = targetId(id);
    const entry = find(eid);
    if (!entry) return;
    shut();
    const text = await vmPrompt(t('tagsAsk'), (entry.tags || []).join(', '), { title: t('tags') });
    if (text !== null) return changeById(eid, () => ({ tags: parseTags(text) }));
  },
  moveMenu(id) {
    const eid = targetId(id);
    const entry = find(eid);
    if (!entry) return;
    state.menuId = eid;
    openSheet(t('move'),
      vmSectionCard(...pages().filter(p => !p.locked && p.id !== entry.pageId)
        .map(p => vmChip(p.name, 'move', p.id, { block: true }))));
  },
  async move(pageId) {
    const eid = state.menuId || state.openId;
    await changeById(eid, () => ({ pageId }));
    shut();
    if (state.openId === eid) await close();
    state.menuId = null;
  },
  month(key) { state.closed.has(key) ? state.closed.delete(key) : state.closed.add(key); return close(); },
  menu, trash, shut,
  openPage: switchPage,
  async newPage() {
    const name = await ask(t('pageAsk'), yearOf(Date.now()));
    if (!name) return;
    const p = { id: crypto.randomUUID(), name, locked: false, createdAt: Date.now() };
    await savePage(p);
    await switchPage(p.id);
  },
  async rename() {
    const current = page(currentId()), name = await ask(t('pageAsk'), current.name);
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
    if (locked(id) || !await vmConfirm(t('confirmPage'), { danger: true, confirmLabel: t('delPage') })) return;
    await settle();
    for (const e of onPage()) { e.deletedAt = Date.now(); await save(e); }
    await removePage(id);
    await switchPage(CONFIG.defaultPage);
  },
  top() { shut(); scrollTo(0, 0); },
  bottom() { shut(); scrollTo(0, document.documentElement.scrollHeight); },
  order() { prefs.set('order', order() === 'new' ? 'old' : 'new'); refresh(); menu(); }
};
