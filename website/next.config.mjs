const apiUrl = process.env.API_URL || "http://localhost:3002";

/** @type {import('next').NextConfig} */
export default {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { proxyTimeout: 250_000 },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};
