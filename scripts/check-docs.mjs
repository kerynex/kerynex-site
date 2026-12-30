import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

import { checkExamples } from "./check-examples.mjs";

// HTTP status codes emitted by the Connect unary protocol.
const http = {
  Canceled: 499, Unknown: 500, InvalidArgument: 400, DeadlineExceeded: 504,
  NotFound: 404, AlreadyExists: 409, PermissionDenied: 403, ResourceExhausted: 429,
  FailedPrecondition: 400, Aborted: 409, OutOfRange: 400, Unimplemented: 501,
  Internal: 500, Unavailable: 503, DataLoss: 500, Unauthenticated: 401,
};
const read = (path) => readFileSync(path, "utf8");
const api = JSON.parse(read("public/api-data/api.json"));
const methods = new Set(api.services.flatMap((s) => s.methods.map((m) => s.name + "." + m.name)));
assert.deepEqual([...methods].filter((name) => name.startsWith("MediaService.")).sort(), [
  "MediaService.CompleteUpload", "MediaService.GetDownloadURL", "MediaService.PrepareUpload",
]);
const byPath = new Map(api.services.flatMap((s) => s.methods.map((m) => [m.httpPath, m])));
const errorsDir = "../kerynex-proto/errors";
const codes = new Map();
for (const file of readdirSync(errorsDir).filter((s) => s.endsWith(".go") && !s.endsWith("_test.go"))) {
  const source = read(join(errorsDir, file));
  for (const [, kind, number, name] of source.matchAll(/New\(connect\.Code(\w+),\s*(\d+),\s*"(\w+)"/g)) {
    assert(!codes.has(number), "Duplicate business error " + number);
    assert(http[kind], "Unknown Connect status " + kind);
    codes.set(number, { name, status: http[kind] });
  }
}
assert(methods.size && codes.size, "Generate API data and check out kerynex-proto first");
const pages = (locale) => readdirSync("content/docs/" + locale, { recursive: true })
  .filter((path) => path.endsWith(".mdx")).sort();
const docs = pages("en");
assert.deepEqual(docs, pages("zh-CN"), "Translated guide paths differ");
for (const locale of ["en", "zh-CN"]) {
  let json = 0, calls = 0;
  const documented = new Map();
  for (const page of docs) {
    const path = join("content/docs", locale, page);
    const source = read(path);
    const counts = checkExamples(page, source, byPath);
    json += counts.json;
    calls += counts.calls;
    for (const [, service, name] of source.matchAll(/\b(\w+Service)[./](\w+)/g)) {
      assert(methods.has(service + "." + name), path + ": unknown RPC " + service + "." + name);
    }
    if (page.endsWith("error-codes.mdx")) {
      for (const [, code, name, status] of source.matchAll(/^\| (\d+) \| `(\w+)` \| (\d+) \|/gm)) {
        assert(!documented.has(code), path + ": duplicate code " + code);
        documented.set(code, { name, status: Number(status) });
      }
    }
  }
  assert.equal(calls, 14, locale + ": update expected curl coverage");
  console.log(locale, json, "JSON examples and", calls, "curl requests checked");
  assert.deepEqual(documented, codes, locale + ": business error list differs from kerynex-proto");
}
console.log("Checked", docs.length * 2, "guides against", methods.size, "RPCs and", codes.size, "business errors");
