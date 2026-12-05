import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isShopId, shopUrl, shopShareMessage, whatsappShareHref } from '../src/lib/shop-sharing.ts';
import { nextAlertState, alertText } from '../src/lib/order-alert.ts';

const ID = '11111111-1111-4111-8111-111111111111';

test('share link points at the shop page and tolerates a trailing slash', () => {
  assert.equal(shopUrl('https://spazalink.app', ID), `https://spazalink.app/shop/${ID}`);
  assert.equal(shopUrl('https://spazalink.app/', ID), `https://spazalink.app/shop/${ID}`);
  assert.equal(isShopId(ID), true);
  for (const bad of ['', 'abc', `${ID}x`, '../admin', ID.replace(/1/g, 'g')]) assert.equal(isShopId(bad), false, bad);
});

test('WhatsApp share text is encoded and carries the link', () => {
  const url = shopUrl('https://spazalink.app', ID);
  assert.match(shopShareMessage("Mama Joy's Kota", url), /Mama Joy's Kota.*\/shop\//);
  const href = whatsappShareHref("Mama Joy's Kota", url);
  assert.match(href, /^https:\/\/wa\.me\/\?text=/);
  assert.doesNotMatch(href.slice('https://wa.me/?text='.length), /[ &]/);
});

test('order alert stays quiet on first look, rings only when more orders arrive', () => {
  let r = nextAlertState({ lastCount: null }, 3);
  assert.equal(r.alert, false, 'old orders waiting at app open do not ring');
  r = nextAlertState(r.state, 3);
  assert.equal(r.alert, false);
  r = nextAlertState(r.state, 4);
  assert.deepEqual([r.alert, r.added], [true, 1]);
  r = nextAlertState(r.state, 2);
  assert.equal(r.alert, false, 'answering orders never rings');
  r = nextAlertState(r.state, 5);
  assert.deepEqual([r.alert, r.added], [true, 3]);
  assert.equal(nextAlertState({ lastCount: 1 }, -1).alert, false);
  assert.equal(nextAlertState({ lastCount: 1 }, Number.NaN).alert, false);
  assert.match(alertText(1), /^New order!/);
  assert.match(alertText(3), /^3 new orders!/);
});

test('closed shops are refused inside the database order function and the app explains it', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20261205090000_shop_open_closed.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists is_open boolean not null default true/);
  assert.match(sql, /grant update \(is_open\) on public\.shops to authenticated/);
  assert.match(sql, /SHOP_CLOSED/);
  assert.doesNotMatch(sql.replace(/--.*$/gm, ''), /grant update on public\.shops|grant all/i, 'only the one column is opened to sellers');
  const orders = readFileSync(new URL('../src/app/actions/orders.ts', import.meta.url), 'utf8');
  assert.match(orders, /SHOP_CLOSED/);
});

const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('public shop page only shows active shops, and a closed shop cannot be ordered from', () => {
  const page = read('app/shop/[id]/page.tsx');
  assert.match(page, /isShopId\(id\)/);
  assert.match(page, /\.eq\('status', 'active'\)/);
  assert.match(page, /closed=\{closed\}/);
  assert.match(page, /notFound\(\)/);
  const market = read('app/marketplace/page.tsx');
  assert.match(market, /is_open/);
  assert.match(market, /closed=\{shop\?\.is_open === false\}/);
  assert.match(read('components/add-to-cart-button.tsx'), /disabled=\{stock < 1 \|\| closed\}/);
});

test('seller actions change only the signed-in seller\'s own shop and products', () => {
  const actions = read('app/actions/seller.ts');
  assert.match(actions, /from\('shops'\)\.update\(\{ is_open: open \}\)\.eq\('id', shop\.id\)/);
  assert.match(actions, /update\(\{ stock_quantity: 0 \}\)\.eq\('id', productId\)\.eq\('shop_id', shop\.id\)/);
  assert.doesNotMatch(actions, /formData\.get\('shopId'\)/);
});

test('order alert counts only the signed-in seller\'s waiting orders and is shown only to sellers with a shop', () => {
  const alerts = read('app/actions/alerts.ts');
  assert.match(alerts, /eq\('status', 'placed'\)\.eq\('shops\.owner_id', userId\)/);
  assert.match(alerts, /if \(!userId\) return null/);
  assert.match(read('components/app/app-shell.tsx'), /app\.role === 'seller' && app\.shop && <SellerOrderAlert/);
});

test('shop page shows the QR code only for an active shop', () => {
  const page = read('app/seller/shop/page.tsx');
  assert.match(page, /shop\.status === 'active' \? await qrSvg\(link\) : null/);
  assert.match(page, /setShopOpen/);
});
