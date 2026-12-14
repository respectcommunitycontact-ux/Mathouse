// Run: node --test src/lib/revenue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyRevenue } from './revenue.ts';

const order = (date, total, extra = {}) => ({ created_at: date.toISOString(), total, status: 'servie', ...extra });

test('revenue is split by local day and starts again at midnight', () => {
  const days = dailyRevenue(
    [
      order(new Date(2026, 11, 13, 23, 59), 5000),
      order(new Date(2026, 11, 14, 0, 0), 30000),
      order(new Date(2026, 11, 14, 20, 0), 10000, { total_usd: 10 }),
      order(new Date(2026, 11, 14, 21, 0), 99999, { status: 'annulee' }),
      order(new Date(2026, 10, 14, 12, 0), 77777), // same day, other month
      order(new Date(2025, 11, 14, 12, 0), 88888), // same day, other year
    ],
    new Date(2026, 11, 14)
  );
  assert.equal(days.length, 31);
  assert.deepEqual([days[12].orders, days[12].cdf], [1, 5000]);
  assert.deepEqual([days[13].orders, days[13].cdf, days[13].usd], [2, 40000, 10]);
  assert.equal(days[14].orders, 0);
});

test('february has the right number of days', () => {
  assert.equal(dailyRevenue([], new Date(2027, 1, 1)).length, 28);
  assert.equal(dailyRevenue([], new Date(2028, 1, 1)).length, 29);
});
