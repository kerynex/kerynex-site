// Probe public pages without submitting forms or sending verification codes.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";
import assert from "node:assert/strict";

const live = process.argv.includes("--public");
let origin = "https://kerynex.codectn.com";
let server;

async function boot() {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  origin = "http://127.0.0.1:" + port;
  server = spawn(process.execPath, [".next/standalone/server.js"], {
    env: { ...process.env, PORT: String(port), HOSTNAME: "127.0.0.1" },
    stdio: "inherit",
  });
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Site exited during startup");
    try {
      const res = await fetch(origin + "/help", { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000) });
      if (res.status < 500) return;
    } catch { /* Server is starting. */ }
    await delay(100);
  }
  throw new Error("Site did not start");
}

async function check(prefix, path) {
  const route = prefix + path;
  let url = new URL(route, origin);
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    if ([301, 302, 307, 308].includes(res.status)) {
      url = new URL(res.headers.get("location"), url);
      assert.equal(url.origin, origin);
      continue;
    }
    assert.equal(res.status, 200, route + " HTTP " + res.status);
    const html = await res.text();
    const zh = prefix === "/zh-CN";
    assert.match(html, zh ? /<html[^>]*lang="zh-CN"/ : /<html[^>]*lang="en"/);
    assert.match(html, /Kerynex/);
    if (path.startsWith("/docs/")) {
      assert.ok(html.includes("/help") && html.includes("/delete-account"), route);
    } else {
      const deleting = path === "/delete-account";
      assert.ok(html.includes('data-help-mode="' + (deleting ? "delete" : "support") + '"'), route);
      assert.ok(html.includes(deleting ? (zh ? "注销 Kerynex 账号" : "Delete your Kerynex account")
        : (zh ? "私密求助与申诉" : "Private help and appeals")), route);
      assert.match(html, /type="email"/);
      assert.equal(res.headers.get("referrer-policy"), "no-referrer");
      assert.equal(res.headers.get("x-frame-options"), "DENY");
      const policy = res.headers.get("content-security-policy") ?? "";
      for (const directive of ["frame-ancestors 'none'", "form-action 'self'", "connect-src 'self'"]) {
        assert.ok(policy.includes(directive), route + " missing " + directive);
      }
    }
    console.log("PASS", route);
    return;
  }
  throw new Error("Redirect loop on " + route);
}

try {
  if (!live) await boot();
  for (const prefix of ["", "/en", "/zh-CN"]) {
    for (const path of ["/help", "/delete-account", "/docs/support", "/docs/service"]) {
      try { await check(prefix, path); }
      catch (error) {
        console.error("FAIL", prefix + path, error.name, error.actual && typeof error.actual === "number" ? error.actual : "");
        process.exitCode = 1;
      }
    }
  }
} finally {
  if (server && server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
