// The "Checked by SpazaLink" badge. It means an administrator looked at the seller's ID and shop photo.
// It is NOT a legal registration or food-safety approval, and the wording must never say so.

export const BADGE_TEXT = 'Checked by SpazaLink';
export const BADGE_EXPLANATION =
  'An administrator checked this seller’s ID and shop photo. This is not a municipal registration or a food-safety approval. Each seller is responsible for the safety of their own food.';

export type BadgeShop = { status?: string | null; verification_status?: string | null };

/** Show the badge only for a live shop whose verification an administrator has approved. */
export function showsCheckedBadge(shop: BadgeShop | null | undefined): boolean {
  return shop?.status === 'active' && shop?.verification_status === 'approved';
}
