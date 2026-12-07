import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import manifest from "@/app/manifest";
import { buildBrandIconResponse } from "@/lib/pwaIcon";

// `npm test` always runs from the package root (the TS loader relies on it too).
const projectRoot = process.cwd();

function readProjectFile(relativePath: string): string {
  return readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("manifest declares the dashboard shell with every PWA icon variant", () => {
  const result = manifest();

  assert.equal(result.id, "/dashboard");
  assert.equal(result.start_url, "/dashboard");
  assert.equal(result.display, "standalone");

  const icons = result.icons ?? [];
  const findIcon = (sizes: string, purpose: string) =>
    icons.find((icon) => icon.sizes === sizes && icon.purpose === purpose);

  const small = findIcon("192x192", "any");
  assert.ok(small, "missing 192x192 any icon");
  assert.equal(small.type, "image/png");
  assert.equal(small.src, "/icon?v=2");

  const large = findIcon("512x512", "any");
  assert.ok(large, "missing 512x512 any icon");
  assert.equal(large.type, "image/png");
  assert.equal(large.src, "/icon-512?v=2");

  const maskable = findIcon("512x512", "maskable");
  assert.ok(maskable, "missing 512x512 maskable icon");
  assert.equal(maskable.type, "image/png");
  // Android adaptive masks need the dedicated, unscaled-corner artwork.
  assert.equal(maskable.src, "/icon-maskable?v=2");
  assert.notEqual(maskable.src, large.src);
});

test("offline page exists and shows the Bangla retry UI", () => {
  const html = readProjectFile("public/offline.html");

  assert.match(html, /<html[^>]*\blang="bn"/);
  assert.ok(html.includes("ইন্টারনেট সংযোগ নেই — রিজালুল-ফজর"));
  assert.ok(html.includes("এই মুহূর্তে ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না"));
  assert.ok(html.includes("আবার চেষ্টা করুন"));
  assert.ok(html.includes("window.location.reload()"));

  // Self-contained fallback: no external stylesheet, script, or web font.
  assert.equal(/<link\b/i.test(html), false);
  assert.equal(/<script[^>]*\bsrc=/i.test(html), false);
  assert.equal(/fonts\.googleapis|fonts\.gstatic/i.test(html), false);
  assert.equal(/https?:\/\//i.test(html), false);
});

test("service worker ships logout cache clearing for authenticated pages", () => {
  const sw = readProjectFile("public/sw.js");

  assert.ok(sw.includes("CLEAR_USER_CACHE"));
  assert.ok(sw.includes("WARM_DASHBOARD_ROUTES"));
  assert.ok(sw.includes("/dashboard/progress"));
  assert.ok(sw.includes("/dashboard/me"));
  assert.ok(sw.includes("rf-pages-v2"));
  assert.ok(sw.includes("rf-static-v2"));
  assert.ok(sw.includes("/offline.html"));
  assert.ok(sw.includes("/icon-maskable"));
  // Logging out must delete the cached authenticated HTML.
  assert.ok(/caches\.delete\(PAGE_CACHE\)/.test(sw));
  // CRITICAL: a /login redirect must never be stored as the /dashboard shell.
  assert.ok(sw.includes("!response.redirected"));
  assert.ok(sw.includes("finalPath === DASHBOARD_URL"));

  // Classic worker script: no module syntax at all.
  assert.equal(/^\s*(import|export)\s/m.test(sw), false);
});

test("asset links file is valid TWA JSON for the Android package", () => {
  const raw = readProjectFile("public/.well-known/assetlinks.json");
  const parsed: unknown = JSON.parse(raw);

  assert.ok(Array.isArray(parsed), "assetlinks.json must be a JSON array");
  assert.equal(parsed.length, 1);

  const statement = parsed[0] as {
    relation: string[];
    target: {
      namespace: string;
      package_name: string;
      sha256_cert_fingerprints: string[];
    };
  };

  assert.deepEqual(statement.relation, [
    "delegate_permission/common.handle_all_urls",
  ]);
  assert.equal(statement.target.namespace, "android_app");
  assert.equal(statement.target.package_name, "bond.rijalul_fazr.app");
  assert.equal(statement.target.sha256_cert_fingerprints.length, 1);
  assert.equal(
    typeof statement.target.sha256_cert_fingerprints[0],
    "string"
  );
});

test("brand icon responses serve valid PNG binaries for 192, 512, and maskable", async () => {
  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  for (const res of [
    buildBrandIconResponse(192),
    buildBrandIconResponse(512),
    buildBrandIconResponse(512, { maskable: true }),
  ]) {
    assert.equal(res.headers.get("Content-Type"), "image/png");
    const buf = Buffer.from(await res.arrayBuffer());
    assert.ok(buf.length > 1000, "icon PNG should not be empty");
    assert.deepEqual(buf.subarray(0, 8), PNG_SIG);
  }
});
