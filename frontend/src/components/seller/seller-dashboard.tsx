import Link from 'next/link';
import { Icon } from '@/components/icon';
import { getSellerContext } from '@/lib/app-context';
import { LOW_STOCK_LIMIT, summariseOrders, windowStart } from '@/lib/seller-stats';

const money = (value: number) => `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const rand = (value: number) => `R${Math.round(value).toLocaleString('en-ZA')}`;

const STATUS_LABEL: Record<string, string> = {
  placed: 'New order', accepted: 'Confirmed', ready: 'Ready', collected: 'Collected',
  delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded',
};

export async function SellerDashboard() {
  const seller = await getSellerContext();
  if (!seller) return null;
  const { supabase, userId, shop } = seller;
  const now = new Date();

  const [ordersResult, productsResult] = await Promise.all([
    supabase.from('orders')
      .select('id,order_number,status,total,platform_fee,created_at,shops!inner(owner_id)')
      .eq('shops.owner_id', userId)
      .gte('created_at', windowStart(now))
      .order('created_at', { ascending: false })
      .limit(300),
    shop
      ? supabase.from('products').select('id,name,stock_quantity').eq('shop_id', shop.id).eq('is_active', true)
        .lte('stock_quantity', LOW_STOCK_LIMIT).order('stock_quantity').limit(6)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const orders = ordersResult.data ?? [];
  const lowStock = productsResult.data ?? [];
  const stats = summariseOrders(orders, now);
  const biggest = Math.max(1, ...stats.perDay.map(day => day.sales));
  const firstName = seller.fullName?.trim().split(/\s+/)[0];
  const dateText = now.toLocaleDateString('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <main className="page-shell ap-page">
      <p className="ap-date"><span className="ap-dot" />{dateText}</p>
      <h1 className="ap-title">Welcome back{firstName ? `, ${firstName}` : ''}!</h1>
      <p className="ap-lead">
        {seller.newOrders > 0
          ? <>You have <strong>{seller.newOrders} new {seller.newOrders === 1 ? 'order' : 'orders'}</strong> waiting for you.</>
          : 'No new orders right now.'}
        {seller.lowStock > 0 && <> <strong>{seller.lowStock}</strong> {seller.lowStock === 1 ? 'product is' : 'products are'} running low.</>}
      </p>

      {!shop && <p className="ap-note">Your shop is not set up yet. <Link href="/seller/shop">Add your shop details</Link> so customers can find you.</p>}
      {shop && shop.status !== 'active' && <p className="ap-note">Your shop is {shop.status}. Customers can see it only after it is approved.</p>}
      {ordersResult.error && <p className="ap-note" role="alert">Your sales could not be loaded. Check your connection and refresh the page.</p>}

      <div className="ap-actions">
        <Link href="/seller/products#add-product" className="ap-btn ap-btn-primary"><Icon name="plus" />Add product</Link>
        <Link href="/seller/orders" className="ap-btn ap-btn-ghost"><Icon name="receipt" />View orders</Link>
      </div>

      <section className="ap-stats" aria-label="Today at a glance">
        <article className="ap-card ap-stat"><p>Sales today</p><strong>{money(stats.todaySales)}</strong><small>Finished orders only</small></article>
        <article className="ap-card ap-stat"><p>Orders today</p><strong>{stats.todayOrders}</strong><small>Not counting cancelled</small></article>
        <article className="ap-card ap-stat"><p>New orders</p><strong>{seller.newOrders}</strong><small>{seller.newOrders ? 'Accept or reject them' : 'All answered'}</small></article>
        <article className="ap-card ap-stat"><p>Earned, 7 days</p><strong>{money(stats.weekEarnings)}</strong><small>After the SpazaLink fee</small></article>
      </section>

      <section className="ap-card" aria-labelledby="ap-week">
        <div className="ap-card-head"><h2 id="ap-week">Sales per day</h2><span className="ap-pill">Last 7 days</span></div>
        <ol className="ap-bars">
          {stats.perDay.map(day => (
            <li key={day.key}>
              <span className="ap-bar-value">{day.sales ? rand(day.sales) : '–'}</span>
              <span className="ap-bar-track"><span className="ap-bar-fill" style={{ height: `${Math.max(day.sales ? 6 : 0, Math.round((day.sales / biggest) * 100))}%` }} /></span>
              <span className="ap-bar-label">{day.label}</span>
            </li>
          ))}
        </ol>
        <p className="ap-hint">Sales are counted when an order is collected or delivered.</p>
      </section>

      <section className="ap-card" aria-labelledby="ap-low">
        <div className="ap-card-head">
          <h2 id="ap-low"><span className="ap-icon-bubble ap-warn"><Icon name="alert" /></span>Running low</h2>
          <span className="ap-pill">{seller.lowStock}</span>
        </div>
        {lowStock.length === 0
          ? <p className="ap-empty">{shop ? 'Nothing is running low. Good.' : 'Add your shop and products to see stock here.'}</p>
          : <ul className="ap-list">
              {lowStock.map(product => (
                <li key={product.id}>
                  <span>{product.name}</span>
                  <span className={product.stock_quantity === 0 ? 'ap-tag ap-tag-out' : 'ap-tag'}>{product.stock_quantity === 0 ? 'Sold out' : `${product.stock_quantity} left`}</span>
                </li>
              ))}
            </ul>}
        {lowStock.length > 0 && <Link href="/seller/products" className="ap-btn ap-btn-soft">Update stock</Link>}
      </section>

      <section className="ap-card" aria-labelledby="ap-recent">
        <div className="ap-card-head"><h2 id="ap-recent">Latest orders</h2><Link href="/seller/orders" className="ap-link">See all</Link></div>
        {orders.length === 0
          ? <p className="ap-empty">No orders yet. When a customer orders, it shows here.</p>
          : <ul className="ap-list">
              {orders.slice(0, 5).map(order => (
                <li key={order.id}>
                  <span><strong>#{order.order_number}</strong> · {new Date(order.created_at).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="ap-row-end"><span className="ap-tag">{STATUS_LABEL[order.status] ?? order.status}</span><strong>{money(Number(order.total))}</strong></span>
                </li>
              ))}
            </ul>}
      </section>

      <p className="ap-foot">
        You are responsible for the safety of the food you sell. <Link href="/privacy">Privacy notice</Link>
      </p>
    </main>
  );
}
