import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRelease } from "./release-source";
import { parseGitHubRelease, type Product, type ProductRelease } from "./releases";

interface CachedRelease {
  value?: ProductRelease;
  pending?: Promise<ProductRelease>;
  expires: number;
}

const cache = new Map<string, CachedRelease>();

// Standalone deployments can ship verified copies of the public manifests.
// Keep the last good response during outages, without writing to the app tree.
async function snapshot(product: Product, channel: string) {
  if (channel !== "stable" || process.env.RELEASES_BASE_URL) return;
  try {
    const path = join(process.cwd(), "public", "releases", product + ".json");
    return parseGitHubRelease(product, JSON.parse(await readFile(path, "utf8")));
  } catch {
    return;
  }
}

// GitHub's latest redirect can briefly lag behind a verified deployment.
function isOlder(candidate: string, current: string) {
  const parts = current.split(".");
  for (const [index, part] of candidate.split(".").entries()) {
    const other = parts[index];
    if (part.length !== other.length) return part.length < other.length;
    if (part !== other) return part < other;
  }
  return false;
}

export async function availableRelease(product: Product, channel = "stable"): Promise<ProductRelease> {
  const key = product + "/" + channel;
  const entry: CachedRelease = cache.get(key) ?? { expires: 0 };
  cache.set(key, entry);
  if (!entry.value && !entry.pending) {
    const bundled = await snapshot(product, channel);
    entry.value ??= bundled;
  }
  if (!entry.pending && entry.expires <= Date.now()) {
    entry.pending = (async () => {
      const fresh = await loadRelease(product, channel);
      const stale = entry.value && channel === "stable" && !process.env.RELEASES_BASE_URL
        && isOlder(fresh.version, entry.value.version);
      const usable = fresh.assets.length > 0 && !stale;
      if (usable || !entry.value) entry.value = fresh;
      entry.expires = Date.now() + (usable ? 300_000 : 60_000);
      return entry.value;
    })().finally(() => { entry.pending = undefined; });
  }
  if (entry.value) return entry.value;
  return entry.pending!;
}
