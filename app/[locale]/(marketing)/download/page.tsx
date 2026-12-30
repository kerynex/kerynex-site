import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DownloadClient } from "@/components/download/download-client";

import { metadataURL, parseRelease, type Product, type ProductRelease } from "@/lib/releases";

const base = process.env.RELEASES_BASE_URL;
const channel = process.env.RELEASE_CHANNEL || "stable";

async function loadRelease(product: Product): Promise<ProductRelease> {
  if (base) {
    const url = metadataURL(product, base, channel);
    try {
      const response = await fetch(url, { next: { revalidate: 60 }, signal: AbortSignal.timeout(5000) });
      if (response.ok) return parseRelease(product, await response.json());
    } catch {
      // Use a validated local manifest when the remote service is unavailable.
    }
  }
  const path = join(process.cwd(), "public", "releases", product + ".json");
  return parseRelease(product, JSON.parse(readFileSync(path, "utf8")));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("download");
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function DownloadPage() {
  const [desktop, cli, android] = await Promise.all([loadRelease("desktop"), loadRelease("cli"), loadRelease("android")]);
  return <DownloadClient desktop={desktop} cli={cli} android={android} />;
}
