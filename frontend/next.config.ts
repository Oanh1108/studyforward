import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A second build can live beside the main one (NEXT_DIST_DIR=.next-e2e), for browser tests run next to a dev server.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Phones and iPads on the home network open the dev site by this computer's address (npm run dev:lan); without this the
  // dev server refuses their requests for its scripts. Only the development server looks at it.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.trycloudflare.com', '*.ngrok-free.app', ...(process.env.DEV_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean) ?? [])],
  // With NEXT_PUBLIC_API_PROXY=true the browser calls /api/* on this site and the server forwards it (see lib/apiBase.ts).
  // Route handlers under app/api (the video upload) are matched first.
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_PROXY !== 'true') return [];
    const target = (process.env.API_PROXY_TARGET || 'https://studyforward.onrender.com').replace(/\/+$/, '');
    return [
      { source: '/api/:path*', destination: `${target}/api/:path*` },
      { source: '/uploads/:path*', destination: `${target}/uploads/:path*` },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },
};

export default nextConfig;
