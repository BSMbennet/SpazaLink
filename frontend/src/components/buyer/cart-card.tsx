'use client';

import Link from 'next/link';
import { useCart } from '@/components/cart-provider';

const money = (value: number) => `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The cart lives on the phone, so this card is drawn in the browser. */
export function CartCard() {
  const { itemCount, subtotal } = useCart();
  return (
    <section className="ap-card" aria-labelledby="ap-cart">
      <div className="ap-card-head"><h2 id="ap-cart">Your cart</h2><span className="ap-pill">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span></div>
      {itemCount === 0
        ? <p className="ap-empty">Your cart is empty. Add something from a local shop.</p>
        : <p className="ap-empty">Total so far: <strong>{money(subtotal)}</strong></p>}
      <Link href={itemCount ? '/cart' : '/marketplace'} className="ap-btn ap-btn-soft">{itemCount ? 'Open cart and order' : 'Find products'}</Link>
    </section>
  );
}
