/**
 * Where the API lives. With NEXT_PUBLIC_API_PROXY=true the site reaches it through its own address (next.config.ts
 * forwards /api/* to the real server), so the browser only ever talks to one origin and the login cookie is first-party.
 * Otherwise: NEXT_PUBLIC_API_URL when set, the hosted server in production, the local one in development.
 */
export const API_BASE: string =
  process.env.NEXT_PUBLIC_API_PROXY === 'true'
    ? ''
    : (
        process.env.NEXT_PUBLIC_API_URL ||
        (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')
      ).replace(/\/+$/, '');
