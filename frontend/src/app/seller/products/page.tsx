import Image from 'next/image';
import { redirect } from 'next/navigation';
import { addProduct, markProductSoldOut, setProductActive, updateProduct } from '@/app/actions/seller';
import { DeleteProductButton } from './delete-product-button';
import { createClient } from '@/lib/supabase/server';
import { photoUrlOrNull } from '@/lib/r2';
import { PhotoInput } from '@/components/photo-input';
import { SubmitButton } from '@/components/submit-button';

type PageProps = { searchParams: Promise<{ message?: string }> };

export default async function SellerProductsPage({ searchParams }: PageProps) {
  const { message } = await searchParams;
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (profile?.role !== 'seller') redirect('/seller/shop?message=Seller%20approval%20is%20required.');
  const { data: shop } = await supabase.from('shops').select('id,name,status').eq('owner_id', userId).maybeSingle();
  if (!shop) redirect('/seller/shop?message=Set%20up%20your%20shop%20first.');

  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from('products').select('id,name,description,price,stock_quantity,is_active,category_id,photo_path').eq('shop_id', shop.id).order('created_at', { ascending: false }),
    supabase.from('categories').select('id,name_en').eq('active', true).order('sort_order'),
  ]);

  const productsWithPhotos = await Promise.all((products ?? []).map(async product => ({
    ...product,
    photoUrl: await photoUrlOrNull(product.photo_path),
  })));

  return (
    <main className="page-shell">
<section className="section-heading"><p className="eyebrow">{shop.name} · Seller workspace</p><h1>Manage products</h1><p className="muted">Add, edit, pause or remove products. Update stock and prices when they change.</p></section>
      {message && <p className="notice" role="status">{message}</p>}
      {shop.status !== 'active' && <p className="notice">Your shop is {shop.status}. Products can be prepared now but will not appear in the public marketplace until the shop is approved.</p>}
      <section className="auth-card auth-card-wide" id="add-product">
        <h2>Add a product</h2>
        <form action={addProduct} className="form-stack" encType="multipart/form-data">
          <label>Product name<input name="name" required minLength={2} maxLength={120}/></label>
          <label>Description<input name="description" maxLength={500}/></label>
          <label>Category<select name="categoryId" defaultValue=""><option value="">Other / not specified</option>{(categories ?? []).map(category => <option key={category.id} value={category.id}>{category.name_en}</option>)}</select></label>
          <label>Product photo (JPG, PNG or WebP)<PhotoInput name="productPhoto"/></label>
          <div className="form-grid">
            <label>Price (R)<input name="price" type="number" min="0" max="99999999.99" step="0.01" required/></label>
            <label>Stock quantity<input name="stockQuantity" type="number" min="0" max="1000000" step="1" defaultValue="0" required/></label>
          </div>
          <SubmitButton pendingText="Adding product…">Add product</SubmitButton>
        </form>
      </section>
      <section className="dashboard-grid seller-product-grid">
        {productsWithPhotos.map(product => {
          return <article className="feature-card" key={product.id}>
            <p className="eyebrow">{product.is_active ? 'Listed' : 'Hidden'}</p>
            {product.photoUrl && <Image className="seller-product-photo" src={product.photoUrl} alt={product.name} width={640} height={320} unoptimized/>}
            <form action={updateProduct} className="form-stack" encType="multipart/form-data">
              <input type="hidden" name="productId" value={product.id}/>
              <label>Product name<input name="name" required minLength={2} maxLength={120} defaultValue={product.name}/></label>
              <label>Description<input name="description" maxLength={500} defaultValue={product.description ?? ''}/></label>
              <label>Category<select name="categoryId" defaultValue={product.category_id ?? ''}><option value="">Other / not specified</option>{(categories ?? []).map(category => <option key={category.id} value={category.id}>{category.name_en}</option>)}</select></label>
              <label>Replace photo (optional)<PhotoInput name="productPhoto"/></label>
              <div className="form-grid">
                <label>Price (R)<input name="price" type="number" min="0" max="99999999.99" step="0.01" required defaultValue={product.price}/></label>
                <label>Stock<input name="stockQuantity" type="number" min="0" max="1000000" step="1" required defaultValue={product.stock_quantity}/></label>
              </div>
              <SubmitButton pendingText="Saving…">Save product</SubmitButton>
            </form>
            <div className="product-actions">
              <form action={setProductActive}><input type="hidden" name="productId" value={product.id}/><input type="hidden" name="active" value={product.is_active ? 'false' : 'true'}/><button className="button button-secondary" type="submit">{product.is_active ? 'Pause listing' : 'Resume listing'}</button></form>
              {product.stock_quantity > 0 && <form action={markProductSoldOut}><input type="hidden" name="productId" value={product.id}/><button className="button button-secondary" type="submit">Sold out</button></form>}
              <DeleteProductButton productId={product.id}/>
            </div>
          </article>;
        })}
        {!products?.length && <p className="empty-state">Your product catalogue is empty. Add your first product above.</p>}
      </section>
    </main>
  );
}
