import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppNav } from '@/components/app/app-nav';
import { CartBell } from '@/components/app/cart-bell';
import { OfflineOrderQueue } from '@/components/offline-order-queue';
import { SellerOrderAlert } from '@/components/seller/order-alert';
import { Icon } from '@/components/icon';
import { SiteHeader } from '@/components/site-header';
import { getAppContext } from '@/lib/app-context';

/**
 * The frame around every page. Signed-out visitors get the simple site header.
 * Everyone who is signed in gets the app frame: a top bar and a bottom menu for their role.
 */
export async function AppShell({ children }: { children: ReactNode }) {
  const app = await getAppContext();
  if (!app) return <><SiteHeader />{children}</>;

  const first = app.fullName?.trim().split(/\s+/)[0];
  const title = app.role === 'seller' ? (app.shop?.name ?? 'My shop') : app.role === 'admin' ? 'Admin' : (first ?? 'My account');
  const initials = (app.fullName ?? app.shop?.name ?? 'S').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || 'S';

  return (
    <div className="app-frame">
      <header className="ap-top">
        <Link href="/dashboard" className="ap-brand">
          <span className="ap-logo"><Icon name="shop" /></span>
          <span className="ap-brand-text"><small>SpazaLink</small><strong>{title}</strong></span>
        </Link>
        <div className="ap-top-actions">
          {app.role === 'seller' && (
            <>
              <Link href="/seller/orders" className="ap-circle" aria-label={app.newOrders ? `${app.newOrders} new orders` : 'Orders'}>
                <Icon name="bell" />{app.newOrders ? <span className="ap-badge">{app.newOrders > 9 ? '9+' : app.newOrders}</span> : null}
              </Link>
              <Link href="/seller/products#add-product" className="ap-circle ap-circle-primary" aria-label="Add a product"><Icon name="plus" /></Link>
            </>
          )}
          {app.role === 'buyer' && <CartBell />}
          <Link href={app.role === 'seller' ? '/seller/shop' : '/settings/notifications'} className="ap-circle ap-avatar" aria-label={app.role === 'seller' ? 'My shop details' : 'My settings'}>{initials}</Link>
        </div>
      </header>
      {app.role === 'buyer' && <OfflineOrderQueue />}
      {app.role === 'seller' && app.shop && <SellerOrderAlert />}
      {children}
      <AppNav role={app.role} newOrders={app.newOrders} lowStock={app.lowStock} activeOrders={app.activeOrders} />
    </div>
  );
}
