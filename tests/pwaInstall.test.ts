import test from "node:test";
import assert from "node:assert/strict";
import { detectInstallPlatform } from "@/lib/pwaInstall";

test("detectInstallPlatform classifies browsers and devices accurately", () => {
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15"
    ),
    "ios"
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36"
    ),
    "android_chromium"
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0"
    ),
    "android_firefox"
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"
    ),
    "desktop_chromium"
  );
  assert.equal(
    detectInstallPlatform(
      "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:129.0) Gecko/20100101 Firefox/129.0"
    ),
    "desktop_other"
  );
});
