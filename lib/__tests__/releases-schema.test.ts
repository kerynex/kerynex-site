import { expect, it } from "vitest";
import { parseRelease, metadataURL } from "../releases";

it("rejects misleading downloads and ambiguous platforms", () => {
  const target = {
    platform: "android", arch: "universal", download_url: "https://example.org/client.apk",
    available: true, checksum_sha256: "a".repeat(64), size_bytes: 123
  };
  const release = { version: "0.1.0", release_date: "2026-01-01", assets: [target] };
  expect(parseRelease("android", release)).toEqual(release);
  for (const invalid of [{ checksum_sha256: "" }, { size_bytes: -1 }, { download_url: "http://example.org/client.apk" }]) {
    expect(() => parseRelease("android", { ...release, assets: [{ ...target, ...invalid }] })).toThrow();
  }
  expect(() => parseRelease("android", { ...release, assets: [target, target] })).toThrow();
  expect(() => parseRelease("desktop", release)).toThrow();
  expect(metadataURL("cli", "https://example.org/releases/", "stable")).toBe("https://example.org/releases/cli/channels/stable/cli.json");
  expect(() => metadataURL("cli", "https://example.org", "../dev")).toThrow();
});

it("rejects CLI packages the installers cannot consume", () => {
  const linux = {
    platform: "linux", arch: "x86_64", available: true,
    download_url: "https://example.org/cli.tar.gz", checksum_sha256: "f".repeat(64), size_bytes: 123,
  };
  const windows = { ...linux, platform: "windows", download_url: "https://example.org/cli.zip" };
  const valid = { version: "1.2.3", release_date: "2026-01-01", assets: [linux, windows] };
  expect(parseRelease("cli", valid)).toEqual(valid);
  for (const invalid of [
    { ...linux, download_url: windows.download_url },
    { ...windows, download_url: linux.download_url },
    { ...linux, size_bytes: 128 * 1024 * 1024 + 1 },
  ]) {
    expect(() => parseRelease("cli", { ...valid, assets: [invalid] })).toThrow();
  }
  expect(() => parseRelease("cli", { ...valid, version: "01.2.3" })).toThrow();
  expect(() => parseRelease("cli", { ...valid, assets: [linux, { ...linux, available: false }] })).toThrow();
});
