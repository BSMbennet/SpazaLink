'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from '@/app/actions/auth';
import { Icon } from '@/components/icon';

type Item = { href: string; label: string; icon: 'home' | 'box' | 'receipt' | 'shop'; badge?: number };

export function SellerNav({ newOrders, lowStock }: { newOrders: number; lowStock: number }) {
  const path = usePathname();
  const items: Item[] = [
    { href: '/dashboard', label: 'Home', icon: 'home' },
    { href: '/seller/products', label: 'Products', icon: 'box', badge: lowStock },
    { href: '/seller/orders', label: 'Orders', icon: 'receipt', badge: newOrders },
    { href: '/seller/shop', label: 'My shop', icon: 'shop' },
  ];
  return (
    <nav className="sa-nav" aria-label="Seller menu">
      {items.map(item => {
        const active = path === item.href || (item.href !== '/dashboard' && path.startsWith(item.href));
        return (
          <Link key={item.href} href={item.href} className="sa-nav-item" aria-current={active ? 'page' : undefined}>
            <span className="sa-nav-icon"><Icon name={item.icon} />{item.badge ? <span className="sa-badge" aria-label={`${item.badge} need attention`}>{item.badge > 9 ? '9+' : item.badge}</span> : null}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
      <details className="sa-more">
        <summary className="sa-nav-item" aria-label="More">
          <span className="sa-nav-icon"><Icon name="more" /></span>
          <span>More</span>
        </summary>
        <div className="sa-more-sheet">
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/seller/verification">Verification documents</Link>
          <Link href="/settings/notifications">WhatsApp updates</Link>
          <Link href="/privacy">Privacy notice</Link>
          <form action={signOut}><button type="submit">Sign out</button></form>
        </div>
      </details>
    </nav>
  );
}
