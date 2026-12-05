import { redirect } from 'next/navigation';
import { addExpense, deleteExpense } from '@/app/actions/books';
import { getSellerContext } from '@/lib/app-context';
import { EXPENSE_CATEGORIES, dailyBooks, formatCents } from '@/lib/books';
import { dayKey } from '@/lib/seller-stats';
import { SubmitButton } from '@/components/submit-button';

type PageProps = { searchParams: Promise<{ message?: string }> };

export default async function BooksPage({ searchParams }: PageProps) {
  const { message } = await searchParams;
  const app = await getSellerContext();
  if (!app) redirect('/dashboard');
  if (!app.shop) redirect('/seller/shop?message=Set%20up%20your%20shop%20first.');

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  const sinceKey = dayKey(since);
  const [{ data: orders }, { data: expenses }, { data: lowStock }] = await Promise.all([
    app.supabase.from('orders').select('status,total,created_at').eq('shop_id', app.shop.id).gte('created_at', since.toISOString()),
    app.supabase.from('expenses').select('id,amount,category,description,expense_date').eq('shop_id', app.shop.id).gte('expense_date', sinceKey).order('expense_date', { ascending: false }),
    app.supabase.from('products').select('id,name,stock_quantity').eq('shop_id', app.shop.id).eq('is_active', true).lte('stock_quantity', 5).order('stock_quantity'),
  ]);
  const days = dailyBooks(orders ?? [], expenses ?? []);
  const totals = days.reduce((t, d) => ({ sales: t.sales + d.sales, expenses: t.expenses + d.expenses }), { sales: 0, expenses: 0 });

  return (
    <main className="page-shell">
      <section className="section-heading">
        <p className="eyebrow">{app.shop.name} · Books</p>
        <h1>Sales, expenses and profit</h1>
        <p className="muted">Last 30 days. Sales count only orders marked collected or delivered. Profit here is sales minus the expenses you write down.</p>
      </section>
      {message && <p className="notice" role="status">{message}</p>}
      <section className="dashboard-grid">
        <article className="feature-card"><p className="eyebrow">Sales</p><h2>{formatCents(totals.sales)}</h2></article>
        <article className="feature-card"><p className="eyebrow">Expenses</p><h2>{formatCents(totals.expenses)}</h2></article>
        <article className="feature-card"><p className="eyebrow">Profit</p><h2>{formatCents(totals.sales - totals.expenses)}</h2></article>
      </section>
      {(lowStock ?? []).length > 0 && (
        <p className="notice">Running low: {(lowStock ?? []).map(p => `${p.name} (${p.stock_quantity} left)`).join(', ')}. <a href="/seller/products">Update stock</a></p>
      )}
      <section className="auth-card auth-card-wide">
        <h2>Add an expense</h2>
        <form action={addExpense} className="form-stack">
          <div className="form-grid">
            <label>Amount (R)<input name="amount" inputMode="decimal" required/></label>
            <label>Date<input name="spentOn" type="date" defaultValue={dayKey(new Date())} required/></label>
          </div>
          <label>What was it for?<select name="category" required defaultValue=""><option value="" disabled>Choose one</option>{EXPENSE_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
          <label>Note (optional)<input name="note" maxLength={200}/></label>
          <SubmitButton pendingText="Saving…">Save expense</SubmitButton>
        </form>
      </section>
      <section>
        <h2>Day by day</h2>
        {days.length === 0 && <p className="muted">Nothing to show yet. Finished orders and expenses will appear here.</p>}
        {days.map(day => (
          <article className="feature-card" key={day.key}>
            <p className="eyebrow">{day.key}</p>
            <p>Sales {formatCents(day.sales)} · Expenses {formatCents(day.expenses)} · <strong>Profit {formatCents(day.profit)}</strong></p>
          </article>
        ))}
      </section>
      {(expenses ?? []).length > 0 && (
        <section>
          <h2>Expenses</h2>
          {(expenses ?? []).map(expense => (
            <form action={deleteExpense} className="feature-card" key={expense.id}>
              <input type="hidden" name="expenseId" value={expense.id}/>
              <p>{expense.expense_date} · <strong>{formatCents(Math.round(Number(expense.amount) * 100))}</strong> · {expense.category}{expense.description ? ` · ${expense.description}` : ''}</p>
              <button className="button button-secondary" type="submit">Remove</button>
            </form>
          ))}
        </section>
      )}
    </main>
  );
}
