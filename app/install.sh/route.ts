import { metadataURL } from "@/lib/releases";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PLACEHOLDER = "__RELEASES_URL_PLACEHOLDER__";
const RELEASES_BASE_URL = process.env.RELEASES_BASE_URL;
const RELEASE_CHANNEL = process.env.RELEASE_CHANNEL || "stable";

const template = readFileSync(join(process.cwd(), "lib", "install-scripts", "install.sh"), "utf-8");

export function GET() {
  const releasesUrl = metadataURL("cli", RELEASES_BASE_URL || "https://kerynex.codectn.com/releases", RELEASE_CHANNEL);
  const body = template.replaceAll(PLACEHOLDER, releasesUrl);

  return new Response(body, {
    headers: {
      "Content-Type": "text/x-shellscript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
