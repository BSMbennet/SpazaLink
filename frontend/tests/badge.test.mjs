import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { showsCheckedBadge, BADGE_TEXT, BADGE_EXPLANATION } from '../src/lib/badge.ts';

test('badge shows only for an active shop an administrator approved', () => {
  assert.equal(showsCheckedBadge({ status: 'active', verification_status: 'approved' }), true);
  for (const verification_status of ['pending', 'rejected', null, undefined, 'APPROVED']) {
    assert.equal(showsCheckedBadge({ status: 'active', verification_status }), false, String(verification_status));
  }
  for (const status of ['suspended', 'pending', 'draft', null]) {
    assert.equal(showsCheckedBadge({ status, verification_status: 'approved' }), false, String(status));
  }
  assert.equal(showsCheckedBadge(null), false);
  assert.equal(showsCheckedBadge(undefined), false);
});

test('badge wording never claims legal registration or food-safety approval', () => {
  assert.doesNotMatch(BADGE_TEXT, /registered|licen[cs]ed|certified|approved by (the )?(government|municipality)/i);
  assert.match(BADGE_EXPLANATION, /not a municipal registration/);
  assert.match(BADGE_EXPLANATION, /responsible for the safety of their own food/);
});

test('marketplace uses the badge helper and reads verification_status from the database', () => {
  const page = readFileSync(new URL('../src/app/marketplace/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /showsCheckedBadge\(shop\)/);
  assert.match(page, /status,verification_status,is_open,photo_path/);
});
