import Link from 'next/link';
import { CartCard } from '@/components/buyer/cart-card';
import { Icon } from '@/components/icon';
import { getAppContext } from '@/lib/app-context';

const money = (value: number) => `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_LABEL: Record<string, string> = {
  placed: 'Waiting for the shop', accepted: 'Confirmed', ready: 'Ready', collected: 'Collected',
  delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};

/** Home screen for buyers. Admins and agents see it too, with their own extra cards. */
export async function BuyerDashboard() {
  const app = await getAppContext();
  if (!app) return null;
  const { supabase, userId, role, activeOrders } = app;

  const [ordersResult, categoriesResult, requestsResult] = await Promise.all([
    supabase.from('orders')
      .select('id,order_number,status,total,created_at,shops(name)')
      .eq('buyer_id', userId).order('created_at', { ascending: false }).limit(3),
    supabase.from('categories').select('id,name_en').eq('active', true).order('sort_order').limit(8),
    supabase.from('role_requests').select('requested_role,status,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(3),
  ]);
  const orders = ordersResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const requests = requestsResult.data ?? [];
  const sellerRequest = requests.find(request => request.requested_role === 'seller');

  const first = app.fullName?.trim().split(/\s+/)[0];
  const dateText = new Date().toLocaleDateString('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <main className="page-shell ap-page">
      <p className="ap-date"><span className="ap-dot" />{dateText}</p>
      <h1 className="ap-title">Hello{first ? `, ${first}` : ''}!</h1>
      <p className="ap-lead">
        {activeOrders > 0
          ? <>You have <strong>{activeOrders} {activeOrders === 1 ? 'order' : 'orders'}</strong> on the way.</>
          : 'What do you need today? Local shops are ready.'}
      </p>

      <div className="ap-actions">
        <Link href="/marketplace" className="ap-btn ap-btn-primary"><Icon name="search" />Shop now</Link>
        <Link href="/orders" className="ap-btn ap-btn-ghost"><Icon name="receipt" />My orders</Link>
      </div>

      <CartCard />

      {categories.length > 0 && (
        <section className="ap-card" aria-labelledby="ap-cats">
          <div className="ap-card-head"><h2 id="ap-cats">Shop by type</h2></div>
          <div className="ap-chips">
            {categories.map(category => <Link key={category.id} className="ap-chip" href={`/marketplace?category=${category.id}`}>{category.name_en}</Link>)}
          </div>
        </section>
      )}

      <section className="ap-card" aria-labelledby="ap-orders">
        <div className="ap-card-head"><h2 id="ap-orders">Your latest orders</h2><Link href="/orders" className="ap-link">See all</Link></div>
        {ordersResult.error
          ? <p className="ap-empty" role="alert">Your orders could not be loaded. Check your connection and refresh the page.</p>
          : orders.length === 0
            ? <p className="ap-empty">No orders yet. When you order, you can follow it here.</p>
            : <ul className="ap-list">
                {orders.map(order => {
                  const shop = Array.isArray(order.shops) ? order.shops[0] : order.shops;
                  return (
                    <li key={order.id}>
                      <Link href={`/orders/${order.id}`}>
                        <span><strong>{shop?.name ?? 'Shop'}</strong><br /><small>#{order.order_number} · {new Date(order.created_at).toLocaleDateString('en-ZA', { timeZone: 'Africa/Johannesburg', day: 'numeric', month: 'short' })}</small></span>
                        <span className="ap-row-end"><span className="ap-tag">{STATUS_LABEL[order.status] ?? order.status}</span><strong>{money(Number(order.total))}</strong></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>}
      </section>

      {role === 'admin' && (
        <section className="ap-card" aria-labelledby="ap-admin">
          <div className="ap-card-head"><h2 id="ap-admin">Administration</h2></div>
          <p className="ap-empty">Review seller and agent applications, private documents and shop listings.</p>
          <Link href="/admin" className="ap-btn ap-btn-soft">Open review queue</Link>
        </section>
      )}

      <section className="ap-card" aria-labelledby="ap-sell">
        <div className="ap-card-head"><h2 id="ap-sell">Selling on SpazaLink</h2></div>
        {requests.length > 0
          ? <ul className="ap-list">{requests.map((request, index) => (
              <li key={`${request.requested_role}-${index}`}><span style={{ textTransform: 'capitalize' }}>{request.requested_role} request</span><span className="ap-tag">{request.status}</span></li>
            ))}</ul>
          : <p className="ap-empty">No seller or agent request has been sent. Seller and agent accounts are switched on only after an administrator checks them.</p>}
        {sellerRequest && ['pending', 'approved'].includes(sellerRequest.status) && <Link href="/seller/verification" className="ap-btn ap-btn-soft">Seller verification</Link>}
      </section>

      <Link href="/settings/notifications" className="ap-card ap-card-link">
        <strong>Order updates on WhatsApp</strong>
        <span className="ap-empty">Choose if SpazaLink may message you when an order changes.</span>
      </Link>

      <p className="ap-foot">© {new Date().getFullYear()} SpazaLink · <Link href="/privacy">Privacy notice</Link> · Made in Thohoyandou</p>
    </main>
  );
}
