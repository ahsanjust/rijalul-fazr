// Minimal Service Worker enabling PWA installability without caching stale dynamic pages.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Network pass-through keeps live auth sessions and prayer logs strictly fresh.
});
