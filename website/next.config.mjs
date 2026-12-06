const apiUrl = process.env.API_URL || "http://localhost:3002";

export default {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1", "replycate.cfd"],
  experimental: { proxyTimeout: 250_000, proxyClientMaxBodySize: "11mb" },
  async headers() {
    return [{
      source: "/widget/frame.html",
      headers: [{
        key: "Content-Security-Policy",
        value: "default-src 'none'; script-src 'self'; style-src 'self' https: http://localhost:* http://127.0.0.1:*; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'",
      }],
    }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};
