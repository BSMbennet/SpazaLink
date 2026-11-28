/**
 * The address used in email links. Preview deployments may not set NEXT_PUBLIC_APP_URL,
 * so fall back to the deployment's own address before the local development one.
 */
export function appOrigin(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}
