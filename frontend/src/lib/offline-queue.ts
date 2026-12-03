// Orders waiting on the phone until the network returns. Pure functions over a Storage-like object,
// so they can be tested without a browser. The same request id is used for every retry of one order,
// and the database refuses to place that order twice.

export const QUEUE_KEY = 'spazalink-order-queue-v1';
export const QUEUE_EVENT = 'spazalink-queue-changed';
export const MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const MAX_ATTEMPTS = 10;

export type QueuedOrder = {
  requestId: string;
  shopId: string;
  shopName: string;
  items: Array<{ product_id: string; quantity: number }>;
  buyerNote: string;
  createdAt: number;
  attempts: number;
  status: 'waiting' | 'failed';
  message?: string;
};

export type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseQueue(raw: string | null): QueuedOrder[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((o): o is QueuedOrder =>
      Boolean(o) && typeof o === 'object' &&
      typeof o.requestId === 'string' && UUID.test(o.requestId) &&
      typeof o.shopId === 'string' && UUID.test(o.shopId) &&
      typeof o.shopName === 'string' && typeof o.buyerNote === 'string' &&
      Number.isFinite(o.createdAt) && Number.isInteger(o.attempts) &&
      (o.status === 'waiting' || o.status === 'failed') &&
      Array.isArray(o.items) && o.items.length > 0 &&
      o.items.every((i: { product_id?: unknown; quantity?: unknown }) =>
        typeof i.product_id === 'string' && UUID.test(i.product_id) &&
        Number.isInteger(i.quantity) && (i.quantity as number) >= 1 && (i.quantity as number) <= 100),
    );
  } catch {
    return [];
  }
}

export function loadQueue(storage: StorageLike): QueuedOrder[] {
  try { return parseQueue(storage.getItem(QUEUE_KEY)); } catch { return []; }
}

export function saveQueue(storage: StorageLike, queue: QueuedOrder[]): boolean {
  try { storage.setItem(QUEUE_KEY, JSON.stringify(queue)); return true; } catch { return false; }
}

/** Add an order. The same request id is never queued twice. Returns false if the phone could not store it. */
export function enqueue(storage: StorageLike, order: Omit<QueuedOrder, 'attempts' | 'status'>): boolean {
  const queue = loadQueue(storage);
  if (queue.some(o => o.requestId === order.requestId)) return true;
  return saveQueue(storage, [...queue, { ...order, attempts: 0, status: 'waiting' }]);
}

export function removeOrder(storage: StorageLike, requestId: string): void {
  saveQueue(storage, loadQueue(storage).filter(o => o.requestId !== requestId));
}

function update(storage: StorageLike, requestId: string, change: (o: QueuedOrder) => QueuedOrder): void {
  saveQueue(storage, loadQueue(storage).map(o => (o.requestId === requestId ? change(o) : o)));
}

export function markFailed(storage: StorageLike, requestId: string, message: string): void {
  update(storage, requestId, o => ({ ...o, status: 'failed', message }));
}

export function countAttempt(storage: StorageLike, requestId: string): void {
  update(storage, requestId, o => ({ ...o, attempts: o.attempts + 1 }));
}

/** Orders that may be sent now. Old or over-tried orders are moved to "failed" so the buyer is told. */
export function dueOrders(storage: StorageLike, now: number): QueuedOrder[] {
  for (const order of loadQueue(storage)) {
    if (order.status !== 'waiting') continue;
    if (now - order.createdAt > MAX_AGE_MS) markFailed(storage, order.requestId, 'This order waited more than a day, so it was not sent. Please order again.');
    else if (order.attempts >= MAX_ATTEMPTS) markFailed(storage, order.requestId, 'We tried many times but could not send this order. Please order again when the network is better.');
  }
  return loadQueue(storage).filter(o => o.status === 'waiting');
}

/** True when a failed call looks like a dropped network, so the order should wait, not be lost. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  const text = error instanceof Error ? error.message : String(error ?? '');
  return /failed to fetch|network|load failed|fetch failed|timed? ?out|offline/i.test(text);
}
