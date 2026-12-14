'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { Order } from '@/types';
import { dailyRevenue } from '@/lib/revenue';
import { Card, CardHeader, btn, formatMoney, formatTotals } from './ui';

const longDay = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** Month view: one bar per day, with the detail of the day touched or hovered. */
export const MonthlyRevenue: React.FC<{ orders: Order[]; now: Date }> = ({ orders, now }) => {
  const [monthsBack, setMonthsBack] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const month = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const days = dailyRevenue(orders, month);
  const activeDays = days.filter((d) => d.orders > 0);
  const total = {
    cdf: days.reduce((s, d) => s + d.cdf, 0),
    usd: days.reduce((s, d) => s + d.usd, 0),
  };
  const orderCount = days.reduce((s, d) => s + d.orders, 0);
  const best = days.reduce((a, b) => (b.cdf > a.cdf ? b : a));
  const max = best.cdf || 1;
  const selected = days[picked ?? (monthsBack === 0 ? now.getDate() - 1 : best.date.getDate() - 1)];

  const goTo = (back: number) => {
    setMonthsBack(back);
    setPicked(null);
  };

  const stats = [
    { label: 'Total du mois', value: formatTotals(total), sub: `${orderCount} commande${orderCount > 1 ? 's' : ''}` },
    {
      label: 'Moyenne par jour',
      value: formatMoney(activeDays.length ? total.cdf / activeDays.length : 0),
      sub: `sur ${activeDays.length} jour${activeDays.length > 1 ? 's' : ''} avec commandes`,
    },
    { label: 'Meilleur jour', value: formatMoney(best.cdf), sub: best.cdf > 0 ? longDay(best.date) : '—' },
  ];

  return (
    <Card className="mb-6">
      <CardHeader
        title="Évolution du mois"
        description="Chiffre d’affaires jour par jour. Touchez une barre pour voir le détail."
        icon={<TrendingUp className="w-4 h-4" />}
      />

      <div className="p-5">
        <div className="flex items-center gap-1 -ml-3 mb-4">
          <button onClick={() => goTo(monthsBack + 1)} className={btn.ghost} aria-label="Mois précédent">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[110px] text-center text-sm font-semibold text-slate-900 capitalize" aria-live="polite">
            {month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={() => goTo(monthsBack - 1)}
            disabled={monthsBack === 0}
            className={`${btn.ghost} disabled:opacity-30`}
            aria-label="Mois suivant"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-xs text-slate-500">{s.label}</dt>
              <dd className="text-xl font-bold text-slate-900">{s.value}</dd>
              <dd className="text-xs text-slate-500">{s.sub}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 text-sm text-slate-600">
          <span className="font-semibold text-slate-900 capitalize">{longDay(selected.date)}</span> :{' '}
          <span className="font-semibold text-slate-900">{formatTotals(selected)}</span> · {selected.orders} commande
          {selected.orders > 1 ? 's' : ''}
        </p>

        {/* Same data in the table below for screen readers and keyboard */}
        <div className="mt-7" aria-hidden="true">
          <div className="relative h-44 border-b border-slate-300">
            <div className="absolute inset-x-0 top-0 border-t border-slate-100" />
            <div className="absolute inset-x-0 top-1/2 border-t border-slate-100" />
            <div className="absolute inset-0 flex">
              {days.map((d, i) => (
                <div
                  key={i}
                  onMouseEnter={() => setPicked(i)}
                  onClick={() => setPicked(i)}
                  className="flex-1 h-full px-px flex items-end justify-center cursor-pointer"
                >
                  <div
                    className={`w-full max-w-[24px] rounded-t bg-[#E85D04] transition-opacity ${
                      d === selected ? '' : 'opacity-60'
                    }`}
                    style={{ height: `${(d.cdf / max) * 100}%`, minHeight: d.cdf > 0 ? 2 : 0 }}
                  />
                </div>
              ))}
            </div>
            {best.cdf > 0 && (
              <span className="absolute left-0 -top-4 text-[10px] text-slate-500 pointer-events-none">{formatMoney(max)}</span>
            )}
          </div>
          <div className="flex mt-1">
            {days.map((d, i) => (
              <span key={i} className="flex-1 text-center text-[10px] text-slate-500">
                {i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}
              </span>
            ))}
          </div>
        </div>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-[#C2410C]">Voir le tableau jour par jour</summary>
          {activeDays.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Aucune commande ce mois-ci.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-slate-500 border-b border-slate-200">
                    <th className="py-2 pr-4">Jour</th>
                    <th className="py-2 pr-4 text-right">Commandes</th>
                    <th className="py-2 pr-4 text-right">Chiffre d’affaires</th>
                    <th className="py-2 text-right">Panier moyen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeDays.map((d) => (
                    <tr key={d.date.getDate()}>
                      <td className="py-2 pr-4 text-slate-900 capitalize">{longDay(d.date)}</td>
                      <td className="py-2 pr-4 text-right text-slate-600">{d.orders}</td>
                      <td className="py-2 pr-4 text-right font-semibold text-slate-900">{formatTotals(d)}</td>
                      <td className="py-2 text-right text-slate-600">{formatMoney(d.cdf / d.orders)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      </div>
    </Card>
  );
};
