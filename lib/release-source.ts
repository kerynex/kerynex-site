import android from "../public/releases/android.json";
import cli from "../public/releases/cli.json";
import desktop from "../public/releases/desktop.json";
import { githubReleases, metadataURL, parseGitHubRelease, parseRelease, type Product } from "./releases";

const local = { android, cli, desktop };

export async function loadRelease(product: Product, channel = "stable") {
  const configured = process.env.RELEASES_BASE_URL?.replace(/\/$/, "");
  const base = configured === "https://kerynex.codectn.com/releases" ? undefined : configured;
  const fallback = parseRelease(product, local[product]);
  if (!base && channel !== "stable") return fallback;
  try {
    const url = base
      ? metadataURL(product, base, channel)
      : `${githubReleases(product)}/latest/download/${product}.json`;
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return fallback;
    const manifest: unknown = await response.json();
    return base ? parseRelease(product, manifest) : parseGitHubRelease(product, manifest);
  } catch {
    return fallback;
  }
}
