import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ping } from '../index.js';

test('ping returns pong', () => {
  assert.equal(ping(), 'pong');
});
