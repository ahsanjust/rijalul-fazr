import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowApkUpdateBanner } from "@/lib/capacitorClient";
import {
  detectInstallPlatform,
  isInstalledAppEnvironment,
} from "@/lib/pwaInstall";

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

test("isInstalledAppEnvironment detects Capacitor, TWA, and standalone PWA shells", () => {
  const browserEnv = {
    capacitorNative: false,
    displayModeStandalone: false,
    navigatorStandalone: false,
    referrer: "",
    search: "",
    savedTwaFlag: false,
  };

  assert.equal(isInstalledAppEnvironment(browserEnv), false);
  assert.equal(
    isInstalledAppEnvironment({ ...browserEnv, capacitorNative: true }),
    true
  );
  assert.equal(
    isInstalledAppEnvironment({ ...browserEnv, displayModeStandalone: true }),
    true
  );
  assert.equal(
    isInstalledAppEnvironment({ ...browserEnv, navigatorStandalone: true }),
    true
  );
  assert.equal(
    isInstalledAppEnvironment({
      ...browserEnv,
      referrer: "android-app://bond.rijalul_fazr.app/",
    }),
    true
  );
  assert.equal(
    isInstalledAppEnvironment({ ...browserEnv, search: "?apk=3" }),
    true
  );
  assert.equal(
    isInstalledAppEnvironment({ ...browserEnv, savedTwaFlag: true }),
    true
  );
});

test("shouldShowApkUpdateBanner restricts APK upgrade banner to app shells only", () => {
  const base = {
    capacitorNative: false,
    displayModeStandalone: false,
    fromTwaReferrer: false,
    sessionTwaFlag: false,
    knownVersion: 0,
    latestVersion: 4,
    dismissed: false,
  };

  // Regular desktop/mobile websites (Brave, Chrome, Safari) and web PWAs must never see it.
  assert.equal(shouldShowApkUpdateBanner(base), false);
  assert.equal(
    shouldShowApkUpdateBanner({ ...base, displayModeStandalone: true }),
    false
  );

  // Older Capacitor APK (?apk=3) sees it; latest (?apk=4) hides it.
  assert.equal(
    shouldShowApkUpdateBanner({
      ...base,
      capacitorNative: true,
      knownVersion: 3,
    }),
    true
  );
  assert.equal(
    shouldShowApkUpdateBanner({
      ...base,
      capacitorNative: true,
      knownVersion: 4,
    }),
    false
  );

  // Legacy TWA standalone sessions still see it, unless dismissed.
  assert.equal(
    shouldShowApkUpdateBanner({
      ...base,
      displayModeStandalone: true,
      fromTwaReferrer: true,
      knownVersion: 2,
    }),
    true
  );
  assert.equal(
    shouldShowApkUpdateBanner({
      ...base,
      displayModeStandalone: true,
      sessionTwaFlag: true,
      knownVersion: 2,
    }),
    true
  );
  assert.equal(
    shouldShowApkUpdateBanner({
      ...base,
      capacitorNative: true,
      knownVersion: 3,
      dismissed: true,
    }),
    false
  );
});
