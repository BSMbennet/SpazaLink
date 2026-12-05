import { redirect } from 'next/navigation';
import { addCreditCustomer, addCreditEntry } from '@/app/actions/books';
import { getSellerContext } from '@/lib/app-context';
import { balancesByAccount, formatCents, totalOwed } from '@/lib/books';
import { SubmitButton } from '@/components/submit-button';

type PageProps = { searchParams: Promise<{ message?: string }> };

// South African numbers: 0821234567 -> 27821234567 for a WhatsApp link.
function whatsappNumber(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('27') && digits.length === 11) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `27${digits.slice(1)}`;
  return null;
}

export default async function CreditBookPage({ searchParams }: PageProps) {
  const { message } = await searchParams;
  const app = await getSellerContext();
  if (!app) redirect('/dashboard');
  if (!app.shop) redirect('/seller/shop?message=Set%20up%20your%20shop%20first.');

  const [{ data: customers }, { data: entries }] = await Promise.all([
    app.supabase.from('credit_accounts').select('id,customer_name,customer_phone').eq('shop_id', app.shop.id).order('customer_name'),
    app.supabase.from('credit_entries').select('account_id,entry_type,amount,credit_accounts!inner(shop_id)').eq('credit_accounts.shop_id', app.shop.id),
  ]);
  const balances = balancesByAccount(entries ?? []);
  const rows = (customers ?? []).map(c => ({ id: c.id, name: c.customer_name, phone: c.customer_phone, balance: balances.get(c.id) ?? 0 })).sort((a, b) => b.balance - a.balance);

  return (
    <main className="page-shell">
      <section className="section-heading">
        <p className="eyebrow">{app.shop.name} · Credit book</p>
        <h1>Mali / ukhelo</h1>
        <p className="muted">Write down what each customer owes and what they pay back. Only you can see this page.</p>
      </section>
      {message && <p className="notice" role="status">{message}</p>}
      <section className="feature-card"><p className="eyebrow">Total owed to you</p><h2>{formatCents(totalOwed(balances))}</h2></section>
      <section className="auth-card auth-card-wide">
        <h2>Add a customer</h2>
        <form action={addCreditCustomer} className="form-stack">
          <label>Name<input name="name" required minLength={2} maxLength={80}/></label>
          <label>Phone (optional, for a WhatsApp reminder)<input name="phone" type="tel" inputMode="tel" maxLength={20}/></label>
          <SubmitButton pendingText="Saving…">Add customer</SubmitButton>
        </form>
      </section>
      {rows.length === 0 && <p className="muted">No customers yet. Add the first one above.</p>}
      <section className="dashboard-grid">
        {rows.map(customer => {
          const wa = whatsappNumber(customer.phone);
          const reminder = encodeURIComponent(`Hi ${customer.name}, a friendly reminder from ${app.shop?.name}: you owe ${formatCents(customer.balance)}. Thank you!`);
          return (
            <article className="feature-card" key={customer.id}>
              <p className="eyebrow">{customer.balance > 0 ? 'Owes you' : customer.balance < 0 ? 'Paid extra' : 'All paid'}</p>
              <h3>{customer.name}</h3>
              <p><strong>{formatCents(Math.abs(customer.balance))}</strong></p>
              <form action={addCreditEntry} className="form-stack">
                <input type="hidden" name="customerId" value={customer.id}/>
                <label>Amount (R)<input name="amount" inputMode="decimal" required/></label>
                <label>Note (optional)<input name="note" maxLength={200}/></label>
                <div className="form-grid">
                  <button className="button" type="submit" name="kind" value="credit">Gave credit</button>
                  <button className="button button-secondary" type="submit" name="kind" value="payment">Got payment</button>
                </div>
              </form>
              {wa && customer.balance > 0 && <a className="button button-secondary" href={`https://wa.me/${wa}?text=${reminder}`} target="_blank" rel="noopener noreferrer">Send WhatsApp reminder</a>}
            </article>
          );
        })}
      </section>
    </main>
  );
}
