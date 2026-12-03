'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from '@/app/actions/auth';
import { useCart } from '@/components/cart-provider';
import { Icon } from '@/components/icon';
import type { AppRole } from '@/lib/app-context';

type IconName = Parameters<typeof Icon>[0]['name'];
type Item = { href: string; label: string; icon: IconName; badge?: number };

/** Bottom menu for every signed-in person. The items depend on the role. */
export function AppNav({ role, newOrders, lowStock, activeOrders }: { role: AppRole; newOrders: number; lowStock: number; activeOrders: number }) {
  const path = usePathname();
  const { itemCount } = useCart();

  const items: Item[] = role === 'seller'
    ? [
        { href: '/dashboard', label: 'Home', icon: 'home' },
        { href: '/seller/products', label: 'Products', icon: 'box', badge: lowStock },
        { href: '/seller/orders', label: 'Orders', icon: 'receipt', badge: newOrders },
        { href: '/seller/shop', label: 'My shop', icon: 'shop' },
      ]
    : role === 'admin'
      ? [
          { href: '/dashboard', label: 'Home', icon: 'home' },
          { href: '/admin', label: 'Review', icon: 'check' },
          { href: '/marketplace', label: 'Shops', icon: 'search' },
        ]
      : [
          { href: '/dashboard', label: 'Home', icon: 'home' },
          { href: '/marketplace', label: 'Shops', icon: 'search' },
          { href: '/cart', label: 'Cart', icon: 'cart', badge: itemCount },
          { href: '/orders', label: 'Orders', icon: 'receipt', badge: activeOrders },
        ];

  const more: { href: string; label: string }[] = [
    ...(role === 'seller' ? [{ href: '/marketplace', label: 'Marketplace' }, { href: '/seller/credit', label: 'Credit book (mali)' }, { href: '/seller/books', label: 'Books and expenses' }, { href: '/seller/verification', label: 'Verification documents' }] : []),
    { href: '/settings/notifications', label: 'WhatsApp updates' },
    { href: '/privacy', label: 'Privacy notice' },
  ];

  return (
    <nav className="ap-nav" aria-label="Main menu" style={{ gridTemplateColumns: `repeat(${items.length + 1}, 1fr)` }}>
      {items.map(item => {
        const active = item.href === '/dashboard' ? path === item.href : path.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className="ap-nav-item" aria-current={active ? 'page' : undefined}>
            <span className="ap-nav-icon"><Icon name={item.icon} />{item.badge ? <span className="ap-badge" aria-label={`${item.badge} waiting`}>{item.badge > 9 ? '9+' : item.badge}</span> : null}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
      <details className="ap-more">
        <summary className="ap-nav-item" aria-label="More">
          <span className="ap-nav-icon"><Icon name="more" /></span>
          <span>More</span>
        </summary>
        <div className="ap-more-sheet">
          {more.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
          <form action={signOut}><button type="submit">Sign out</button></form>
        </div>
      </details>
    </nav>
  );
}
