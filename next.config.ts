import type { NextConfig } from "next";
const accounts =
  process.env.NEXT_PUBLIC_ENABLE_ACCOUNTS === "true" &&
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 3 },
  async redirects() {
    return accounts
      ? []
      : ["/auth", "/app/:path*"].map((source) => ({
          source,
          destination: "/",
          permanent: false,
        }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default config;
