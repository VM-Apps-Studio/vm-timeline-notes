import { t } from '../../i18n/index.js';

export const query = {
  q: '', mode: 'upto', from: '', to: '', sort: 'count', color: '', all: false,
  minWords: 0, minSections: 1
};
export const isSearching = () => Boolean(
  query.q.trim() || query.from || query.color || query.minWords > 0 || query.minSections > 1
);
const $ = id => document.getElementById(id);

let notifyChange = () => {};
let scopeMaxWords = 0;
let scopeMaxSections = 1;
let rafId = 0;

export function formatCompact(n) {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(n));
}

// Dynamic slider scale: exact 1:1 when maxWords <= 20, gentle quadratic curve above that
function sliderToWords(pos, maxW) {
  const p = Number(pos) || 0;
  if (p <= 0 || maxW <= 0) return 0;
  if (maxW <= 20) return Math.min(maxW, Math.round(p));
  if (maxW <= 100) return Math.max(1, Math.round((p / 100) * maxW));
  const val = Math.round(((p / 100) ** 2) * maxW);
  if (val >= 1000) return Math.min(maxW, Math.round(val / 50) * 50);
  if (val >= 100) return Math.min(maxW, Math.round(val / 10) * 10);
  return Math.max(1, val);
}
function wordsToSlider(words, maxW) {
  if (!words || maxW <= 0) return 0;
  const clamped = Math.min(words, maxW);
  if (maxW <= 20) return Math.round(clamped);
  if (maxW <= 100) return Math.round((clamped / maxW) * 100);
  return Math.min(100, Math.round(Math.sqrt(clamped / maxW) * 100));
}
function showBubble(rangeEl, bubbleEl, text) {
  if (!rangeEl || !bubbleEl) return;
  const min = Number(rangeEl.min) || 0;
  const max = Number(rangeEl.max) || 100;
  const val = Number(rangeEl.value) || 0;
  const pct = max > min ? (val - min) / (max - min) : 0;
  const clamped = Math.min(92, Math.max(8, pct * 100));
  bubbleEl.textContent = text;
  bubbleEl.style.left = `${clamped}%`;
  bubbleEl.hidden = false;
}
function hideBubble(bubbleEl) {
  if (bubbleEl) bubbleEl.hidden = true;
}

export function syncDynamicSliders({ maxWords = 0, maxSections = 1 } = {}) {
  scopeMaxWords = Math.max(0, maxWords);
  scopeMaxSections = Math.max(1, maxSections);

  if (query.minWords > scopeMaxWords) query.minWords = scopeMaxWords;
  if (query.minSections > scopeMaxSections) query.minSections = scopeMaxSections;

  const wrap = $('rangeSliders');
  const wRow = $('wordSliderRow');
  const sRow = $('secSliderRow');
  const showW = scopeMaxWords > 0;
  const showS = scopeMaxSections > 1;
  if (wrap) wrap.hidden = !showW && !showS;

  if (wRow) {
    wRow.hidden = !showW;
    if (showW) {
      const range = $('minWordsRange');
      const valEl = $('wordSliderVal');
      const maxLbl = $('wordMaxLbl');
      if (range) {
        range.max = scopeMaxWords <= 20 ? String(scopeMaxWords) : '100';
        range.value = String(wordsToSlider(query.minWords, scopeMaxWords));
      }
      if (valEl) valEl.textContent = query.minWords > 0 ? `≥ ${formatCompact(query.minWords)}w` : t('allShort');
      if (maxLbl) maxLbl.textContent = `${formatCompact(scopeMaxWords)}w`;
    }
  }

  if (sRow) {
    sRow.hidden = !showS;
    if (showS) {
      const range = $('minSecRange');
      const valEl = $('secSliderVal');
      const maxLbl = $('secMaxLbl');
      if (range) {
        range.max = String(scopeMaxSections);
        range.value = String(query.minSections);
      }
      if (valEl) valEl.textContent = query.minSections > 1 ? `≥ §${query.minSections}` : t('allShort');
      if (maxLbl) maxLbl.textContent = `§${scopeMaxSections}`;
    }
  }
}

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
  const hasFilter = Boolean(query.from || query.color || query.all || query.minWords > 0 || query.minSections > 1);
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
  syncDynamicSliders({ maxWords: scopeMaxWords, maxSections: scopeMaxSections });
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
  const scheduleRange = patch => {
    Object.assign(query, patch);
    syncVisuals();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      onChange();
    });
  };
  notifyChange = change;

  $('all').onchange = e => change({ all: e.target.checked });
  for (const key of ['q', 'mode', 'from', 'to', 'color']) $(key).oninput = e => change({ [key]: e.target.value });

  const wRange = $('minWordsRange');
  const wBubble = $('wordBubble');
  wRange?.addEventListener('input', e => {
    const val = sliderToWords(e.target.value, scopeMaxWords);
    const label = val > 0 ? `≥ ${formatCompact(val)}w` : t('allShort');
    const valEl = $('wordSliderVal');
    if (valEl) valEl.textContent = label;
    showBubble(wRange, wBubble, label);
    scheduleRange({ minWords: val });
  });
  for (const ev of ['pointerup', 'pointercancel', 'change', 'blur']) {
    wRange?.addEventListener(ev, () => setTimeout(() => hideBubble(wBubble), 320));
  }

  const sRange = $('minSecRange');
  const sBubble = $('secBubble');
  sRange?.addEventListener('input', e => {
    const val = Math.max(1, Number(e.target.value) || 1);
    const label = val > 1 ? `≥ §${val}` : t('allShort');
    const valEl = $('secSliderVal');
    if (valEl) valEl.textContent = label;
    showBubble(sRange, sBubble, label);
    scheduleRange({ minSections: val });
  });
  for (const ev of ['pointerup', 'pointercancel', 'change', 'blur']) {
    sRange?.addEventListener(ev, () => setTimeout(() => hideBubble(sBubble), 320));
  }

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
      const wr = $('minWordsRange'); if (wr) wr.value = '0';
      const sr = $('minSecRange'); if (sr) sr.value = '1';
      closeFilters();
      change({ q: '', from: '', to: '', color: '', all: false, minWords: 0, minSections: 1 });
    }
  };
}
