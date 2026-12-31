import { CONFIG } from '../../config.js';
import { el } from '../../core/dom.js';
import { vmButton, vmChip, vmInput } from '../../core/ui/components.js';
import { headingOf, formatParts, createBlock, sameDay } from '../../domain/entry.js';
import { t } from '../../i18n/index.js';
import { highlight } from '../search/highlight.js';
import { page } from '../organize/store.js';
import { query, isSearching } from '../search/panel.js';
import { richBox, toolbar } from '../editor/editor.js';

let toastTimer;
export function setStatus(text) {
  const node = document.querySelector('.status');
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
const stampText = ts => { const p = formatParts(ts); return `${p.date}, ${p.time}`; };
const stamp = text => el('div', { className: 'stamp', textContent: text });

function accessLog(entry) {
  const rows = [...(entry.log || [])].reverse().map(e => el('li', { textContent: `${t(e.type)}: ${stampText(e.at)}` }));
  return el('details', { className: 'log' }, el('summary', { textContent: t('log') }),
    el('ul', {}, ...rows, el('li', { textContent: `${t('created')}: ${stampText(entry.createdAt)}` })));
}
function editor(entry, title, onEdit, outIds) {
  const heading = vmInput({ value: entry.customTitle, placeholder: t('title'), 'aria-label': t('title') });
  const update = change => { onEdit(entry, change); title.textContent = headingOf(entry) || t('untitled'); };
  heading.oninput = () => update(e => { e.customTitle = heading.value; });

  const last = entry.blocks.at(-1);
  // पुराने दिन की कड़ी: नीचे "आज" का खाली हिस्सा, लिखने पर ही बनेगा
  const draft = last.text.trim() && !sameDay(last.createdAt, Date.now());
  const readOnly = Boolean(page(entry.pageId)?.locked);
  heading.disabled = readOnly;
  const sections = [...entry.blocks, ...(draft ? [null] : [])].flatMap(block => {
    const label = entry.blocks.length > 1 || draft ? stamp(block ? stampText(block.createdAt) : t('today')) : null;
    let current = block;
    const box = richBox(current, content => update(e => {
      if (!current) e.blocks.push(current = createBlock());
      Object.assign(current, content, { updatedAt: Date.now() });
    }));
    if (block && outIds?.has(block.id)) {
      box.classList.add('out');
      return [stamp(`${stampText(block.createdAt)} · ${t('outside')}`), box];
    }
    if (readOnly) box.contentEditable = 'false';
    return [label, box];
  }).filter(Boolean);

  if (readOnly) return el('div', { className: 'editor' }, heading, ...sections.slice(0, draft ? -2 : undefined), accessLog(entry));
  const extras = el('div', { className: 'extras' },
    vmChip(t(entry.pinned ? 'unpin' : 'pin'), 'pin', '', { selected: Boolean(entry.pinned) }),
    vmChip(t('tags'), 'tags', '', { utility: true }),
    vmChip(t('move'), 'moveMenu', '', { utility: true }),
    vmChip(t('share'), 'share', '', { utility: true }),
    ...[0, 1, 2, 3].map(n => vmButton('', 'color', String(n), { variant: 'plain', className: `dot c${n}`, ariaLabel: `${t('color')} ${n}` }))
  );
  return el('div', { className: 'editor' }, heading, ...sections, toolbar(), extras, accessLog(entry),
    el('div', { className: 'foot' },
      vmButton(t('addSection'), 'section', '', { variant: 'ghost' }),
      el('span', { className: 'status', role: 'status' }),
      vmButton(t('del'), 'delete', entry.id, { variant: 'danger' })));
}
function card({ entry, count, outIds }, open, onEdit) {
  const { date, time } = formatParts(entry.createdAt);
  const title = el('span', { className: 'title', textContent: headingOf(entry) || t('untitled') });
  const head = el('button', { className: 'head', 'data-action': 'toggle', 'data-id': entry.id, 'aria-expanded': String(open) },
    title, el('span', { className: 'when', textContent: [`${date}, ${time}`, ...(entry.tags || []).map(x => '#' + x),
      isSearching() && query.all ? page(entry.pageId)?.name : ''].filter(Boolean).join('  ') }),
    count === null || count === undefined ? null : el('span', { className: 'count', textContent: String(count), 'aria-label': `${count} ${t('matches')}` }));
  return el('article', { className: `entry c${entry.color || 0}${open ? ' open' : ''}`, 'data-entry': entry.id, 'data-date': date },
    el('div', { className: 'card' }, head, open ? editor(entry, title, onEdit, outIds) : null));
}
export function render(rows, state, onEdit, search) {
  const root = document.getElementById('timeline');
  const { openId, closed } = state;
  const byMonth = !search || !search.q.trim() || search.sort === 'date';
  const nodes = [];
  if (search) nodes.push(el('p', { className: 'summary', role: 'status', textContent: `${rows.length} ${t('results')}` }));
  const groups = new Map();
  for (const row of rows) {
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
    if (!hidden) nodes.push(...groups.get(key).map(row => card(row, row.entry.id === openId, onEdit)));
  }
  if (!rows.length) nodes.push(el('p', { className: 'empty', textContent: t(search ? 'noMatch' : 'empty') }));
  root.replaceChildren(...nodes);
  const found = highlight(search && openId ? search.q : '');
  if (found) root.querySelector('.entry.open .editor').prepend(el('div', { className: 'jump' },
    el('span', { textContent: `${found} ${t('matches')}` }),
    vmButton('↑', 'prev', '', { variant: 'icon', ariaLabel: t('prev') }),
    vmButton('↓', 'next', '', { variant: 'icon', ariaLabel: t('next') })));
}
