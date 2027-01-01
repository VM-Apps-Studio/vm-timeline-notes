import { CONFIG } from '../../config.js';
import { el } from '../../core/dom.js';
import { vmButton, vmInput } from '../../core/ui/components.js';
import { setIcon } from '../../core/ui/icons.js';
import { headingOf, formatParts, createBlock, sameDay, formatStats } from '../../domain/entry.js';
import { t } from '../../i18n/index.js';
import { highlight } from '../search/highlight.js';
import { page } from '../organize/store.js';
import { query, isSearching } from '../search/panel.js';
import { richBox, toolbar, syncToolbarState } from '../editor/editor.js';

let revealObserver = null;
let flipPending = false;
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function requestFlip() {
  flipPending = true;
}

function getRevealObserver() {
  if (typeof IntersectionObserver === 'undefined') return null;
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(entries => {
      for (const hit of entries) {
        if (hit.isIntersecting) {
          hit.target.classList.add('is-visible');
          revealObserver.unobserve(hit.target);
        }
      }
    }, { rootMargin: '0px 0px 48px 0px', threshold: 0.04 });
  }
  return revealObserver;
}

function setupScrollReveal(root, skipAnimation) {
  const items = root.querySelectorAll('.entry');
  if (skipAnimation || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    for (const item of items) item.classList.add('is-visible');
    return;
  }
  const obs = getRevealObserver();
  const vh = window.innerHeight || 800;
  for (const item of items) {
    const rect = item.getBoundingClientRect();
    if (rect.top < vh + 40 && rect.bottom > -40) {
      item.classList.add('is-visible');
    } else {
      item.classList.add('is-reveal');
      obs.observe(item);
    }
  }
}

let toastTimer;
export function setStatus(text) {
  const node = document.querySelector('#focusEditor .status');
  if (node) node.textContent = text;
}
export function showToast(message, act) {
  const toast = document.getElementById('toast');
  toast.replaceChildren(
    el('span', { textContent: message }),
    act ? vmButton(act.label, act.action, act.id, { variant: 'primary' }) : ''
  );
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, CONFIG.undoMs);
}
export const stampText = ts => { const p = formatParts(ts); return `${p.date}, ${p.time}`; };
const stamp = text => el('div', { className: 'stamp', textContent: text });

function applyNoteTint(node, entry) {
  if (!node) return;
  if (entry.customColor && /^#[0-9a-fA-F]{6}$/.test(entry.customColor)) {
    node.classList.add('has-tint');
    node.style.setProperty('--note-tint', entry.customColor);
  } else {
    node.style.removeProperty('--note-tint');
    node.classList.toggle('has-tint', Boolean(entry.color));
  }
}

function renderFocusEditor(entry, onEdit, outIds, search) {
  const host = document.getElementById('focusEditor');
  if (!entry) {
    host.hidden = true;
    host.className = 'focus-editor';
    host.style.removeProperty('--note-tint');
    host.replaceChildren();
    document.body.classList.remove('editing');
    return;
  }

  host.className = `focus-editor c${entry.color || 0}`;
  applyNoteTint(host, entry);

  const readOnly = Boolean(page(entry.pageId)?.locked);
  const metaText = `${stampText(entry.createdAt)}`;
  const statusNode = el('span', { className: 'status', role: 'status', textContent: '' });

  const backBtn = vmButton('', 'closeEditor', '', { variant: 'icon', ariaLabel: t('back') });
  setIcon(backBtn, 'back', 22);

  const pinBtn = vmButton('', 'pin', '', {
    variant: 'icon',
    className: entry.pinned ? 'focus-pin-on' : '',
    ariaLabel: t(entry.pinned ? 'unpin' : 'pin')
  });
  setIcon(pinBtn, entry.pinned ? 'pinFilled' : 'pin', 19);

  const copyAllBtn = vmButton('', 'copyEntry', entry.id, { variant: 'icon', ariaLabel: t('copyAll') });
  setIcon(copyAllBtn, 'copy', 19);

  const shareBtn = vmButton('', 'share', entry.id, { variant: 'icon', ariaLabel: t('share') });
  setIcon(shareBtn, 'share', 19);

  const moreBtn = vmButton('', 'noteMenu', entry.id, { variant: 'icon', ariaLabel: t('more') });
  setIcon(moreBtn, 'more', 20);

  const topBar = el('header', { className: 'focus-bar' },
    backBtn,
    el('div', { className: 'focus-meta' },
      el('span', { className: 'focus-date', textContent: [metaText, formatStats(entry)].filter(Boolean).join(' · ') }),
      statusNode
    ),
    el('div', { className: 'focus-bar-actions' },
      copyAllBtn,
      readOnly ? null : pinBtn,
      shareBtn,
      readOnly ? null : moreBtn
    )
  );

  const heading = vmInput({
    className: 'focus-title',
    value: entry.customTitle,
    placeholder: t('title'),
    'aria-label': t('title')
  });
  heading.disabled = readOnly;
  const update = change => onEdit(entry, change);
  heading.oninput = () => update(e => { e.customTitle = heading.value; });

  const last = entry.blocks.at(-1);
  // पुराने दिन की कड़ी: नीचे "आज" का खाली हिस्सा, लिखने पर ही बनेगा
  const draft = last.text.trim() && !sameDay(last.createdAt, Date.now());
  const partHead = (text, blockId) => {
    const copyBtn = blockId
      ? vmButton('', 'copyBlock', blockId, { variant: 'icon', className: 'focus-part-copy', ariaLabel: t('copyPart') })
      : null;
    if (copyBtn) setIcon(copyBtn, 'copy', 15);
    return el('div', { className: 'focus-part-head' }, stamp(text), copyBtn);
  };
  const showPartHeads = entry.blocks.length > 1 || draft;
  const sections = [...entry.blocks, ...(draft ? [null] : [])].flatMap(block => {
    const labelText = block ? stampText(block.createdAt) : t('today');
    const label = showPartHeads ? partHead(labelText, block?.id || '') : null;
    let current = block;
    const box = richBox(current, content => update(e => {
      if (!current) e.blocks.push(current = createBlock());
      Object.assign(current, content, { updatedAt: Date.now() });
    }));
    if (block && outIds?.has(block.id)) {
      box.classList.add('out');
      return [partHead(`${stampText(block.createdAt)} · ${t('outside')}`, block.id), box];
    }
    if (readOnly) box.contentEditable = 'false';
    return [label, box];
  }).filter(Boolean);

  const tagsRow = (entry.tags || []).length
    ? el('div', { className: 'focus-tags' }, ...entry.tags.map(tag => el('span', { className: 'focus-tag', textContent: `#${tag}` })))
    : null;

  const body = el('div', { className: 'focus-body' },
    heading,
    tagsRow,
    ...sections.slice(0, readOnly && draft ? -2 : undefined)
  );

  const bar = readOnly ? null : toolbar({ showAddSection: true });
  host.replaceChildren(topBar, body, bar);
  host.hidden = false;
  document.body.classList.add('editing');
  syncToolbarState();

  const found = highlight(search ? search.q : '');
  if (found) {
    const prevBtn = vmButton('', 'prev', '', { variant: 'icon', ariaLabel: t('prev') });
    setIcon(prevBtn, 'arrowUp', 18);
    const nextBtn = vmButton('', 'next', '', { variant: 'icon', ariaLabel: t('next') });
    setIcon(nextBtn, 'arrowDown', 18);
    body.prepend(el('div', { className: 'jump' },
      el('span', { textContent: `${found} ${t('matches')}` }),
      prevBtn,
      nextBtn
    ));
  }
}

function card({ entry, count }, selectMode = false, isSelected = false) {
  const { date, time } = formatParts(entry.createdAt);
  const selCheck = selectMode
    ? el('span', { className: `vm-sel-check${isSelected ? ' is-checked' : ''}`, 'aria-hidden': 'true' })
    : null;
  if (selCheck && isSelected) setIcon(selCheck, 'check', 16);
  const title = el('span', { className: 'title', textContent: headingOf(entry) || t('untitled') });
  const head = el('button', {
    className: 'head',
    'data-action': selectMode ? 'toggleSelect' : 'toggle',
    'data-id': entry.id,
    'aria-expanded': selectMode ? undefined : 'false',
    'aria-pressed': selectMode ? String(isSelected) : undefined
  },
    title, el('span', { className: 'when', textContent: [`${date}, ${time}`, ...(entry.tags || []).map(x => '#' + x),
      isSearching() && query.all ? page(entry.pageId)?.name : ''].filter(Boolean).join('  ') }),
    count === null || count === undefined ? null : el('span', { className: 'count', textContent: String(count), 'aria-label': `${count} ${t('matches')}` }));
  const statsText = formatStats(entry);
  const statsEl = statsText ? el('span', { className: 'vm-note-stats', textContent: statsText }) : null;

  const moreBtn = selectMode ? null : vmButton('', 'noteMenu', entry.id, {
    variant: 'icon',
    className: 'card-more-btn',
    ariaLabel: t('more')
  });
  if (moreBtn) setIcon(moreBtn, 'moreH', 18);

  const cardEl = el('div', { className: `card card-row${selectMode ? ' is-select-mode' : ''}${isSelected ? ' is-selected' : ''}` }, selCheck, head, statsEl, moreBtn);
  applyNoteTint(cardEl, entry);

  return el('article', { className: `entry c${entry.color || 0}`, 'data-entry': entry.id, 'data-date': date }, cardEl);
}

export function render(rows, state, onEdit, search) {
  const root = document.getElementById('timeline');
  const { openId, closed } = state;
  const byMonth = !search || !search.q.trim() || search.sort === 'date';
  const nodes = [];
  if (search) nodes.push(el('p', { className: 'summary', role: 'status', textContent: `${rows.length} ${t(rows.length === 1 ? 'resultOne' : 'results')}` }));
  const groups = new Map();
  let activeRow = null;
  for (const row of rows) {
    if (row.entry.id === openId) activeRow = row;
    const key = !byMonth ? '' : row.entry.pinned && !search ? t('pinned') : formatParts(row.entry.createdAt).month;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const keys = [...groups.keys()].sort((a, b) => (b === t('pinned')) - (a === t('pinned')));
  for (const key of keys) {
    const hidden = !search && closed.has(key);
    if (key) nodes.push(vmButton(`${hidden ? '▸' : '▾'} ${key} (${groups.get(key).length})`, 'month', key, {
      variant: 'plain', className: 'month', ariaExpanded: !hidden
    }));
    if (!hidden) nodes.push(...groups.get(key).map(row => card(row, Boolean(state.selectMode), Boolean(state.selectedIds?.has(row.entry.id)))));
  }
  if (!rows.length) nodes.push(el('p', { className: 'empty', textContent: t(search ? 'noMatch' : 'empty') }));
  const doFlip = flipPending && !prefersReducedMotion();
  flipPending = false;
  const firstRects = new Map();
  if (doFlip) {
    for (const node of root.querySelectorAll('.entry[data-entry]')) {
      firstRects.set(node.dataset.entry, node.getBoundingClientRect().top);
    }
  }

  root.replaceChildren(...nodes);

  if (doFlip && firstRects.size) {
    for (const node of root.querySelectorAll('.entry[data-entry]')) {
      node.classList.add('is-visible');
      const prevTop = firstRects.get(node.dataset.entry);
      if (prevTop === undefined) continue;
      const dy = prevTop - node.getBoundingClientRect().top;
      if (Math.abs(dy) < 2 || Math.abs(dy) > 1200) continue;
      node.style.transition = 'none';
      node.style.transform = `translate3d(0, ${dy}px, 0)`;
      node.getBoundingClientRect(); // force layout commit
      node.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
      node.style.transform = '';
      node.addEventListener('transitionend', () => {
        node.style.transition = '';
      }, { once: true });
    }
  } else {
    setupScrollReveal(root, Boolean(openId));
  }

  // Full-width Focus Editor open / close
  renderFocusEditor(activeRow?.entry || null, onEdit, activeRow?.outIds || null, search);
}
