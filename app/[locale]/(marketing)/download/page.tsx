import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DownloadClient } from "@/components/download/download-client";

import { serverRelease } from "@/lib/server-release";
import { availableRelease } from "@/lib/available-release";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("download");
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function DownloadPage() {
  const channel = process.env.RELEASE_CHANNEL || "stable";
  const [desktop, cli, android, server] = await Promise.all([
    availableRelease("desktop", channel), availableRelease("cli", channel), availableRelease("android", channel),
    serverRelease(),
  ]);
  return <DownloadClient desktop={desktop} cli={cli} android={android} server={server} />;
}
