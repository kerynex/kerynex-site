import { afterEach, expect, it, vi } from "vitest";
import { loadRelease } from "../release-source";
import { githubReleases, parseGitHubRelease, type Product } from "../releases";

function fixture(product: Product, platform: string, arch: string, file: string, version = "1.2.3") {
  return {
    version, release_date: "2026-01-01",
    assets: [{ platform, arch, available: true, size_bytes: 100, checksum_sha256: "a".repeat(64),
      download_url: `${githubReleases(product)}/download/v${version}/${file}` }],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ["desktop", "macos", "arm64", "kerynex-desktop-1.2.3-arm64.dmg"],
  ["desktop", "macos", "x86_64", "kerynex-desktop-1.2.3-x64.dmg"],
  ["desktop", "linux", "x86_64", "kerynex-desktop-1.2.3-x64.AppImage"],
  ["desktop", "windows", "x86_64", "kerynex-desktop-Setup-1.2.3.exe"],
  ["android", "android", "universal", "kerynex-android-1.2.3.apk"],
  ["cli", "linux", "arm64", "kerynex-cli-1.2.3-linux-arm64.tar.gz"],
  ["cli", "windows", "x86_64", "kerynex-cli-1.2.3-windows-x86_64.zip"],
] as const)("loads %s for %s/%s from a stable GitHub release", async (product, platform, arch, file) => {
  vi.stubEnv("RELEASES_BASE_URL", "");
  const manifest = fixture(product, platform, arch, file);
  const fetcher = vi.fn().mockResolvedValue(Response.json(manifest));
  vi.stubGlobal("fetch", fetcher);
  expect(await loadRelease(product)).toEqual(manifest);
  expect(fetcher).toHaveBeenCalledWith(
    `https://github.com/kerynex/kerynex-${product}/releases/latest/download/${product}.json`,
    expect.objectContaining({ cache: "no-store" }),
  );
});

it("rejects foreign origins, swapped architectures, repositories and versions", () => {
  const manifest = fixture("cli", "linux", "arm64", "kerynex-cli-1.2.3-linux-arm64.tar.gz");
  const asset = manifest.assets[0];
  for (const [part, invalid] of [["github.com", "example.org"], ["arm64", "x86_64"],
    ["kerynex/kerynex-cli", "other/repo"], ["/v1.2.3/", "/v1.2.2/"]]) {
    expect(() => parseGitHubRelease("cli", {
      ...manifest, assets: [{ ...asset, download_url: asset.download_url.replace(part, invalid) }],
    })).toThrow();
  }
});

it("uses a validated local fallback on errors without claiming a package is available", async () => {
  vi.stubEnv("RELEASES_BASE_URL", "");
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ assets: [] })).mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  for (const product of ["android", "cli", "desktop"] as const) {
    expect((await loadRelease(product)).assets).toEqual([]);
  }
});

it("retains custom release channels for self-hosted sites", async () => {
  vi.stubEnv("RELEASES_BASE_URL", "https://example.org/releases");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ version: "0.0.0", release_date: "", assets: [] }));
  vi.stubGlobal("fetch", fetcher);
  await loadRelease("desktop", "preview");
  expect(fetcher).toHaveBeenCalledWith("https://example.org/releases/desktop/channels/preview/desktop.json", expect.anything());
});

it("coalesces concurrent requests and keeps good metadata through a GitHub outage", async () => {
  vi.stubEnv("RELEASES_BASE_URL", "");
  const { availableRelease } = await import("../available-release");
  const manifest = fixture("cli", "macos", "arm64", "kerynex-cli-1.2.3-macos-arm64.tar.gz");
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(manifest)).mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  try {
    const results = await Promise.all([availableRelease("cli"), availableRelease("cli")]);
    expect(results).toEqual([manifest, manifest]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(1_301_000);
    expect(await availableRelease("cli")).toEqual(manifest);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(await availableRelease("cli")).toEqual(manifest);
  } finally {
    clock.mockRestore();
  }
});

it("keeps a newer stable snapshot when GitHub lags, then accepts a newer release", async () => {
  vi.resetModules();
  vi.stubEnv("RELEASES_BASE_URL", "");
  const release = (version: string) =>
    fixture("cli", "macos", "arm64", `kerynex-cli-${version}-macos-arm64.tar.gz`, version);
  const bundled = release("0.1.10");
  const next = release("0.2.0");
  vi.doMock("node:fs/promises", () => ({ readFile: async () => JSON.stringify(bundled) }));
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(release("0.1.9")))
    .mockResolvedValueOnce(Response.json(next));
  vi.stubGlobal("fetch", fetcher);
  const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  try {
    const { availableRelease } = await import("../available-release");
    expect(await availableRelease("cli")).toEqual(bundled);
    await new Promise((resolve) => setImmediate(resolve));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await availableRelease("cli")).toEqual(bundled);
    clock.mockReturnValue(1_061_000);
    expect(await availableRelease("cli")).toEqual(bundled);
    await vi.waitFor(async () => expect(await availableRelease("cli")).toEqual(next));
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
    vi.doUnmock("node:fs/promises");
    vi.resetModules();
  }
});
