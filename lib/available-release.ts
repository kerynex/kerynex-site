import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadRelease, manifestBase } from "./release-source";
import { parseGitHubRelease, products, type Product, type ProductRelease } from "./releases";

const interval = 5 * 60_000;
const unavailable: ProductRelease = { version: "0.0.0", release_date: "", assets: [] };

interface Entry {
  value?: ProductRelease;
  pending?: Promise<ProductRelease>;
  expires: number;
}

function isOlder(candidate: string, current: string) {
  const parts = current.split(".");
  for (const [index, part] of candidate.split(".").entries()) {
    const other = parts[index];
    if (part.length !== other.length) return part.length < other.length;
    if (part !== other) return part < other;
  }
  return false;
}

async function save(directory: string, file: string, value: ProductRelease) {
  await mkdir(directory, { recursive: true });
  const tmp = file + "." + randomUUID();
  try {
    await writeFile(tmp, JSON.stringify(value), { flag: "wx" });
    await rename(tmp, file);
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

export function createReleaseCache(directory: string) {
  const entries = new Map<string, Entry>();

  async function refresh(product: Product, channel: string, entry: Entry) {
    const github = !manifestBase(product) && channel === "stable";
    const file = join(directory, product + ".json");
    if (github && !entry.value) {
      try {
        entry.value = parseGitHubRelease(product, JSON.parse(await readFile(file, "utf8")));
      } catch {
        // A fresh deployment may have no last-known-good record yet.
      }
    }
    try {
      const fresh = await loadRelease(product, channel);
      if (!fresh.assets.length || (github && entry.value && isOlder(fresh.version, entry.value.version))) {
        return entry.value ?? unavailable;
      }
      if (github && JSON.stringify(entry.value) !== JSON.stringify(fresh)) {
        try {
          await save(directory, file, fresh);
        } catch {
          console.warn(`Cannot persist ${product} release cache`);
        }
      }
      entry.value = fresh;
    } catch {
      console.warn(`Could not refresh ${product} release, retaining verified downloads`);
    }
    return entry.value ?? unavailable;
  }

  return function get(product: Product, channel = "stable"): Promise<ProductRelease> {
    const key = [product, channel, manifestBase(product)].join("/");
    let entry = entries.get(key);
    if (!entry) {
      entry = { expires: 0 };
      entries.set(key, entry);
    }
    if (entry.pending) return entry.pending;
    if (Date.now() < entry.expires) return Promise.resolve(entry.value ?? unavailable);
    // Reserve the refresh before any file or network I/O. The first caller
    // after expiry must also see the result, even when a disk copy exists.
    entry.expires = Date.now() + interval;
    entry.pending = refresh(product, channel, entry).finally(() => { entry.pending = undefined; });
    return entry.pending;
  };
}

// Next.js bundles instrumentation, pages and route handlers separately.
const shared = globalThis as typeof globalThis & {
  kerynexReleases?: ReturnType<typeof createReleaseCache>;
  kerynexReleaseTimer?: NodeJS.Timeout;
};
export const availableRelease = shared.kerynexReleases ??= createReleaseCache(
  join(process.cwd(), ".next", "cache", "kerynex-releases"),
);

export function startReleaseSync() {
  if (shared.kerynexReleaseTimer) return;
  const sync = () => {
    for (const product of products) {
      if (!manifestBase(product)) void availableRelease(product);
    }
  };
  sync();
  shared.kerynexReleaseTimer = setInterval(sync, 30_000);
  shared.kerynexReleaseTimer.unref();
}
