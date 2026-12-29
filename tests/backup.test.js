import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntry } from '../js/domain/entry.js';
import { makeBackup, parseBackup, merge, toCsv, onThisDay } from '../js/domain/backup.js';

test('backup round trip और गलत file', () => {
  const e = createEntry(); e.blocks[0].text = 'नमस्ते';
  assert.deepEqual(parseBackup(makeBackup([e], [], {})).entries, [e]);
  assert.throws(() => parseBackup('{"app":"x"}'));
  assert.equal(merge([e], [{ ...e, updatedAt: e.updatedAt + 1, pinned: true }])[0].pinned, true);
});
test('CSV formula सुरक्षा और पिछले साल आज', () => {
  const e = createEntry(Date.parse('2025-12-29T10:00:00+05:30')); e.blocks[0].text = '=1+1';
  assert.match(toCsv([{ entry: e }], () => 'p'), /"'=1\+1"/);
  assert.equal(onThisDay([e], Date.parse('2026-12-29T10:00:00+05:30')).length, 1);
});
