import type { Order } from '@/types';
import type { MoneyTotals } from '@/lib/money';

export interface DayRevenue extends MoneyTotals {
  date: Date;
  orders: number;
}

/** Served on that calendar day (`updated_at` is when the order was marked served). */
export const servedOn = (o: Order, day: Date) =>
  o.status === 'servie' && new Date(o.updated_at).toDateString() === day.toDateString();

/**
 * One entry per day of `month` (local time of the device), cancelled orders excluded.
 * shortcut: Supabase returns at most 1000 orders (the newest), compute this in SQL before reaching that.
 */
export const dailyRevenue = (orders: Order[], month: Date): DayRevenue[] => {
  const y = month.getFullYear();
  const m = month.getMonth();
  const days: DayRevenue[] = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => ({
    date: new Date(y, m, i + 1),
    orders: 0,
    cdf: 0,
    usd: 0,
  }));
  for (const o of orders) {
    const d = new Date(o.created_at);
    if (o.status === 'annulee' || d.getFullYear() !== y || d.getMonth() !== m) continue;
    const day = days[d.getDate() - 1];
    day.orders += 1;
    day.cdf += o.total || 0;
    day.usd += o.total_usd || 0;
  }
  return days;
};
