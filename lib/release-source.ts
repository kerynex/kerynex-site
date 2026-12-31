import { githubReleases, metadataURL, parseGitHubRelease, parseRelease, type Product, releaseTargets } from "./releases";

export function manifestBase(product: Product) {
  const base = process.env.RELEASES_BASE_URL?.replace(/\/$/, "");
  return product === "server" || base === "https://kerynex.codectn.com/releases" ? undefined : base;
}

interface GitHubAsset {
  name: string;
  browser_download_url: string;
  state: string;
  digest: string;
  size: number;
}

export function fromGitHub(product: Product, value: unknown) {
  const release = value as {
    tag_name: string; draft: boolean; prerelease: boolean; published_at: string; assets: GitHubAsset[];
  };
  if (release?.draft !== false || release.prerelease !== false || !Array.isArray(release.assets) ||
    typeof release.tag_name !== "string" || !/^v(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(release.tag_name) ||
    typeof release.published_at !== "string" || !Number.isFinite(Date.parse(release.published_at))) {
    throw new Error("Expected a published stable release");
  }

  const version = release.tag_name.slice(1);
  const base = `${githubReleases(product)}/download/${release.tag_name}/`;
  function uploaded(name: string) {
    const matches = release.assets.filter((item) => item.name === name);
    const asset = matches[0];
    if (matches.length !== 1 || asset.state !== "uploaded" || asset.browser_download_url !== base + name ||
      !Number.isSafeInteger(asset.size) || asset.size <= 0 || typeof asset.digest !== "string" ||
      !/^sha256:[a-f0-9]{64}$/i.test(asset.digest)) {
      throw new Error(`Missing or invalid release file: ${name}`);
    }
    return asset;
  }

  uploaded("SHA256SUMS");
  const assets = releaseTargets(product, version).map(([platform, arch, name]) => {
    const asset = uploaded(name);
    return {
      platform, arch, available: true, download_url: asset.browser_download_url,
      checksum_sha256: asset.digest.slice(7), size_bytes: asset.size,
    };
  });
  return parseGitHubRelease(product, { version, release_date: release.published_at.slice(0, 10), assets });
}

export async function loadRelease(product: Product, channel = "stable") {
  const base = manifestBase(product);
  if (!base && channel !== "stable") throw new Error("Unknown GitHub release channel");
  const url = base
    ? metadataURL(product, base, channel)
    : `https://api.github.com/repos/kerynex/kerynex-${product}/releases/latest`;
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Release lookup failed (HTTP ${response.status})`);
  const data: unknown = await response.json();
  return base ? parseRelease(product, data) : fromGitHub(product, data);
}
