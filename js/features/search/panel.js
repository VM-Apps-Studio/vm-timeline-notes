import { t } from '../../i18n/index.js';

export const query = { q: '', mode: 'upto', from: '', to: '', sort: 'count', color: '', all: false };
export const isSearching = () => Boolean(query.q.trim() || query.from || query.color);
const $ = id => document.getElementById(id);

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
}
export function bindPanel(onChange) {
  let position = 0;
  const change = patch => {
    const was = isSearching();
    if (!was) position = scrollY;
    Object.assign(query, patch);
    $('to').hidden = query.mode !== 'range';
    $('filterBtn').classList.toggle('on', Boolean(query.from));
    labelPanel();
    Promise.resolve(onChange()).then(() => { if (was && !isSearching()) scrollTo(0, position); });
  };
  $('all').onchange = e => change({ all: e.target.checked });
  for (const key of ['q', 'mode', 'from', 'to', 'color']) $(key).oninput = e => change({ [key]: e.target.value });
  return {
    filter: () => { $('filters').hidden = !$('filters').hidden; },
    sort: () => change({ sort: query.sort === 'count' ? 'date' : 'count' }),
    clear: () => {
      $('q').value = $('from').value = $('to').value = $('color').value = '';
      $('all').checked = false;
      $('filters').hidden = true;
      change({ q: '', from: '', to: '', color: '', all: false });
    }
  };
}
