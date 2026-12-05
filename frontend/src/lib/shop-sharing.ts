// Share link for a shop. The link opens the shop's own page, so a poster or WhatsApp message
// takes a buyer straight to that seller's products.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isShopId(value: string): boolean {
  return UUID.test(value);
}

export function shopUrl(origin: string, shopId: string): string {
  return `${origin.replace(/\/+$/, '')}/shop/${shopId}`;
}

/** Message a seller can send on WhatsApp. Plain text, no tracking. */
export function shopShareMessage(shopName: string, url: string): string {
  return `Order from ${shopName} on SpazaLink: ${url}`;
}

export function whatsappShareHref(shopName: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(shopShareMessage(shopName, url))}`;
}
