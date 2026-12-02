import Link from 'next/link';
import { CartLink } from '@/components/cart-link';

/** Header for visitors who are not signed in. Signed-in people get the app frame instead. */
export function SiteHeader() {
  return (
    <header className="topbar site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-mark">Spaza<span>Link</span></Link>
        <nav className="nav-actions site-nav" aria-label="Main navigation">
          <Link href="/">Home</Link>
          <Link href="/marketplace">Marketplace</Link>
        </nav>
        <div className="nav-actions site-nav-actions">
          <CartLink />
          <Link href="/login">Sign in</Link>
          <Link href="/sign-up" className="button button-primary">Join SpazaLink</Link>
        </div>
      </div>
    </header>
  );
}
