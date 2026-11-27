import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  webpack(config) {
    config.module.rules.push({
      enforce: "pre",
      include: /[\/]src[\/]app[\/]globals\.css$/,
      use: ["@tailwindcss/turbopack"],
    });
    return config;
  },
  experimental: { useTypeScriptCli: false },
  poweredByHeader: false,
  devIndicators: false,
  // Resolve project metadata and not-found status before committing the response.
  htmlLimitedBots: /.*/,
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/Pages/Proiecte.html", destination: "/projects", permanent: true },
      { source: "/Pages/Despre.html", destination: "/about", permanent: true },
      { source: "/Pages/Contact.html", destination: "/contact", permanent: true },
      { source: "/Pictures/Avatar.jpg", destination: "/brand/portrait.jpg", permanent: true },
    ];
  },
  async headers() {
    const connect = new Set(["'self'"]);
    if (process.env.NODE_ENV !== "production") connect.add("ws:");
    try {
      const account = process.env.R2_ACCOUNT_ID;
      const endpoint = process.env.R2_ENDPOINT || (account && `https://${account}.r2.cloudflarestorage.com`);
      if (endpoint) connect.add(new URL(endpoint).origin);
    } catch {
      // Invalid Storage URLs are rejected by the upload action.
    }
    const script = process.env.NODE_ENV === "production" ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' 'unsafe-eval'";
    const policy = [
      "default-src 'self'", `script-src ${script}`, "style-src 'self' 'unsafe-inline'",
      "img-src 'self' https: data: blob:", "font-src 'self' data:", "media-src 'self' https: blob:",
      `connect-src ${[...connect].join(" ")}`, "frame-ancestors 'none'", "object-src 'none'",
      "base-uri 'self'", "form-action 'self'", "frame-src 'none'",
    ].join("; ");
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: policy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ...(process.env.NODE_ENV === "production" ? [{key:"Strict-Transport-Security",value:"max-age=31536000"}] : []),
      ],
    },{
      source: "/admin/:path*",
      headers: [
        {key:"Cache-Control",value:"private, no-store"},
        {key:"X-Robots-Tag",value:"noindex, nofollow"},
      ],
    }];
  },
};

export default createNextIntlPlugin()(nextConfig);
