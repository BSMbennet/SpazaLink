import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUEUE_KEY, MAX_AGE_MS, MAX_ATTEMPTS, enqueue, loadQueue, removeOrder, markFailed, countAttempt, dueOrders, isNetworkError, parseQueue,
} from '../src/lib/offline-queue.ts';

const memory = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }; };
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const SHOP = '33333333-3333-4333-8333-333333333333';
const PRODUCT = '44444444-4444-4444-8444-444444444444';
const order = (requestId, createdAt = 1_000) => ({ requestId, shopId: SHOP, shopName: 'Mama Joy', buyerNote: '', createdAt, items: [{ product_id: PRODUCT, quantity: 2 }] });

test('an order is kept and the same request id is never queued twice', () => {
  const s = memory();
  assert.equal(enqueue(s, order(A)), true);
  assert.equal(enqueue(s, order(A)), true);
  enqueue(s, order(B));
  assert.deepEqual(loadQueue(s).map(o => o.requestId), [A, B]);
});

test('storage that is full or blocked reports failure instead of losing the order silently', () => {
  const broken = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.equal(enqueue(broken, order(A)), false);
});

test('a sent order is removed from the queue', () => {
  const s = memory();
  enqueue(s, order(A)); enqueue(s, order(B));
  removeOrder(s, A);
  assert.deepEqual(loadQueue(s).map(o => o.requestId), [B]);
});

test('orders older than a day or tried too often are marked failed and not sent', () => {
  const s = memory();
  enqueue(s, order(A, 0));
  enqueue(s, order(B, MAX_AGE_MS));
  const due = dueOrders(s, MAX_AGE_MS + 1);
  assert.deepEqual(due.map(o => o.requestId), [B]);
  assert.equal(loadQueue(s).find(o => o.requestId === A).status, 'failed');
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) countAttempt(s, B);
  assert.deepEqual(dueOrders(s, MAX_AGE_MS + 1), []);
  assert.match(loadQueue(s).find(o => o.requestId === B).message, /could not send/);
});

test('a failed order keeps its message and is not retried', () => {
  const s = memory();
  enqueue(s, order(A));
  markFailed(s, A, 'Some items have just sold out.');
  assert.deepEqual(dueOrders(s, 2_000), []);
  assert.equal(loadQueue(s)[0].message, 'Some items have just sold out.');
});

test('damaged or tampered queue data is ignored, not trusted', () => {
  assert.deepEqual(parseQueue('not json'), []);
  assert.deepEqual(parseQueue('{"a":1}'), []);
  const bad = [{ ...order(A), requestId: 'nope' }, { ...order(B), items: [{ product_id: 'x', quantity: 1 }] }, { ...order(B), items: [{ product_id: PRODUCT, quantity: 0 }] }, { ...order(B), status: 'waiting', attempts: 0 }];
  assert.deepEqual(parseQueue(JSON.stringify(bad)).map(o => o.requestId), [B]);
  const s = memory(); s.setItem(QUEUE_KEY, 'garbage');
  assert.deepEqual(loadQueue(s), []);
});

test('dropped-network errors are recognised, ordinary errors are not', () => {
  assert.equal(isNetworkError(new TypeError('Failed to fetch')), true);
  assert.equal(isNetworkError(new Error('Network request failed')), true);
  assert.equal(isNetworkError(new Error('INSUFFICIENT_STOCK')), false);
});

test('database makes a retried order idempotent and still uses the stock-safe order function', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20261203192000_idempotent_cash_order.sql', import.meta.url), 'utf8');
  assert.match(sql, /create unique index[^;]*\(buyer_id, client_request_id\)/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /private\.create_cash_order\(p_shop_id/);
  assert.match(sql, /'repeated', true/);
  assert.match(sql, /revoke all on function public\.create_cash_order_once[^;]*from public, anon/);
});

test('server action sends the request id to the idempotent function and does not notify twice', () => {
  const action = readFileSync(new URL('../src/app/actions/orders.ts', import.meta.url), 'utf8');
  assert.match(action, /rpc\('create_cash_order_once'/);
  assert.match(action, /p_request_id: requestId/);
  assert.match(action, /if \(!result\.repeated\) await requestWhatsAppOrderNotice/);
});

test('buyers get the queue banner and checkout saves the order when offline', () => {
  const shell = readFileSync(new URL('../src/components/app/app-shell.tsx', import.meta.url), 'utf8');
  const cart = readFileSync(new URL('../src/components/cart-client.tsx', import.meta.url), 'utf8');
  assert.match(shell, /app\.role === 'buyer' && <OfflineOrderQueue/);
  assert.match(cart, /!navigator\.onLine/);
  assert.match(cart, /isNetworkError\(error\)/);
});
