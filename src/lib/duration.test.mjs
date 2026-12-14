// Run: node --test src/lib/duration.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration } from './duration.ts';

test('durations switch to hours, then to days', () => {
  const cases = { 0: '0 min', 59: '59 min', 60: '1 h 00', 1439: '23 h 59', 1440: '1 j', 5697: '3 j 22 h', 39125: '27 j 4 h' };
  for (const [min, text] of Object.entries(cases)) assert.equal(formatDuration(Number(min)), text);
});
