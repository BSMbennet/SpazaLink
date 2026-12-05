import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCartButton } from '@/components/add-to-cart-button';
import { BADGE_EXPLANATION, BADGE_TEXT, showsCheckedBadge } from '@/lib/badge';
import { photoUrlOrNull } from '@/lib/r2';
import { ratingLabel, summariseRatings } from '@/lib/reviews';
import { isShopId } from '@/lib/shop-sharing';
import { createClient } from '@/lib/supabase/server';

type PageProps = { params: Promise<{ id: string }> };

const SHOP_FIELDS = 'id,name,description,photo_path,phone,address_text,area,status,verification_status,offers_collection,offers_delivery,delivery_fee,is_open';

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isShopId(id)) return { title: 'Shop not found' };
  const supabase = await createClient();
  const { data: shop } = await supabase.from('shops').select('name,area').eq('id', id).eq('status', 'active').maybeSingle();
  return { title: shop ? `${shop.name}, ${shop.area}` : 'Shop not found' };
}

export default async function ShopPage({ params }: PageProps) {
  const { id } = await params;
  if (!isShopId(id)) notFound();

  const supabase = await createClient();
  const { data: shop } = await supabase.from('shops').select(SHOP_FIELDS).eq('id', id).eq('status', 'active').maybeSingle();
  if (!shop) notFound();

  const [{ data: products, error }, { data: reviewRows }] = await Promise.all([
    supabase.from('products').select('id,name,description,price,stock_quantity,photo_path').eq('shop_id', shop.id).eq('is_active', true).gt('stock_quantity', 0).order('name'),
    supabase.from('reviews').select('rating').eq('shop_id', shop.id),
  ]);
  const rating = ratingLabel(summariseRatings((reviewRows ?? []).map(row => row.rating)));
  const shopPhotoUrl = await photoUrlOrNull(shop.photo_path);
  const items = await Promise.all((products ?? []).map(async product => ({ ...product, photoUrl: await photoUrlOrNull(product.photo_path) })));
  const closed = !shop.is_open;

  return <main className="page-shell">
    <section className="section-heading shop-header">
      {shopPhotoUrl && <Image className="seller-shop-photo" src={shopPhotoUrl} alt="" width={96} height={96} unoptimized/>}
      <p className="eyebrow">{shop.area}</p>
      <h1>{shop.name}</h1>
      {shop.description && <p className="muted">{shop.description}</p>}
      <p className="muted-small">{[shop.address_text, rating, shop.phone].filter(Boolean).join(' · ')}</p>
      {showsCheckedBadge(shop) && <p className="status-pill" title={BADGE_EXPLANATION}>✓ {BADGE_TEXT}</p>}
      <p className="muted-small">{shop.offers_collection ? 'Collect your order from the shop.' : ''}{shop.offers_delivery ? ` Delivery available, R ${Number(shop.delivery_fee).toFixed(2)}.` : ''} You pay cash when you collect.</p>
    </section>
    {closed && <p className="notice" role="status"><strong>This shop is closed right now.</strong> You can look at the products, but you cannot order until the seller opens again.</p>}
    {error
      ? <p className="notice notice-error" role="alert">We could not load this shop’s products. Check your network and try again.</p>
      : items.length
        ? <div className="product-grid">{items.map(product => {
          const lowStock = product.stock_quantity <= 3;
          return <article className="product-card" key={product.id}>
            {product.photoUrl ? <Image className="market-product-photo" src={product.photoUrl} alt={product.name} width={640} height={480} unoptimized/> : <div className="product-placeholder" aria-hidden="true">{product.name.slice(0, 1).toUpperCase()}</div>}
            <div className="product-content">
              <h2>{product.name}</h2>
              <p className="price">R {Number(product.price).toFixed(2)}</p>
              <p className={lowStock ? 'muted-small stock-low' : 'muted-small'}>{lowStock ? `Only ${product.stock_quantity} left` : `${product.stock_quantity} available`}</p>
              <AddToCartButton productId={product.id} productName={product.name} price={Number(product.price)} stock={product.stock_quantity} shopId={shop.id} shopName={shop.name} deliveryFee={Number(shop.delivery_fee)} offersCollection={shop.offers_collection} offersDelivery={shop.offers_delivery} closed={closed}/>
            </div>
          </article>;
        })}</div>
        : <div className="empty-state"><h2>No products to order right now.</h2><p>This seller has nothing in stock at the moment. Please check again later.</p></div>}
    <p className="form-foot"><Link href="/marketplace" className="text-link">See all shops</Link></p>
  </main>;
}
