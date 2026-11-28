import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('pages that show photos survive a storage problem', () => {
  for (const page of ['app/marketplace/page.tsx', 'app/seller/products/page.tsx', 'app/seller/shop/page.tsx']) {
    const source = read(page);
    assert.match(source, /photoUrlOrNull\(/, page);
    assert.doesNotMatch(source, /signedR2ObjectUrl/, page);
  }
  assert.match(read('lib/r2.ts'), /function photoUrlOrNull[\s\S]*?catch[\s\S]*?return null/);
});
