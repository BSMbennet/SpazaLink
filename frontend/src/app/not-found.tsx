import Link from 'next/link';
import { SellerShell } from '@/components/seller/seller-shell';

export const metadata = { title: 'Page not found | SpazaLink' };

export default function NotFound() {
  return (
    <SellerShell>
      <main className="page-shell">
        <section className="empty-state" aria-labelledby="not-found-title">
          <span className="feature-icon" aria-hidden="true">?</span>
          <h1 id="not-found-title">We could not find that page.</h1>
          <p>The link may be old or typed wrong. Go back home, or look for products near you.</p>
          <div className="form-actions" style={{ justifyContent: 'center', marginTop: 20 }}>
            <Link href="/" className="button button-primary">Go to home</Link>
            <Link href="/marketplace" className="button button-secondary">Find products</Link>
          </div>
        </section>
      </main>
    </SellerShell>
  );
}
