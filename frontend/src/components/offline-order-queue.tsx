'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { placeCashOrder } from '@/app/actions/orders';
import {
  QUEUE_EVENT, QUEUE_KEY, countAttempt, dueOrders, isNetworkError, markFailed, parseQueue, removeOrder, type QueuedOrder,
} from '@/lib/offline-queue';

const RETRY_EVERY_MS = 30_000;
let sending = false;

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(QUEUE_EVENT, onChange);
  return () => { window.removeEventListener('storage', onChange); window.removeEventListener(QUEUE_EVENT, onChange); };
}
function snapshot(): string | null {
  try { return window.localStorage.getItem(QUEUE_KEY); } catch { return null; }
}
const serverSnapshot = () => null;
const changed = () => window.dispatchEvent(new Event(QUEUE_EVENT));

/** Sends orders that were saved on the phone while the network was down, and tells the buyer what is happening. */
export function OfflineOrderQueue() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const queue: QueuedOrder[] = useMemo(() => parseQueue(raw), [raw]);

  const flush = useCallback(async () => {
    if (sending || !navigator.onLine) return;
    sending = true;
    try {
      for (const order of dueOrders(window.localStorage, Date.now())) {
        countAttempt(window.localStorage, order.requestId);
        const form = new FormData();
        form.set('requestId', order.requestId);
        form.set('shopId', order.shopId);
        form.set('fulfillment', 'collection');
        form.set('buyerNote', order.buyerNote);
        form.set('items', JSON.stringify(order.items));
        try {
          const result = await placeCashOrder(form);
          if (result.ok) removeOrder(window.localStorage, order.requestId);
          else if (!result.retryable) markFailed(window.localStorage, order.requestId, result.message);
          // A retryable answer (signed out) keeps the order waiting.
          changed();
        } catch (error) {
          if (isNetworkError(error)) break; // still offline: keep everything and try later
          markFailed(window.localStorage, order.requestId, 'We could not send this order. Please order again.');
          changed();
        }
      }
    } finally {
      sending = false;
    }
  }, []);

  useEffect(() => {
    // The first check runs on the next tick, so it never blocks the page from drawing.
    const first = window.setTimeout(() => { void flush(); }, 0);
    const timer = window.setInterval(() => { void flush(); }, RETRY_EVERY_MS);
    window.addEventListener('online', flush);
    window.addEventListener(QUEUE_EVENT, flush);
    return () => { window.clearTimeout(first); window.clearInterval(timer); window.removeEventListener('online', flush); window.removeEventListener(QUEUE_EVENT, flush); };
  }, [flush]);

  if (queue.length === 0) return null;
  const waiting = queue.filter(order => order.status === 'waiting');
  const failed = queue.filter(order => order.status === 'failed');

  return (
    <div className="notice" role="status" aria-live="polite">
      {waiting.length > 0 && <p><strong>{waiting.length === 1 ? '1 order is' : `${waiting.length} orders are`} saved on this phone.</strong> {waiting.length === 1 ? 'It' : 'They'} will be sent when the network returns. Do not order again. Your seller has not seen {waiting.length === 1 ? 'it' : 'them'} yet.</p>}
      {waiting.map(order => (
        <p key={order.requestId} className="muted-small">{order.shopName}: {order.items.reduce((n, i) => n + i.quantity, 0)} items{' '}
          <button className="text-button" type="button" onClick={() => { removeOrder(window.localStorage, order.requestId); changed(); }}>Cancel this order</button></p>
      ))}
      {failed.map(order => (
        <p key={order.requestId} role="alert"><strong>{order.shopName}:</strong> {order.message ?? 'This order was not sent.'}{' '}
          <button className="text-button" type="button" onClick={() => { removeOrder(window.localStorage, order.requestId); changed(); }}>Dismiss</button>{' '}
          <Link href="/marketplace" className="text-link">Back to shops</Link></p>
      ))}
    </div>
  );
}
