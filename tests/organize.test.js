import test from 'node:test';
import assert from 'node:assert/strict';
import { isExpired, parseTags, nearest } from '../js/domain/organize.js';

test('Trash 30 दिन, tags और नज़दीकी तारीख', () => {
  const day = 86400000;
  assert.equal(isExpired({ deletedAt: 1 }, 31 * day), true);
  assert.equal(isExpired({ deletedAt: day }, 2 * day), false);
  assert.equal(isExpired({ deletedAt: null }, 99 * day), false);
  assert.deepEqual(parseTags('घर, सेहत,#घर,'), ['घर', 'सेहत']);
  assert.equal(nearest([{ createdAt: 1 }, { createdAt: 10 }], 8).createdAt, 10);
});
