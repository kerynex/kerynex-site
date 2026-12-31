import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createReleaseCache } from "../available-release";
import { fromGitHub, loadRelease } from "../release-source";
import { githubReleases, parseGitHubRelease, products, type Product } from "../releases";

let dir: string;
const fetcher = vi.fn();

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "releases-"));
  vi.stubEnv("RELEASES_BASE_URL", "");
  vi.stubGlobal("fetch", fetcher.mockReset());
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

function fixture(product: Product, version = "1.2.3") {
  const names = {
    desktop: ["-arm64.dmg", "-x64.dmg", "-x64.AppImage"].map((suffix) =>
      `kerynex-desktop-${version}${suffix}`).concat(`kerynex-desktop-Setup-${version}.exe`),
    android: [`kerynex-android-${version}.apk`],
    server: [`kerynex-server-${version}-linux-x86_64.tar.gz`],
    cli: ["macos", "linux", "windows"].flatMap((os) => ["arm64", "x86_64"].map((arch) =>
      `kerynex-cli-${version}-${os}-${arch}.${os === "windows" ? "zip" : "tar.gz"}`)),
  };
  return {
    tag_name: "v" + version, draft: false, prerelease: false, published_at: "2026-12-30T22:30:12Z",
    assets: [...names[product], "SHA256SUMS"].map((name) => ({
      name, size: 100, state: "uploaded", digest: "sha256:" + "a".repeat(64),
      browser_download_url: `${githubReleases(product)}/download/v${version}/${name}`,
    })),
  };
}

it.each(products)("derives all %s downloads from a single GitHub response", async (product) => {
  const release = fixture(product);
  fetcher.mockResolvedValueOnce(Response.json(release));
  const manifest = await loadRelease(product);
  expect(fetcher).toHaveBeenCalledWith(
    `https://api.github.com/repos/kerynex/kerynex-${product}/releases/latest`,
    expect.objectContaining({ cache: "no-store" }),
  );
  expect(manifest.version).toBe("1.2.3");
  expect(manifest.release_date).toBe("2026-12-30");
  expect(manifest.assets.map((a) => a.download_url).sort()).toEqual(
    release.assets.slice(0, -1).map((a) => a.browser_download_url).sort(),
  );
  for (const asset of manifest.assets) {
    expect(asset.checksum_sha256).toBe("a".repeat(64));
    expect(asset.size_bytes).toBe(100);
  }
});

it.each(products)("coalesces requests and returns the new %s version on the first expired request", async (product) => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  const get = createReleaseCache(dir);
  fetcher.mockResolvedValueOnce(Response.json(fixture(product, "0.1.9")))
    .mockResolvedValueOnce(Response.json(fixture(product, "0.1.10")));
  const current = await get(product);
  expect(current.version).toBe("0.1.9");
  expect(await get(product)).toEqual(current);
  clock.mockReturnValue(1_300_001);
  const results = await Promise.all([get(product), get(product), get(product)]);
  expect(results.map((r) => r.version)).toEqual(["0.1.10", "0.1.10", "0.1.10"]);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(JSON.parse(await readFile(join(dir, product + ".json"), "utf8"))).toEqual(results[0]);
});

it("rejects drafts, prereleases, partial uploads, bad digests and mismatched assets", () => {
  const r = fixture("desktop");
  for (const change of [{ draft: true }, { prerelease: true }, { tag_name: "v1.2.3-beta" },
    { tag_name: "v01.2.3" }, { tag_name: "../other" }, { published_at: null },
    { assets: r.assets.slice(1) }, { assets: r.assets.slice(0, -1) }, { assets: [...r.assets, r.assets[0]] }]) {
    expect(() => fromGitHub("desktop", { ...r, ...change })).toThrow();
  }
  const url = r.assets[0].browser_download_url;
  for (const change of [{ state: "new" }, { digest: "sha256:bad" }, { size: 0 },
    { browser_download_url: url.replace("github.com", "example.org") },
    { browser_download_url: url.replace("arm64", "x64") },
    { browser_download_url: url.replace("/v1.2.3/", "/v1.0.0/") }]) {
    expect(() => fromGitHub("desktop", { ...r, assets: [{ ...r.assets[0], ...change }, ...r.assets.slice(1)] })).toThrow();
  }
  expect(() => fromGitHub("server", { ...fixture("server"), assets: fixture("server").assets.slice(0, 1) })).toThrow();
});

it("retains the latest good version across restarts, rate limits, timeouts and stale responses", async () => {
  const release = fixture("server", "0.1.10");
  fetcher.mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json(fixture("server", "0.1.9")))
    .mockResolvedValueOnce(Response.json(fixture("server", "0.2.0")));
  for (const version of ["0.1.10", "0.1.10", "0.1.10", "0.1.10", "0.2.0"]) {
    expect((await createReleaseCache(dir)("server")).version).toBe(version);
  }
});

it("does not trust corrupted snapshots or foreign download origins", async () => {
  const release = fromGitHub("android", fixture("android"));
  release.assets[0].download_url = "https://example.com/fake.apk";
  expect(() => parseGitHubRelease("android", release)).toThrow();
  await writeFile(join(dir, "android.json"), JSON.stringify(release));
  fetcher.mockRejectedValueOnce(new Error("offline"));
  expect((await createReleaseCache(dir)("android")).assets).toEqual([]);
});

it("keeps custom channels isolated from GitHub stable metadata", async () => {
  vi.stubEnv("RELEASES_BASE_URL", "https://example.org/releases");
  const manifest = fromGitHub("android", fixture("android"));
  fetcher.mockResolvedValueOnce(Response.json(manifest));
  expect(await createReleaseCache(dir)("android", "preview")).toEqual(manifest);
  expect(fetcher).toHaveBeenCalledWith("https://example.org/releases/android/channels/preview/android.json", expect.anything());
  expect((await createReleaseCache(dir)("server", "preview")).assets).toEqual([]);
});

it("refreshes all four products without a visitor and shares one timer across route bundles", async () => {
  const sync = vi.fn().mockResolvedValue({ version: "1.2.3" });
  vi.useFakeTimers();
  vi.stubGlobal("kerynexReleases", sync);
  vi.stubGlobal("kerynexReleaseTimer", undefined);
  try {
    vi.resetModules();
    const { startReleaseSync } = await import("../available-release");
    startReleaseSync();
    startReleaseSync();
    expect(sync.mock.calls.map(([name]) => name)).toEqual(products);
    vi.advanceTimersByTime(30_000);
    expect(sync.mock.calls.map(([name]) => name)).toEqual([...products, ...products]);
  } finally {
    vi.useRealTimers();
    vi.resetModules();
  }
});

it.each(products)("serves the same uncached %s manifest at both public URLs", async (product) => {
  const release = fromGitHub(product, fixture(product));
  vi.stubGlobal("kerynexReleases", vi.fn().mockResolvedValue(release));
  vi.resetModules();
  const { GET } = await import("../../app/releases/[...path]/route");
  for (const path of [[product + ".json"], [product, "channels", "stable", product + ".json"]]) {
    const response = await GET(new Request("https://example.org/"), { params: Promise.resolve({ path }) });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(release);
  }
  vi.resetModules();
});

it.each(["unknown.json", "android/channels/stable/cli.json", "server/channels/beta/server.json",
  "unknown/channels/stable/unknown.json"])("rejects invalid manifest routes: %s", async (route) => {
  const { GET } = await import("../../app/releases/[...path]/route");
  const response = await GET(new Request("https://example.org/"), {
    params: Promise.resolve({ path: route.split("/") }),
  });
  expect(response.status).toBe(404);
  expect(fetcher).not.toHaveBeenCalled();
});
