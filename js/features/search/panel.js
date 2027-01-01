import { t } from '../../i18n/index.js';

export const query = { q: '', mode: 'upto', from: '', to: '', sort: 'count', color: '', all: false };
export const isSearching = () => Boolean(query.q.trim() || query.from || query.color);
const $ = id => document.getElementById(id);

let notifyChange = () => {};

export function isFiltersOpen() {
  const el = $('filters');
  return Boolean(el && !el.hidden);
}

export function positionFilters() {
  const bar = $('topBar');
  const card = $('filters');
  if (!bar || !card) return;
  const bottom = Math.max(0, Math.round(bar.getBoundingClientRect().bottom));
  document.documentElement.style.setProperty('--vm-filter-top', `${bottom + 8}px`);
}

export function openFilters() {
  positionFilters();
  $('filters').hidden = false;
  const bd = $('filterBackdrop');
  if (bd) bd.hidden = false;
  $('filterBtn')?.setAttribute('aria-expanded', 'true');
}

export function closeFilters() {
  const card = $('filters');
  if (card) card.hidden = true;
  const bd = $('filterBackdrop');
  if (bd) bd.hidden = true;
  $('filterBtn')?.setAttribute('aria-expanded', 'false');
}

function syncVisuals() {
  const modeSeg = $('modeSeg');
  if (modeSeg) {
    for (const btn of modeSeg.querySelectorAll('[data-mode]')) {
      btn.textContent = t(`${btn.dataset.mode}Short`);
      btn.setAttribute('aria-label', t(btn.dataset.mode));
      btn.classList.toggle('is-active', btn.dataset.mode === query.mode);
    }
  }
  const colorAll = $('colorAllBtn');
  if (colorAll) colorAll.textContent = t('colorAllShort');
  const colorSeg = $('colorSeg');
  if (colorSeg) {
    for (const btn of colorSeg.querySelectorAll('[data-color]')) {
      btn.classList.toggle('is-active', btn.dataset.color === (query.color || ''));
    }
  }
  const dateRow = $('dateRow');
  if (dateRow) dateRow.classList.toggle('is-range', query.mode === 'range');
  const hasQuery = Boolean(query.q.trim());
  const sortBtn = $('sortBtn');
  if (sortBtn) sortBtn.hidden = !hasQuery;
  const hasFilter = Boolean(query.from || query.color || query.all);
  $('filterBtn')?.classList.toggle('has-filter', hasFilter);
  $('clearBtn')?.classList.toggle('is-active', hasFilter || hasQuery);
}

export function labelPanel() {
  $('q').placeholder = t('search');
  $('q').setAttribute('aria-label', t('search'));
  $('filterBtn').setAttribute('aria-label', t('dateFilter'));
  for (const option of $('mode').options) option.textContent = t(option.value);
  $('from').setAttribute('aria-label', t('dateFrom'));
  $('to').setAttribute('aria-label', t('dateTo'));
  $('sortBtn').textContent = t(query.sort === 'count' ? 'byCount' : 'byDate');
  $('clearBtn').textContent = t('clear');
  $('color').setAttribute('aria-label', t('color'));
  $('color').options[0].textContent = t('anyColor');
  $('allLabel').textContent = t('allPages');
  $('hint').textContent = t('hint');
  syncVisuals();
}

export function clearQueryText() {
  const input = $('q');
  if (input) input.value = '';
  if (query.q !== '') notifyChange({ q: '' });
  else syncVisuals();
}

export function bindPanel(onChange) {
  let position = 0;
  const change = patch => {
    const was = isSearching();
    if (!was) position = scrollY;
    Object.assign(query, patch);
    $('to').hidden = query.mode !== 'range';
    labelPanel();
    Promise.resolve(onChange()).then(() => { if (was && !isSearching()) scrollTo(0, position); });
  };
  notifyChange = change;

  $('all').onchange = e => change({ all: e.target.checked });
  for (const key of ['q', 'mode', 'from', 'to', 'color']) $(key).oninput = e => change({ [key]: e.target.value });

  $('modeSeg')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    $('mode').value = btn.dataset.mode;
    change({ mode: btn.dataset.mode });
  });

  $('colorSeg')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-color]');
    if (!btn) return;
    $('color').value = btn.dataset.color;
    change({ color: btn.dataset.color });
  });

  $('filterBackdrop')?.addEventListener('click', () => closeFilters());
  addEventListener('resize', () => { if (isFiltersOpen()) positionFilters(); });

  return {
    filter: () => { if (isFiltersOpen()) closeFilters(); else openFilters(); },
    sort: () => change({ sort: query.sort === 'count' ? 'date' : 'count' }),
    clear: () => {
      $('q').value = $('from').value = $('to').value = $('color').value = '';
      $('all').checked = false;
      closeFilters();
      change({ q: '', from: '', to: '', color: '', all: false });
    }
  };
}
