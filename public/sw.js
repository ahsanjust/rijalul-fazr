// Rijalul-Fazr service worker: installable PWA shell + offline dashboard
// fallback. Never caches auth, API, admin, or login traffic.

const STATIC_CACHE = "rf-static-v2";
const PAGE_CACHE = "rf-pages-v2";

const OFFLINE_URL = "/offline.html";
const DASHBOARD_URL = "/dashboard";
const DASHBOARD_ROUTES = [
  DASHBOARD_URL,
  "/dashboard/progress",
  "/dashboard/me",
];

// Strictly network-only paths: no caching, no offline HTML substitution.
const NETWORK_ONLY_PREFIXES = [
  "/api/",
  "/auth/",
  "/login",
  "/admin",
  "/downloads/",
  "/.well-known/",
];

// Immutable / static assets served cache-first.
const STATIC_ASSET_PREFIXES = [
  "/_next/static/",
  "/images/",
  "/icons/",
  "/icon",
  "/icon-512",
  "/icon-maskable",
  "/apple-icon",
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

function isDashboardRoute(pathname) {
  return DASHBOARD_ROUTES.includes(pathname);
}

function getSafeFinalPath(response) {
  try {
    return new URL(response.url).pathname;
  } catch {
    return "";
  }
}

function isSafeCacheableDashboardResponse(response, expectedPath) {
  if (!(response && response.ok && !response.redirected)) return false;
  const finalPath = getSafeFinalPath(response);
  // CRITICAL: never cache a redirect (e.g. to /login) as an authenticated shell.
  return expectedPath === DASHBOARD_URL
    ? finalPath === DASHBOARD_URL
    : finalPath === expectedPath;
}

// Logging out drops cached authenticated HTML so the next person using this
// device can never cold-launch the previous user's dashboard.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(caches.delete(PAGE_CACHE));
    return;
  }

  if (data.type === "WARM_DASHBOARD_ROUTES") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(PAGE_CACHE);
        await Promise.all(
          DASHBOARD_ROUTES.map(async (route) => {
            try {
              const existing = await cache.match(route);
              if (existing) return;
              const response = await fetch(route, {
                credentials: "same-origin",
              });
              if (isSafeCacheableDashboardResponse(response, route)) {
                await cache.put(route, response.clone());
              }
            } catch {
              // Best-effort offline warming only.
            }
          })
        );
      })()
    );
  }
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

async function handleDashboardNavigation(_event, request, pathname) {
  const cachedPage = await caches.match(pathname, {
    cacheName: PAGE_CACHE,
  });

  // Always prefer fresh server HTML while online so new deploys take effect
  // immediately; fall back to cached shell if offline or timing out.
  const controller = cachedPage ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 3500)
    : null;

  try {
    const response = await fetch(
      request,
      controller ? { signal: controller.signal } : undefined
    );
    if (timeoutId) clearTimeout(timeoutId);

    if (isSafeCacheableDashboardResponse(response, pathname)) {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(pathname, response.clone());
    } else if (
      response &&
      response.redirected &&
      getSafeFinalPath(response) === "/login"
    ) {
      await caches.delete(PAGE_CACHE);
    }

    return response;
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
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
    if (isDashboardRoute(url.pathname)) {
      // RSC payloads must never enter PAGE_CACHE; plain navigations only.
      if (isRscRequest(request, url)) {
        event.respondWith(handleOtherNavigation(request));
        return;
      }
      event.respondWith(handleDashboardNavigation(event, request, url.pathname));
      return;
    }

    event.respondWith(handleOtherNavigation(request));
  }
});
