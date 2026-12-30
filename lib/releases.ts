export const products = ["cli", "desktop", "android"] as const;
export type Product = (typeof products)[number];

export interface ReleaseAsset {
  platform: string;
  arch: string;
  available: boolean;
  download_url: string;
  checksum_sha256: string;
  size_bytes: number;
}

export interface ProductRelease {
  version: string;
  release_date: string;
  assets: ReleaseAsset[];
}

export function parseRelease(product: Product, value: unknown): ProductRelease {
  const item = value as ProductRelease;
  if (!item || typeof item.version !== "string" || !/^(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}$/.test(item.version)
    || typeof item.release_date !== "string" || !Array.isArray(item.assets)) {
    throw new Error("Invalid release metadata");
  }
  const keys = new Set<string>();
  for (const asset of item.assets) {
    const key = asset.platform + "/" + asset.arch;
    const supported = product === "android"
      ? asset.platform === "android" && asset.arch === "universal"
      : ["macos", "linux", "windows"].includes(asset.platform) && ["x86_64", "arm64"].includes(asset.arch);
    if (!supported || keys.has(key) || typeof asset.available !== "boolean") throw new Error("Invalid release target");
    keys.add(key);
    if (!asset.available) continue;
    const url = new URL(asset.download_url);
    const suffix = product === "android" ? /\.apk$/i
      : product === "cli" ? (asset.platform === "windows" ? /\.zip$/ : /\.tar\.gz$/)
      : /\.(zip|dmg|exe|AppImage)$/i;
    if (item.version === "0.0.0" || !Number.isFinite(Date.parse(item.release_date)) ||
      url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !suffix.test(url.pathname) ||
      typeof asset.checksum_sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(asset.checksum_sha256) ||
      !Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0 ||
      (product === "cli" && asset.size_bytes > 128 * 1024 * 1024)) {
      throw new Error("Invalid release asset");
    }
  }
  return item;
}

export function metadataURL(product: Product, base: string, channel: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(channel) ||
      !/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[a-z0-9._~-]+)*\/?$/i.test(base)) {
    throw new Error("Invalid releases base URL or channel");
  }
  return base.replace(/\/$/, "") + "/" + product + "/channels/" + channel + "/" + product + ".json";
}

export function githubReleases(product: Product) {
  return `https://github.com/kerynex/kerynex-${product}/releases`;
}

// A manifest may only link back to the same product, version and target.
export function parseGitHubRelease(product: Product, value: unknown): ProductRelease {
  const release = parseRelease(product, value);
  const { version } = release;
  if (!release.assets.length) throw new Error("Missing GitHub assets");
  for (const asset of release.assets) {
    const { platform, arch } = asset;
    const desktop: Record<string, string> = {
      "macos/arm64": `kerynex-desktop-${version}-arm64.dmg`,
      "macos/x86_64": `kerynex-desktop-${version}-x64.dmg`,
      "linux/x86_64": `kerynex-desktop-${version}-x64.AppImage`,
      "windows/x86_64": `kerynex-desktop-Setup-${version}.exe`,
    };
    const name = product === "android" ? `kerynex-android-${version}.apk`
      : product === "desktop" ? desktop[`${platform}/${arch}`]
      : `kerynex-cli-${version}-${platform}-${arch}.${platform === "windows" ? "zip" : "tar.gz"}`;
    if (!asset.available || !name || asset.download_url !== `${githubReleases(product)}/download/v${version}/${name}`) {
      throw new Error("Unexpected GitHub release asset");
    }
  }
  return release;
}
