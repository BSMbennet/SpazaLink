'use client';

import Link from 'next/link';
import { useCart } from '@/components/cart-provider';
import { Icon } from '@/components/icon';

/** Round cart button for the top bar, with the number of items in the cart. */
export function CartBell() {
  const { itemCount } = useCart();
  return (
    <Link href="/cart" className="ap-circle" aria-label={itemCount ? `Cart, ${itemCount} items` : 'Cart'}>
      <Icon name="cart" />{itemCount ? <span className="ap-badge">{itemCount > 9 ? '9+' : itemCount}</span> : null}
    </Link>
  );
}
