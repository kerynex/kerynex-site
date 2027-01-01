import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./lib/i18n.ts");
const withMDX = createMDX();

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return ["", "/en", "/zh-CN"].flatMap(prefix => [`${prefix}/help`, `${prefix}/delete-account`]).map(source => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; form-action 'self'; connect-src 'self'; base-uri 'none'" },
      ],
    }));
  },
  // Preserve the loopback host so locale rewrites stay internal on IPv4 deployments.
  skipMiddlewareUrlNormalize: true,
  outputFileTracingIncludes: {
    "/install.sh": ["./lib/install-scripts/install.sh"],
    "/install.ps1": ["./lib/install-scripts/install.ps1"],
  },
};

export default withMDX(withNextIntl(nextConfig));
