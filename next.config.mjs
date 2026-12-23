/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Our own resizer (app/api/img), not Vercel's optimiser: its free quota
    // runs out and then every new photo fails with 402.
    loader: 'custom',
    loaderFile: './lib/image-loader.ts',
  },
  async headers() {
    // Admin pages and actions: never stored by browsers or caches, never shown
    // inside other sites, address not passed on to other sites, not indexed.
    const adminHeaders = [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    return [
      { source: "/admin", headers: adminHeaders },
      { source: "/admin/:path*", headers: adminHeaders },
      { source: "/api/admin/:path*", headers: adminHeaders },
    ];
  },
  webpack: (config, { isServer }) => {
    // Exclude supabase functions from client build
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
      };
    }
    return config;
  },
};

export default nextConfig;
