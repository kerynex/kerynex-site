import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "@/lib/navigation";

const canonical = createMiddleware(routing);
const explicit = createMiddleware({ ...routing, localePrefix: "always" });

export default function middleware(request: NextRequest) {
  // Keep published /en links and deployment probes on a direct 200 response.
  const path = request.nextUrl.pathname;
  return path === "/en" || path.startsWith("/en/") ? explicit(request) : canonical(request);
}

export const config = {
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
