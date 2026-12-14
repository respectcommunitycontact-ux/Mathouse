'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Clock, Users, Volume2, WifiOff } from 'lucide-react';
import { useKitchenStore } from '@/store/kitchenStore';
import { Order } from '@/types';
import { formatDuration } from '@/lib/duration';
import { isDelivery, placeLabel } from '@/lib/places';
import { enterFullscreen } from '@/lib/pwa';
import { playOrderChime } from '@/lib/sound';

const POPUP_SECONDS = 20;

/** The pop-up must show every dish without scrolling: two columns and smaller text for long orders. */
const popupLayout = (order: Order): React.CSSProperties => {
  const lines = order.items.length + order.items.filter((it) => it.special_instructions).length + (order.notes ? 1 : 0);
  const columns = lines > 5 ? 2 : 1;
  return { columnCount: columns, fontSize: `${Math.min(6, 26 / (Math.ceil(lines / columns) + 0.5))}vmin` };
};

const Dishes: React.FC<{ order: Order; className?: string; style?: React.CSSProperties }> = ({ order, className, style }) => (
  <ul className={className} style={style}>
    {order.items.map((it) => (
      <li key={it.id} className="flex gap-[0.6em] mb-[0.4em] leading-tight break-inside-avoid">
        <span className="font-extrabold text-[#FAA307] shrink-0">{it.quantity}×</span>
        <span className="font-semibold text-white min-w-0">
          {it.item_name}
          {it.special_instructions && (
            <span className="block text-[0.75em] font-bold text-amber-300">→ {it.special_instructions}</span>
          )}
        </span>
      </li>
    ))}
    {order.notes && (
      <li className="flex gap-[0.6em] break-inside-avoid rounded-lg bg-amber-400 text-slate-950 font-bold px-[0.6em] py-[0.3em]">
        <AlertTriangle className="w-[1em] h-[1em] mt-[0.15em] shrink-0" />
        {order.notes}
      </li>
    )}
  </ul>
);

/** Kitchen TV (HDMI): orders to prepare, readable from afar, with a full-screen pop-up for each new one. */
export default function KitchenScreenPage() {
  const { orders, isLoading, fetchOrders, initRealtime } = useKitchenStore();
  const [now, setNow] = useState(() => Date.now());
  const [started, setStarted] = useState(false);
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<string[]>([]);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    setNow(Date.now()); // the pre-built page carries the time it was built at
    const unsubscribe = initRealtime();
    const clock = setInterval(() => setNow(Date.now()), 30000);
    // Nobody touches this screen: catch up by itself on orders missed during a connection loss
    const catchUp = setInterval(fetchOrders, 5 * 60000);
    const onConnection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) fetchOrders();
    };
    window.addEventListener('online', onConnection);
    window.addEventListener('offline', onConnection);
    return () => {
      unsubscribe();
      clearInterval(clock);
      clearInterval(catchUp);
      window.removeEventListener('online', onConnection);
      window.removeEventListener('offline', onConnection);
    };
  }, [initRealtime, fetchOrders]);

  // Keep the TV awake (the browser drops the lock whenever the tab is hidden)
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch {
        /* refused by the device: its own sleep settings apply */
      }
    };
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      document.removeEventListener('visibilitychange', keepAwake);
      lock?.release();
    };
  }, []);

  // Orders already there when the screen opens do not pop up
  useEffect(() => {
    if (!seen.current) {
      if (!isLoading) seen.current = new Set(orders.map((o) => o.id));
      return;
    }
    const fresh = orders.map((o) => o.id).filter((id) => !seen.current!.has(id));
    if (fresh.length === 0) return;
    fresh.forEach((id) => seen.current!.add(id));
    setQueue((q) => [...q, ...fresh.reverse()]); // orders come newest first
  }, [orders, isLoading]);

  const toPrepare = orders
    .filter((o) => o.status !== 'servie' && o.status !== 'annulee')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const popup = queue.map((id) => toPrepare.find((o) => o.id === id)).find(Boolean);
  const popupId = popup?.id;
  const closePopup = () => setQueue((q) => q.slice(q.indexOf(popupId!) + 1));

  useEffect(() => {
    if (!popupId) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(q.indexOf(popupId) + 1)), POPUP_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [popupId]);

  const start = () => {
    enterFullscreen();
    playOrderChime();
    setStarted(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0E14] text-white flex flex-col">
      <header className="shrink-0 px-8 py-4 flex items-center justify-between gap-6 border-b border-white/10">
        <h1 className="text-3xl font-bold">
          Cuisine <span className="text-[#FAA307]">· {toPrepare.length} à préparer</span>
        </h1>
        <div className="flex items-center gap-6">
          {!started && (
            <button
              onClick={start}
              className="inline-flex items-center gap-2 px-5 h-12 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-lg font-bold"
            >
              <Volume2 className="w-5 h-5" />
              Activer le son et le plein écran
            </button>
          )}
          <span className="text-3xl font-bold tabular-nums" suppressHydrationWarning>
            {new Date(now).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </header>

      {!online && (
        <p role="alert" className="shrink-0 px-8 py-3 bg-rose-600 text-2xl font-bold flex items-center gap-3">
          <WifiOff className="w-7 h-7" />
          Connexion perdue : les nouvelles commandes n’arrivent plus.
        </p>
      )}

      <main className="flex-1 min-h-0 overflow-y-auto p-6">
        {toPrepare.length === 0 ? (
          <p className="h-full flex items-center justify-center text-4xl font-semibold text-slate-500">
            {isLoading ? 'Chargement…' : 'Rien à préparer'}
          </p>
        ) : (
          <div className="grid gap-5 items-start grid-cols-[repeat(auto-fill,minmax(340px,1fr))]">
            {toPrepare.map((o) => {
              const wait = Math.max(0, Math.floor((now - new Date(o.created_at).getTime()) / 60000));
              return (
                <article
                  key={o.id}
                  className={`rounded-2xl bg-[#141A26] border-4 p-5 ${
                    wait > 20 ? 'border-rose-500' : wait > 10 ? 'border-amber-400' : 'border-white/15'
                  }`}
                >
                  <h2 className="text-4xl font-extrabold leading-none">{placeLabel(o.table_number)}</h2>
                  <div className="mt-2 mb-4 flex items-center justify-between gap-3 text-xl">
                    <span className="text-slate-400">{o.order_number}</span>
                    <span className="font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Clock className="w-5 h-5" />
                      {formatDuration(wait)}
                    </span>
                  </div>
                  <Dishes order={o} className="text-2xl" />
                </article>
              );
            })}
          </div>
        )}
      </main>

      {popup && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="new-order-title"
          className="absolute inset-0 z-10 bg-[#0B0E14] border-[16px] border-[#E85D04] p-[4vmin] flex flex-col animate-fade-in"
        >
          <p className="text-[4vmin] font-bold text-[#FAA307]">Nouvelle commande · {popup.order_number}</p>
          <h2 id="new-order-title" className="text-[13vmin] font-extrabold leading-none mt-[1vmin]">
            {placeLabel(popup.table_number)}
          </h2>
          <p className="mt-[1.5vmin] text-[3.5vmin] text-slate-300 flex items-center gap-[1.5vmin]">
            <Users className="w-[1em] h-[1em]" />
            {popup.people_count} pers.{isDelivery(popup.table_number) && ' · À livrer'}
          </p>
          <div className="flex-1 min-h-0 overflow-y-auto mt-[3vmin]">
            <Dishes order={popup} className="gap-[4vmin]" style={popupLayout(popup)} />
          </div>
          <button
            autoFocus
            onClick={closePopup}
            className="self-end mt-[2vmin] px-[5vmin] py-[1.8vmin] rounded-2xl bg-[#C2410C] hover:bg-[#9A3412] text-[4vmin] font-bold"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
