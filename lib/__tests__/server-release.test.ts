import { expect, it } from "vitest";
import { serverDownloads, serverRelease } from "../server-release";

it("links the Linux archive and checksums from the same stable server release", async () => {
  const server = await serverRelease();
  expect(server).not.toBeNull();
  const base = `https://github.com/kerynex/kerynex-server/releases/download/v${server?.version}`;
  expect(server?.archive).toBe(`${base}/kerynex-server-${server?.version}-linux-x86_64.tar.gz`);
  expect(server?.checksums).toBe(`${base}/SHA256SUMS`);
});

it("rejects malformed versions and prereleases", () => {
  for (const value of ["1.2.3-beta", "01.2.3", "v1.2.3", "../archive", null, 123]) {
    expect(serverDownloads(value)).toBeNull();
  }
});
