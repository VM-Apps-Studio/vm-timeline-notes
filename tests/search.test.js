import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntry, createBlock } from '../js/domain/entry.js';
import { searchEntries, dateRange } from '../js/domain/search.js';

const at = d => Date.parse(`${d}T12:00:00+05:30`);
const make = (date, text) => { const e = createEntry(at(date)); e.blocks[0].text = text; return e; };
const q = extra => ({ q: 'आम', mode: 'upto', from: '', to: '', sort: 'count', ...extra });

test('ज़्यादा गिनती ऊपर', () => {
  const rows = searchEntries([make('2026-01-01', 'आम आम'), make('2025-01-01', 'आम '.repeat(5))], q());
  assert.deepEqual(rows.map(r => r.count), [5, 2]);
});
test('पुरानी तारीख तक: बाद में जोड़ा text न मिले', () => {
  const e = make('2025-01-01', 'केला');
  const later = createBlock(at('2026-06-01'));
  later.text = 'आम';
  e.blocks.push(later);
  assert.equal(searchEntries([e], q({ from: '2025-12-31' })).length, 0);
  assert.equal(searchEntries([e], q())[0].count, 1);
});
test('leap day और साल की सीमा', () => {
  const [a, b] = dateRange({ mode: 'month', from: '2028-02-10' });
  assert.ok(at('2028-02-29') >= a && at('2028-02-29') <= b && at('2028-03-01') > b);
  const [c, d] = dateRange({ mode: 'range', from: '2027-01-01', to: '2026-12-31' });
  assert.ok(at('2026-12-31') >= c && at('2027-01-01') <= d);
});
