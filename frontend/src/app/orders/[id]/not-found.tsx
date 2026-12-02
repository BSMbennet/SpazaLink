import Link from 'next/link';

export default function OrderNotFound() {
  return (
    <main className="page-shell">
      <section className="empty-state" aria-labelledby="order-missing-title">
        <span className="feature-icon" aria-hidden="true">?</span>
        <h1 id="order-missing-title">We could not find that order.</h1>
        <p>It may belong to another account, or the link is wrong. Open your orders to see the ones you placed.</p>
        <div className="form-actions" style={{ justifyContent: 'center', marginTop: 20 }}>
          <Link href="/orders" className="button button-primary">My orders</Link>
          <Link href="/marketplace" className="button button-secondary">Find products</Link>
        </div>
      </section>
    </main>
  );
}
