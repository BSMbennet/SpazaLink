import Link from 'next/link';
import type { ReactNode } from 'react';
import '@/app/seller-theme.css';
import { Icon } from '@/components/icon';
import { SellerNav } from '@/components/seller/seller-nav';
import { getSellerContext } from '@/lib/seller-context';

/** The seller's own app frame: top bar and bottom menu. Anyone who is not an approved seller sees the page unchanged. */
export async function SellerShell({ children }: { children: ReactNode }) {
  const seller = await getSellerContext();
  if (!seller) return <>{children}</>;

  const initials = (seller.fullName ?? seller.shop?.name ?? 'S').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'S';
  return (
    <div className="seller-app">
      <header className="sa-top">
        <Link href="/dashboard" className="sa-brand">
          <span className="sa-logo"><Icon name="shop" /></span>
          <span className="sa-brand-text"><small>SpazaLink</small><strong>{seller.shop?.name ?? 'My shop'}</strong></span>
        </Link>
        <div className="sa-top-actions">
          <Link href="/seller/orders" className="sa-circle" aria-label={seller.newOrders ? `${seller.newOrders} new orders` : 'Orders'}>
            <Icon name="bell" />{seller.newOrders ? <span className="sa-badge">{seller.newOrders > 9 ? '9+' : seller.newOrders}</span> : null}
          </Link>
          <Link href="/seller/products#add-product" className="sa-circle sa-circle-primary" aria-label="Add a product"><Icon name="plus" /></Link>
          <Link href="/seller/shop" className="sa-circle sa-avatar" aria-label="My shop details">{initials}</Link>
        </div>
      </header>
      {children}
      <SellerNav newOrders={seller.newOrders} lowStock={seller.lowStock} />
    </div>
  );
}
