import { t } from '../../i18n/index.js';

export const query = {
  q: '', mode: 'upto', from: '', to: '', sort: 'count', color: '', all: false,
  minWords: 0, minSections: 1
};
export const isSearching = () => Boolean(
  query.q.trim() || query.from || query.color || query.minWords > 0 || query.minSections > 1
);
const $ = id => document.getElementById(id);

const ITEM_H = 34;
let notifyChange = () => {};
let wordValues = [0];
let secValues = [1];
let lastWordKey = '';
let lastSecKey = '';

export function formatCompact(n) {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(n));
}

function buildWheel(colEl, values, selectedVal, formatLabel, onPick) {
  if (!colEl) return;
  const items = values.map((val, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `vm-wheel-item${val === selectedVal ? ' is-selected' : ''}`;
    btn.dataset.val = String(val);
    btn.dataset.idx = String(idx);
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(val === selectedVal));
    btn.textContent = formatLabel(val);
    btn.onclick = () => {
      colEl.scrollTo({ top: idx * ITEM_H, behavior: 'smooth' });
      onPick(val);
    };
    return btn;
  });
  colEl.replaceChildren(...items);
  const activeIdx = Math.max(0, values.indexOf(selectedVal));
  requestAnimationFrame(() => { colEl.scrollTop = activeIdx * ITEM_H; });
}

function markWheelSelected(colEl, selectedVal) {
  if (!colEl) return;
  for (const btn of colEl.querySelectorAll('.vm-wheel-item')) {
    const hit = Number(btn.dataset.val) === selectedVal;
    btn.classList.toggle('is-selected', hit);
    btn.setAttribute('aria-selected', String(hit));
  }
}

export function syncDynamicSliders({ uniqueWords = [], uniqueSections = [] } = {}) {
  const nextWords = [0, ...uniqueWords.filter(n => n > 0)];
  const nextSecs = [1, ...uniqueSections.filter(n => n > 1)];
  const showW = nextWords.length > 1;
  const showS = nextSecs.length > 1;

  if (query.minWords > 0 && !nextWords.includes(query.minWords)) query.minWords = 0;
  if (query.minSections > 1 && !nextSecs.includes(query.minSections)) query.minSections = 1;

  const wrap = $('rangeWheels');
  const wGroup = $('wordWheelGroup');
  const sGroup = $('secWheelGroup');
  if (wrap) wrap.hidden = !showW && !showS;
  if (wGroup) wGroup.hidden = !showW;
  if (sGroup) sGroup.hidden = !showS;

  const wKey = nextWords.join(',');
  if (showW && wKey !== lastWordKey) {
    lastWordKey = wKey;
    wordValues = nextWords;
    buildWheel($('wordWheel'), wordValues, query.minWords,
      v => (v === 0 ? t('allShort') : `${formatCompact(v)}w`),
      v => {
        if (query.minWords === v) return;
        markWheelSelected($('wordWheel'), v);
        notifyChange({ minWords: v });
      });
  } else if (showW) {
    markWheelSelected($('wordWheel'), query.minWords);
  }

  const sKey = nextSecs.join(',');
  if (showS && sKey !== lastSecKey) {
    lastSecKey = sKey;
    secValues = nextSecs;
    buildWheel($('secWheel'), secValues, query.minSections,
      v => (v <= 1 ? t('allShort') : `§${v}`),
      v => {
        if (query.minSections === v) return;
        markWheelSelected($('secWheel'), v);
        notifyChange({ minSections: v });
      });
  } else if (showS) {
    markWheelSelected($('secWheel'), query.minSections);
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
  // Snap active wheels cleanly when opened
  requestAnimationFrame(() => {
    const wCol = $('wordWheel');
    const sCol = $('secWheel');
    if (wCol) wCol.scrollTop = Math.max(0, wordValues.indexOf(query.minWords)) * ITEM_H;
    if (sCol) sCol.scrollTop = Math.max(0, secValues.indexOf(query.minSections)) * ITEM_H;
  });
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
  syncVisuals();
}

export function clearQueryText() {
  const input = $('q');
  if (input) input.value = '';
  if (query.q !== '') notifyChange({ q: '' });
  else syncVisuals();
}

function bindWheelScroll(colEl, getValues, getCurrent, applyVal) {
  if (!colEl) return;
  let timer = 0;
  colEl.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const vals = getValues();
      const idx = Math.max(0, Math.min(vals.length - 1, Math.round(colEl.scrollTop / ITEM_H)));
      const next = vals[idx];
      if (next !== undefined && next !== getCurrent()) {
        markWheelSelected(colEl, next);
        applyVal(next);
      }
    }, 90);
  }, { passive: true });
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

  bindWheelScroll($('wordWheel'), () => wordValues, () => query.minWords, v => change({ minWords: v }));
  bindWheelScroll($('secWheel'), () => secValues, () => query.minSections, v => change({ minSections: v }));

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
      const wCol = $('wordWheel'); if (wCol) wCol.scrollTop = 0;
      const sCol = $('secWheel'); if (sCol) sCol.scrollTop = 0;
      closeFilters();
      change({ q: '', from: '', to: '', color: '', all: false, minWords: 0, minSections: 1 });
    }
  };
}
