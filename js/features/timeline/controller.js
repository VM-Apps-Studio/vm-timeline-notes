import { CONFIG } from '../../config.js';
import { repository } from '../../data/repository.js';
import { createEntry, createBlock, isEmpty, addEvent, pruneBlocks, headingOf, formatParts, countWords, sectionCount } from '../../domain/entry.js';
import { searchEntries } from '../../domain/search.js';
import { isExpired, parseTags, nearest } from '../../domain/organize.js';
import { el } from '../../core/dom.js';
import { vmButton, vmChip, vmInput, vmField, vmSectionCard, vmActionRow } from '../../core/ui/components.js';
import { vmConfirm, vmPrompt } from '../../core/ui/dialogs.js';
import { openSheet, shut, isSheetOpen } from '../../core/ui/sheet.js';
import { openDrawer, closeDrawer } from '../../core/ui/drawer.js';
import { openPopover, closePopover } from '../../core/ui/popover.js';
import { openColorPicker } from '../../core/ui/colorPicker.js';
import { setIcon } from '../../core/ui/icons.js';
import { aliveEntries, pageEntries, findEntry, yearOf } from '../../core/ui/selectors.js';
import { t, prefs } from '../../i18n/index.js';
import { query, isSearching, syncDynamicSliders } from '../search/panel.js';
import { pages, page, currentId, setCurrent, loadPages, savePage, removePage } from '../organize/store.js';
import { render, setStatus, showToast, stampText, requestFlip } from './view.js';

export const state = {
  entries: [], openId: null, menuId: null, closed: new Set(),
  selectMode: false, selectedIds: new Set(), visibleIds: [],
  nbSelectMode: false, nbSelectedIds: new Set()
};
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
  const scopeList = query.all ? alive() : onPage();
  const wordSet = new Set();
  const secSet = new Set();
  for (const e of scopeList) {
    const wc = typeof e.wordCount === 'number' ? e.wordCount : countWords(e);
    if (wc > 0) wordSet.add(wc);
    const sc = sectionCount(e);
    if (sc > 0) secSet.add(sc);
  }
  const uniqueWords = [...wordSet].sort((a, b) => a - b);
  const uniqueSections = [...secSet].sort((a, b) => a - b);
  syncDynamicSliders({ uniqueWords, uniqueSections });
  syncBarHeight();
  const list = sortList(scopeList);
  let rows = searching ? searchEntries(list, query, state.openId) : list.map(entry => ({ entry }));
  if (query.minWords > 0 || query.minSections > 1) {
    rows = rows.filter(({ entry }) => {
      const wc = typeof entry.wordCount === 'number' ? entry.wordCount : countWords(entry);
      const sc = sectionCount(entry);
      if (query.minWords > 0 && wc < query.minWords) return false;
      if (query.minSections > 1 && sc < query.minSections) return false;
      return true;
    });
  }
  document.getElementById('pageName').textContent = page(currentId()).name + (locked(currentId()) ? ' 🔒' : '');
  document.getElementById('addBtn').hidden = locked(currentId());
  state.visibleIds = rows.map(r => r.entry.id);
  render(rows, state, onEdit, searching ? query : null);
  updateSelectBar();
  bindLongPress();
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
const save = entry => { entry.wordCount = countWords(entry); return write(() => repository.save(entry)); };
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
  remember(); await settle(); setCurrent(id); shut(); closeNotebooks(); exitSelect(); refresh();
  scrollTo(0, Number(prefs.get(`y:${id}`, '0')));
}
const trash = () => {
  closeDrawer();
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
function popItem(iconName, label, action, dataId = '', { danger = false } = {}) {
  const ico = el('span', { className: 'vm-pop-ico' });
  setIcon(ico, iconName, 18);
  const btn = el('button', {
    type: 'button',
    role: 'menuitem',
    className: `vm-pop-item${danger ? ' is-danger' : ''}`,
    'data-action': action,
    ...(dataId ? { 'data-id': dataId } : {})
  },
    ico,
    el('span', { className: 'vm-pop-label', textContent: label })
  );
  btn.addEventListener('click', () => closePopover());
  return btn;
}

function findMenuAnchor(eid) {
  if (state.openId === eid) {
    const focusBtn = document.querySelector('#focusEditor .focus-bar [data-action="noteMenu"]');
    if (focusBtn) return focusBtn;
  }
  return document.querySelector(`[data-entry="${eid}"] .card-more-btn`)
    || document.querySelector(`[data-action="noteMenu"][data-id="${eid}"]`);
}

function accessLogSheet(id) {
  const eid = targetId(id);
  const entry = find(eid);
  if (!entry) return;
  closePopover();
  const logRows = [...(entry.log || [])].reverse().map(e => el('li', { textContent: `${t(e.type)}: ${stampText(e.at)}` }));
  openSheet(t('log'),
    vmSectionCard(
      el('ul', { className: 'vm-log-list' }, ...logRows, el('li', { textContent: `${t('created')}: ${stampText(entry.createdAt)}` }))
    )
  );
}

function noteMenu(id) {
  const eid = targetId(id);
  const entry = find(eid);
  if (!entry) return;
  state.menuId = eid;
  const readOnly = locked(entry.pageId);
  const anchor = findMenuAnchor(eid);

  const colorRow = readOnly ? null : (() => {
    const picker = el('button', {
      type: 'button',
      className: 'vm-pop-picker-btn',
      'aria-label': t('color'),
      title: t('color')
    });
    if (entry.customColor) picker.style.background = entry.customColor;
    picker.addEventListener('click', () => {
      closePopover();
      openColorPicker(entry.customColor || CONFIG.defaultCustomColor, {
        onApply: hex => changeById(eid, () => ({ color: 0, customColor: hex })),
        onReset: () => changeById(eid, () => ({ color: 0, customColor: '' }))
      });
    });
    const dots = [0, 1, 2, 3, 4, 5].map(n => {
      const btn = vmButton('', 'color', String(n), {
        variant: 'plain',
        className: `dot c${n}${!entry.customColor && (entry.color || 0) === n ? ' dot-active' : ''}`,
        ariaLabel: `${t('color')} ${n}`
      });
      btn.addEventListener('click', () => closePopover());
      return btn;
    });
    return el('div', { className: 'vm-pop-colors' }, ...dots, picker);
  })();

  const divider = () => el('div', { className: 'vm-pop-div', role: 'separator' });

  openPopover(anchor,
    colorRow,
    colorRow ? divider() : null,
    readOnly ? null : popItem(entry.pinned ? 'pinFilled' : 'pin', t(entry.pinned ? 'unpin' : 'pin'), 'pin', entry.id),
    readOnly ? null : popItem('tag', t('tags'), 'tags', entry.id),
    readOnly ? null : popItem('move', t('move'), 'moveMenu', entry.id),
    popItem('copy', t('copy'), 'copyEntry', entry.id),
    popItem('share', t('share'), 'share', entry.id),
    popItem('history', t('log'), 'accessLog', entry.id),
    readOnly ? null : divider(),
    readOnly ? null : popItem('trash', t('del'), 'delete', entry.id, { danger: true })
  );
}
function drawerItem(iconName, label, action, dataId = '', extra = null) {
  const ico = el('span', { className: 'vm-drawer-ico' });
  setIcon(ico, iconName, 18);
  const btn = el('button', {
    type: 'button',
    className: 'vm-drawer-item',
    'data-action': action,
    ...(dataId ? { 'data-id': dataId } : {})
  },
    ico,
    el('span', { className: 'vm-drawer-label', textContent: label }),
    extra || ''
  );
  return btn;
}

function drawerPill(iconName, label, action, { variant = 'neutral' } = {}) {
  const ico = el('span', { className: 'vm-dpill-ico' });
  setIcon(ico, iconName, 16);
  return el('button', {
    type: 'button',
    className: `vm-drawer-pill is-${variant}`,
    'data-action': action
  }, ico, el('span', { textContent: label }));
}

function closeNotebooks() {
  const host = document.getElementById('notebooksView');
  if (!host) return;
  host.hidden = true;
  state.nbSelectMode = false;
  state.nbSelectedIds.clear();
  host.replaceChildren();
  document.body.classList.remove('nb-open');
}

function nbMenu(id) {
  const target = page(id);
  if (!target) return;
  const anchor = document.querySelector(`[data-nb-row="${id}"] .nb-row-more`)
    || document.querySelector(`[data-action="nbMenu"][data-id="${id}"]`);
  const divider = () => el('div', { className: 'vm-pop-div', role: 'separator' });

  openPopover(anchor,
    popItem('edit', t('rename'), 'nbRename', target.id),
    popItem('lock', t(target.locked ? 'unlock' : 'lock'), 'nbLock', target.id),
    target.id === CONFIG.defaultPage ? null : divider(),
    target.id === CONFIG.defaultPage ? null : popItem('trash', t('delPage'), 'nbDelete', target.id, { danger: true })
  );
}

function notebooksSheet() {
  closeDrawer();
  shut();
  const host = document.getElementById('notebooksView');
  if (!host) return;
  const current = page(currentId());
  const allPages = pages();

  const backBtn = vmButton('', 'closeNotebooks', '', { variant: 'icon', ariaLabel: t('back') });
  setIcon(backBtn, 'back', 22);
  const addBtn = vmButton('', 'newPage', '', { variant: 'icon', ariaLabel: t('newPage') });
  setIcon(addBtn, 'plus', 22);

  const nbCancelBtn = vmButton('', 'nbExitSelect', '', { variant: 'icon', ariaLabel: t('cancelSelect') });
  setIcon(nbCancelBtn, 'close', 20);
  const nbAllBtn = vmButton('', 'nbSelectAll', '', { variant: 'icon', ariaLabel: t('selectAll') });
  setIcon(nbAllBtn, 'selectAll', 20);
  const nbLockBtn = vmButton('', 'nbLockSelected', '', { variant: 'icon', ariaLabel: t('lock') });
  setIcon(nbLockBtn, 'lock', 19);
  const nbDelBtn = vmButton('', 'nbDeleteSelected', '', { variant: 'icon', ariaLabel: t('delPage') });
  setIcon(nbDelBtn, 'trash', 19);

  const topBar = state.nbSelectMode
    ? el('header', { className: 'nb-bar nb-sel-bar' },
        nbCancelBtn,
        el('h2', { className: 'nb-bar-title', textContent: `${state.nbSelectedIds.size} ${t('selectedCount')}` }),
        el('div', { className: 'vm-select-actions' }, nbAllBtn, nbLockBtn, nbDelBtn)
      )
    : el('header', { className: 'nb-bar' },
        backBtn,
        el('h2', { className: 'nb-bar-title', textContent: `${t('notebooks')} (${allPages.length})` }),
        addBtn
      );

  const listWrap = el('div', { className: 'nb-list' });
  const renderList = (filterText = '') => {
    const q = filterText.trim().toLowerCase();
    const matched = q ? allPages.filter(p => p.name.toLowerCase().includes(q)) : allPages;
    if (!matched.length) {
      listWrap.replaceChildren(el('p', { className: 'vm-muted nb-empty', textContent: t('noNotebooks') }));
      return;
    }
    listWrap.replaceChildren(...matched.map(p => {
      const nbNotes = alive().filter(e => e.pageId === p.id);
      const list = nbNotes.map(e => e.createdAt);
      let totalW = 0, totalS = 0;
      for (const e of nbNotes) {
        totalW += typeof e.wordCount === 'number' ? e.wordCount : countWords(e);
        totalS += sectionCount(e);
      }
      const fmtK = n => (n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, '')}k` : String(n));
      const statStr = totalW > 0 ? `${fmtK(totalW)}w · §${totalS}` : '';
      const span = list.length ? `${formatParts(Math.min(...list)).date} – ${formatParts(Math.max(...list)).date}` : t('empty');
      const nbIcon = el('span', { className: 'nb-row-ico' });
      setIcon(nbIcon, p.locked ? 'lock' : 'notebook', 19);

      const isNbSel = state.nbSelectMode && state.nbSelectedIds.has(p.id);
      const nbCheck = state.nbSelectMode
        ? el('span', { className: `vm-sel-check${isNbSel ? ' is-checked' : ''}`, 'aria-hidden': 'true' })
        : null;
      if (nbCheck && isNbSel) setIcon(nbCheck, 'tick', 14);

      const mainBtn = el('button', {
        type: 'button',
        className: 'nb-row-main',
        'data-action': state.nbSelectMode ? 'nbToggleSelect' : 'openPage',
        'data-id': p.id
      },
        nbCheck || nbIcon,
        el('span', { className: 'nb-row-copy' },
          el('strong', { className: 'nb-row-name', textContent: p.name }),
          el('small', { className: 'nb-row-meta', textContent: [String(list.length), statStr, span].filter(Boolean).join(' · ') })
        )
      );

      const moreBtn = state.nbSelectMode ? null : vmButton('', 'nbMenu', p.id, {
        variant: 'icon',
        className: 'nb-row-more',
        ariaLabel: t('more')
      });
      if (moreBtn) setIcon(moreBtn, 'moreH', 18);

      return el('div', {
        className: `nb-row${p.id === current.id && !state.nbSelectMode ? ' is-active' : ''}${isNbSel ? ' is-selected' : ''}`,
        'data-nb-row': p.id
      }, mainBtn, moreBtn);
    }));
  };

  let searchWrap = null;
  if (allPages.length >= 4) {
    const searchInput = vmInput({ type: 'search', placeholder: t('searchNotebooks'), 'aria-label': t('searchNotebooks') });
    searchInput.oninput = () => renderList(searchInput.value);
    searchWrap = el('div', { className: 'nb-search' }, searchInput);
  }
  renderList();

  host.replaceChildren(topBar, el('div', { className: 'nb-body' }, searchWrap, listWrap));
  syncBarHeight();
  host.hidden = false;
  document.body.classList.add('nb-open');
}

function menu() {
  const closeBtn = vmButton('', 'closeDrawer', '', { variant: 'icon', ariaLabel: t('close') });
  setIcon(closeBtn, 'close', 19);

  const header = el('div', { className: 'vm-drawer-head' },
    el('div', { className: 'vm-drawer-brand-col' },
      el('strong', { textContent: 'VM Timeline Notes' }),
      el('span', { className: 'vm-drawer-sub', textContent: `v${CONFIG.appVersion}` })
    ),
    closeBtn
  );

  const current = page(currentId());
  const nbCount = pages().length;
  const activeCount = alive().filter(e => e.pageId === current.id).length;
  const trashCount = state.entries.filter(e => e.deletedAt).length;

  const dateInput = el('input', { type: 'date', className: 'vm-drawer-date-hidden', 'aria-label': t('goDate') });
  dateInput.onchange = () => {
    const hit = dateInput.value && nearest(onPage(), Date.parse(`${dateInput.value}T12:00:00${CONFIG.timeZoneOffset}`));
    if (!hit) return;
    state.closed.clear(); closeDrawer(); shut(); refresh();
    document.querySelector(`[data-entry="${hit.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const dateRow = el('label', { className: 'vm-drawer-item vm-drawer-date-row' },
    (() => { const s = el('span', { className: 'vm-drawer-ico' }); setIcon(s, 'calendar', 18); return s; })(),
    el('span', { className: 'vm-drawer-label', textContent: t('goDate') }),
    dateInput
  );

  // Priority hierarchy: Level 1 = Notebooks (manager), Level 2 (indented) = Active notebook + note count
  const activeChild = drawerItem('fileText', `${current.name}${current.locked ? ' 🔒' : ''}`, 'closeDrawer', '',
    el('span', { className: 'vm-drawer-count is-primary', textContent: String(activeCount) }));
  activeChild.classList.add('vm-drawer-child');

  const primarySection = el('section', { className: 'vm-drawer-sec' },
    drawerItem('notebook', t('notebooks'), 'notebooks', '',
      el('span', { className: 'vm-drawer-count', textContent: String(nbCount) })),
    activeChild,
    drawerItem('trash', t('trash'), 'trash', '',
      trashCount ? el('span', { className: 'vm-drawer-count', textContent: String(trashCount) }) : null)
  );

  const toolsSection = el('section', { className: 'vm-drawer-sec' },
    el('h3', { className: 'vm-drawer-sec-title', textContent: t('navQuick') }),
    dateRow,
    drawerItem('history', t(order() === 'new' ? 'oldFirst' : 'newFirst'), 'order')
  );

  const appSection = el('section', { className: 'vm-drawer-sec vm-drawer-sec-last' },
    el('h3', { className: 'vm-drawer-sec-title', textContent: t('navApp') }),
    drawerItem('settings', t('settings'), 'settings'),
    drawerItem('update', t('checkUpdate'), 'checkUpdate', '',
      el('span', { className: 'vm-drawer-badge', textContent: `v${CONFIG.appVersion}` }))
  );

  openDrawer(header, primarySection, toolsSection, appSection);
}
const ask = async (label, value = '') => ((await vmPrompt(label, value)) || '').trim();


// --- Smart 1-Tap Copy (plain text + HTML, zero MD syntax clutter) ---
function blockToPlain(b) {
  if (!b) return '';
  if (b.text && b.text.trim()) return b.text.trim();
  const tmp = document.createElement('div');
  tmp.innerHTML = b.html || '';
  return (tmp.innerText || tmp.textContent || '').trim();
}
function blockToHtml(b) {
  if (!b) return '';
  if (b.html && b.html.trim()) return b.html.trim();
  const p = document.createElement('p');
  p.textContent = blockToPlain(b);
  return p.outerHTML;
}
function entryToClipboard(entry) {
  const title = headingOf(entry);
  const parts = (entry.blocks || []).filter(b => blockToPlain(b));
  const plainParts = parts.map(b => blockToPlain(b));
  const plain = [title, ...plainParts].filter(Boolean).join('\n\n');
  const h = document.createElement('h3');
  h.textContent = title || '';
  const html = [title ? h.outerHTML : '', ...parts.map(b => blockToHtml(b))].filter(Boolean).join('\n');
  return { plain, html };
}
async function copyRich(plain, html) {
  if (!plain) return false;
  try {
    if (globalThis.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([plain], { type: 'text/plain' }),
          'text/html': new Blob([html || plain], { type: 'text/html' })
        })
      ]);
      return true;
    }
  } catch {}
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plain);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = plain;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

// --- Multi-Selection Bar & Long-Press ---
let lpBound = false;
function syncBarHeight() {
  const top = document.getElementById('topBar');
  if (!top) return;
  const h = Math.round(top.getBoundingClientRect().height);
  if (h > 0) document.documentElement.style.setProperty('--vm-bar-h', `${h}px`);
}
function updateSelectBar() {
  const bar = document.getElementById('selectBar');
  if (!bar) return;
  if (state.selectMode) syncBarHeight();
  bar.hidden = !state.selectMode;
  document.body.classList.toggle('selecting', state.selectMode);
  if (!state.selectMode) return;
  const closeBtn = document.getElementById('selectCloseBtn');
  const allBtn = document.getElementById('selectAllBtn');
  const copyBtn = document.getElementById('selectCopyBtn');
  const pinBtn = document.getElementById('selectPinBtn');
  const delBtn = document.getElementById('selectDelBtn');
  const countEl = document.getElementById('selectCount');
  if (closeBtn && !closeBtn.dataset.ico) { setIcon(closeBtn, 'close', 20); closeBtn.dataset.ico = '1'; }
  if (allBtn && !allBtn.dataset.ico) { setIcon(allBtn, 'selectAll', 20); allBtn.dataset.ico = '1'; }
  if (copyBtn && !copyBtn.dataset.ico) { setIcon(copyBtn, 'copy', 19); copyBtn.dataset.ico = '1'; }
  if (pinBtn && !pinBtn.dataset.ico) { setIcon(pinBtn, 'pin', 19); pinBtn.dataset.ico = '1'; }
  if (delBtn && !delBtn.dataset.ico) { setIcon(delBtn, 'trash', 19); delBtn.dataset.ico = '1'; }
  if (closeBtn) closeBtn.setAttribute('aria-label', t('cancelSelect'));
  if (allBtn) {
    const allSel = state.visibleIds.length > 0 && state.visibleIds.every(id => state.selectedIds.has(id));
    allBtn.setAttribute('aria-label', t(allSel ? 'deselectAll' : 'selectAll'));
    allBtn.classList.toggle('is-active', allSel);
  }
  if (copyBtn) copyBtn.setAttribute('aria-label', t('copy'));
  if (pinBtn) pinBtn.setAttribute('aria-label', t('pin'));
  if (delBtn) delBtn.setAttribute('aria-label', t('del'));
  if (countEl) countEl.textContent = `${state.selectedIds.size} ${t('selectedCount')}`;
}
function exitSelect() {
  state.selectMode = false;
  state.selectedIds.clear();
  updateSelectBar();
}
function toggleSelect(id) {
  if (!id) return;
  if (state.selectedIds.has(id)) state.selectedIds.delete(id);
  else state.selectedIds.add(id);
  if (!state.selectedIds.size) exitSelect();
  refresh();
}
function enterSelect(id) {
  state.selectMode = true;
  state.selectedIds.add(id);
  navigator.vibrate?.(18);
  refresh();
}
function bindLongPress() {
  if (lpBound) return;
  lpBound = true;
  addEventListener('resize', () => { if (state.selectMode) syncBarHeight(); });
  const bindList = (containerId, rowSelector, getId, onHold) => {
    const host = document.getElementById(containerId);
    if (!host) return;
    let lpTimer = null;
    let startX = 0, startY = 0;
    let fired = false;
    const cancel = () => { clearTimeout(lpTimer); lpTimer = null; };
    host.addEventListener('pointerdown', e => {
      if (e.button && e.button !== 0) return;
      if (e.target.closest('.card-more-btn, .nb-row-more')) return;
      const row = e.target.closest(rowSelector);
      if (!row) return;
      const id = getId(row);
      if (!id) return;
      startX = e.clientX; startY = e.clientY; fired = false;
      cancel();
      lpTimer = setTimeout(() => {
        fired = true;
        onHold(id);
      }, 450);
    });
    host.addEventListener('pointermove', e => {
      if (!lpTimer) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) cancel();
    });
    host.addEventListener('pointerup', cancel);
    host.addEventListener('pointercancel', cancel);
    host.addEventListener('click', e => {
      if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; }
    }, true);
  };
  bindList('timeline', '.entry[data-entry]', el => el.dataset.entry, id => {
    if (!state.selectMode && !state.openId) enterSelect(id);
  });
  bindList('notebooksView', '.nb-row[data-nb-row]', el => el.dataset.nbRow, id => {
    if (!state.nbSelectMode) {
      state.nbSelectMode = true;
      state.nbSelectedIds.add(id);
      navigator.vibrate?.(18);
      notebooksSheet();
    }
  });
}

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
    requestFlip();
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
  },
  async color(n) {
    await changeById(state.menuId, () => ({ color: Number(n), customColor: '' }));
    closePopover();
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
  menu, closeDrawer, notebooks: notebooksSheet, closeNotebooks, nbMenu, accessLog: accessLogSheet, trash, shut,
  openPage: switchPage,
  async nbRename(id) {
    const target = page(id);
    if (!target) return;
    const name = await ask(t('pageAsk'), target.name);
    if (name) { await savePage({ ...target, name }); refresh(); notebooksSheet(); }
  },
  async nbLock(id) {
    const target = page(id);
    if (!target) return;
    await savePage({ ...target, locked: !target.locked });
    refresh();
    notebooksSheet();
  },
  async nbDelete(id) {
    if (id === CONFIG.defaultPage) return;
    const target = page(id);
    if (!target) return;
    if (!await vmConfirm(t('confirmPage'), { danger: true, confirmLabel: t('delPage') })) return;
    for (const e of alive().filter(x => x.pageId === id)) {
      e.deletedAt = Date.now();
      await repository.save(e);
    }
    await removePage(id);
    if (currentId() === id) setCurrent(CONFIG.defaultPage);
    refresh();
    notebooksSheet();
  },
  async newPage() {
    const name = await ask(t('pageAsk'), yearOf(Date.now()));
    if (!name) return;
    const p = { id: crypto.randomUUID(), name, locked: false, createdAt: Date.now() };
    await savePage(p);
    await switchPage(p.id);
  },
  async rename() {
    const current = page(currentId()), name = await ask(t('pageAsk'), current.name);
    if (name) { await savePage({ ...current, name }); refresh(); notebooksSheet(); }
  },
  async lock() {
    await settle();
    const current = page(currentId());
    await savePage({ ...current, locked: !current.locked });
    refresh(); notebooksSheet();
  },
  async delPage() {
    const id = currentId();
    if (locked(id) || !await vmConfirm(t('confirmPage'), { danger: true, confirmLabel: t('delPage') })) return;
    await settle();
    for (const e of onPage()) { e.deletedAt = Date.now(); await save(e); }
    await removePage(id);
    await switchPage(CONFIG.defaultPage);
  },
  top() { closeDrawer(); shut(); scrollTo(0, 0); },
  bottom() { closeDrawer(); shut(); scrollTo(0, document.documentElement.scrollHeight); },
  order() { requestFlip(); prefs.set('order', order() === 'new' ? 'old' : 'new'); closeDrawer(); refresh(); },
  async copyEntry(id) {
    const eid = targetId(id);
    const entry = find(eid);
    if (!entry) return;
    closePopover();
    const { plain, html } = entryToClipboard(entry);
    const ok = await copyRich(plain, html);
    showToast(t(ok ? 'noteCopied' : 'copyFail'));
  },
  async copyBlock(blockId) {
    const entry = find(state.openId);
    if (!entry) return;
    const block = (entry.blocks || []).find(b => b.id === blockId);
    if (!block) return;
    const plain = blockToPlain(block);
    const html = blockToHtml(block);
    const ok = await copyRich(plain, html);
    showToast(t(ok ? 'partCopied' : 'copyFail'));
  },
  toggleSelect,
  exitSelect() { exitSelect(); refresh(); },
  selectAllVisible() {
    const allSel = state.visibleIds.length > 0 && state.visibleIds.every(id => state.selectedIds.has(id));
    if (allSel) state.selectedIds.clear();
    else for (const id of state.visibleIds) state.selectedIds.add(id);
    if (!state.selectedIds.size) state.selectMode = false;
    refresh();
  },
  async copySelected() {
    const items = [...state.selectedIds].map(find).filter(Boolean);
    if (!items.length) return;
    const mapped = items.map(entryToClipboard);
    const plain = mapped.map(m => m.plain).filter(Boolean).join('\n\n──────────\n\n');
    const html = mapped.map(m => m.html).filter(Boolean).join('<hr>');
    const ok = await copyRich(plain, html);
    showToast(ok ? `${items.length} ${t('copiedCount')}` : t('copyFail'));
    if (ok) { exitSelect(); refresh(); }
  },
  async pinSelected() {
    const items = [...state.selectedIds].map(find).filter(e => e && !locked(e.pageId));
    if (!items.length) return;
    const shouldPin = items.some(e => !e.pinned);
    for (const e of items) {
      e.pinned = shouldPin;
      e.updatedAt = Date.now();
      await write(() => repository.save(e));
    }
    exitSelect();
    refresh();
  },
  async deleteSelected() {
    const items = [...state.selectedIds].map(find).filter(e => e && !locked(e.pageId));
    if (!items.length) return;
    if (!await vmConfirm(t('confirmDelMulti'), { danger: true, confirmLabel: t('del') })) return;
    for (const e of items) {
      e.deletedAt = Date.now();
      await write(() => repository.save(e));
    }
    exitSelect();
    refresh();
  },
  nbToggleSelect(id) {
    if (state.nbSelectedIds.has(id)) state.nbSelectedIds.delete(id);
    else state.nbSelectedIds.add(id);
    if (!state.nbSelectedIds.size) state.nbSelectMode = false;
    notebooksSheet();
  },
  nbExitSelect() { state.nbSelectMode = false; state.nbSelectedIds.clear(); notebooksSheet(); },
  nbSelectAll() {
    const ids = pages().map(p => p.id);
    const allSel = ids.length > 0 && ids.every(id => state.nbSelectedIds.has(id));
    if (allSel) state.nbSelectedIds.clear();
    else for (const id of ids) state.nbSelectedIds.add(id);
    if (!state.nbSelectedIds.size) state.nbSelectMode = false;
    notebooksSheet();
  },
  async nbLockSelected() {
    const targets = [...state.nbSelectedIds].map(page).filter(Boolean);
    if (!targets.length) return;
    const shouldLock = targets.some(p => !p.locked);
    for (const p of targets) await savePage({ ...p, locked: shouldLock });
    state.nbSelectMode = false; state.nbSelectedIds.clear();
    showToast(t(shouldLock ? 'lockedMany' : 'unlockedMany'));
    refresh(); notebooksSheet();
  },
  async nbDeleteSelected() {
    const targets = [...state.nbSelectedIds].filter(id => id !== CONFIG.defaultPage).map(page).filter(Boolean);
    if (!targets.length) return;
    if (!await vmConfirm(t('confirmDelNbMulti'), { danger: true, confirmLabel: t('delPage') })) return;
    for (const p of targets) {
      for (const e of alive().filter(x => x.pageId === p.id)) {
        e.deletedAt = Date.now();
        await repository.save(e);
      }
      await removePage(p.id);
      if (currentId() === p.id) setCurrent(CONFIG.defaultPage);
    }
    state.nbSelectMode = false; state.nbSelectedIds.clear();
    refresh(); notebooksSheet();
  }
};
