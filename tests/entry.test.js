import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntry, headingOf, isEmpty, formatParts } from '../js/domain/entry.js';

test('heading पहले शब्दों से, custom हो तो वही', () => {
  const e = createEntry();
  assert.equal(isEmpty(e), true);
  e.blocks[0].text = '\nएक दो तीन चार पाँच छह सात\nआगे';
  assert.equal(headingOf(e), 'एक दो तीन चार पाँच छह');
  e.customTitle = 'मेरा शीर्षक';
  assert.equal(headingOf(e), 'मेरा शीर्षक');
});
test('तारीख India के समय से', () => {
  assert.equal(formatParts(Date.UTC(2026, 11, 31, 20, 0)).date, '01/01/2027');
});

import { addEvent, pruneBlocks, createBlock } from '../js/domain/entry.js';
test('access log: 5 मिनट में merge, अधिकतम 5', () => {
  const e = createEntry(0);
  addEvent(e, 'open', 0); addEvent(e, 'open', 60000);
  assert.equal(e.log.length, 1);
  for (let i = 1; i <= 8; i++) addEvent(e, 'open', i * 600000);
  assert.equal(e.log.length, 5);
});
test('खाली हिस्से हटते हैं', () => {
  const e = createEntry();
  e.blocks[0].text = 'क';
  e.blocks.push(createBlock());
  pruneBlocks(e);
  assert.equal(e.blocks.length, 1);
});
