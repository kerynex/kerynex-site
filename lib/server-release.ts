import { readFile } from "node:fs/promises";
import { join } from "node:path";

export function serverDownloads(version: unknown) {
  if (typeof version !== "string" || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) return null;
  const base = `https://github.com/kerynex/kerynex-server/releases/download/v${version}`;
  return {
    version,
    archive: `${base}/kerynex-server-${version}-linux-x86_64.tar.gz`,
    checksums: `${base}/SHA256SUMS`,
  };
}

// Operators can update the verified snapshot independently of the website build.
export async function serverRelease() {
  try {
    const file = join(process.cwd(), "public", "releases", "server.json");
    return serverDownloads(JSON.parse(await readFile(file, "utf8")).version);
  } catch {
    return null;
  }
}
