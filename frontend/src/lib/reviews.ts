// Rating maths and input checks for reviews. Pure functions, so they can be tested without a database.

/** "1" to "5" -> number. Anything else is null. */
export function parseRating(input: string): number | null {
  return /^[1-5]$/.test(input) ? Number(input) : null;
}

export type RatingSummary = { count: number; average: number | null };

/** Average to one decimal place. Null when there are no ratings, so "0.0 stars" is never shown. */
export function summariseRatings(ratings: Array<number | string>): RatingSummary {
  const valid = ratings.map(Number).filter(value => Number.isInteger(value) && value >= 1 && value <= 5);
  if (valid.length === 0) return { count: 0, average: null };
  const average = valid.reduce((sum, value) => sum + value, 0) / valid.length;
  return { count: valid.length, average: Math.round(average * 10) / 10 };
}

export function ratingsByShop(rows: Array<{ shop_id: string; rating: number | string }>): Map<string, RatingSummary> {
  const grouped = new Map<string, number[]>();
  for (const row of rows) {
    const list = grouped.get(row.shop_id) ?? [];
    list.push(Number(row.rating));
    grouped.set(row.shop_id, list);
  }
  return new Map([...grouped].map(([shopId, list]) => [shopId, summariseRatings(list)]));
}

export function ratingLabel(summary: RatingSummary | undefined): string | null {
  if (!summary || summary.average === null) return null;
  return `★ ${summary.average.toFixed(1)} (${summary.count} ${summary.count === 1 ? 'review' : 'reviews'})`;
}
