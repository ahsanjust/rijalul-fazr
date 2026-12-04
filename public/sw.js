// Rijalul-Fazr service worker: installable PWA shell + offline dashboard
// fallback. Never caches auth, API, admin, or login traffic.

const STATIC_CACHE = "rf-static-v1";
const PAGE_CACHE = "rf-pages-v1";

const OFFLINE_URL = "/offline.html";
const DASHBOARD_URL = "/dashboard";

// Strictly network-only paths: no caching, no offline HTML substitution.
const NETWORK_ONLY_PREFIXES = ["/api/", "/auth/", "/login", "/admin"];

// Immutable / static assets served cache-first.
const STATIC_ASSET_PREFIXES = [
  "/_next/static/",
  "/images/",
  "/icon",
  "/icon-512",
  "/icon-maskable",
];

function isNetworkOnly(pathname) {
  return NETWORK_ONLY_PREFIXES.some(function (prefix) {
    return pathname === prefix || pathname.startsWith(prefix);
  });
}

function isStaticAsset(pathname) {
  return STATIC_ASSET_PREFIXES.some(function (prefix) {
    return pathname.startsWith(prefix);
  });
}

function isRscRequest(request, url) {
  if (url.searchParams.has("_rsc")) return true;
  const header = request.headers.get("RSC");
  return header === "1";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(STATIC_CACHE);
        await cache.addAll([OFFLINE_URL]);
      } catch {
        // Precache is best-effort; installability must not depend on it.
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(function (key) {
            return (
              key.startsWith("rf-") &&
              key !== STATIC_CACHE &&
              key !== PAGE_CACHE
            );
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
      await self.clients.claim();
    })()
  );
});

// Logging out drops cached authenticated HTML so the next person using this
// device can never cold-launch the previous user's dashboard.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CLEAR_USER_CACHE") return;
  event.waitUntil(caches.delete(PAGE_CACHE));
});

async function handleStaticAsset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok && response.status === 200) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function handleDashboardNavigation(request) {
  try {
    const response = await fetch(request);

    if (response && response.ok && !response.redirected) {
      let finalPath = "";
      try {
        finalPath = new URL(response.url).pathname;
      } catch {
        finalPath = "";
      }
      // CRITICAL: never cache a redirect (e.g. to /login) as /dashboard.
      if (finalPath === DASHBOARD_URL) {
        const cache = await caches.open(PAGE_CACHE);
        await cache.put(DASHBOARD_URL, response.clone());
      }
    }

    return response;
  } catch (error) {
    const cachedPage = await caches.match(DASHBOARD_URL, {
      cacheName: PAGE_CACHE,
    });
    if (cachedPage) return cachedPage;

    const offlinePage = await caches.match(OFFLINE_URL, {
      cacheName: STATIC_CACHE,
    });
    if (offlinePage) return offlinePage;

    throw error;
  }
}

async function handleOtherNavigation(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const offlinePage = await caches.match(OFFLINE_URL);
    if (offlinePage) return offlinePage;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (isNetworkOnly(url.pathname)) return;

  if (isStaticAsset(url.pathname)) {
    event.respondWith(handleStaticAsset(request));
    return;
  }

  if (request.mode === "navigate") {
    if (url.pathname === DASHBOARD_URL) {
      // RSC payloads must never enter PAGE_CACHE; plain navigations only.
      if (isRscRequest(request, url)) {
        event.respondWith(handleOtherNavigation(request));
        return;
      }
      event.respondWith(handleDashboardNavigation(request));
      return;
    }

    event.respondWith(handleOtherNavigation(request));
  }
});
