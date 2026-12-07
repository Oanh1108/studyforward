/**
 * Public address of the site, used for canonical links and social-share metadata.
 * Set NEXT_PUBLIC_SITE_URL to the real domain in Vercel; otherwise the production URL Vercel provides is used,
 * and localhost in local development.
 */
export const siteUrl: string =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
