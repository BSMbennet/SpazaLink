// Decides when a seller should hear and see a new-order alert. Pure, so it can be tested.

export type AlertState = { lastCount: number | null };

/**
 * Compare the number of orders waiting for the seller now with the last number seen.
 * The first reading never alerts, so opening the app with old orders waiting stays quiet.
 * A smaller number (orders answered) never alerts.
 */
export function nextAlertState(state: AlertState, count: number): { state: AlertState; alert: boolean; added: number } {
  if (!Number.isInteger(count) || count < 0) return { state, alert: false, added: 0 };
  if (state.lastCount === null) return { state: { lastCount: count }, alert: false, added: 0 };
  const added = Math.max(0, count - state.lastCount);
  return { state: { lastCount: count }, alert: added > 0, added };
}

export function alertText(added: number): string {
  return added === 1 ? 'New order! Open Orders to accept it.' : `${added} new orders! Open Orders to accept them.`;
}
