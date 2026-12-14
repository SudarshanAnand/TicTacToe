// Tic Tac Toe service worker — caches the game shell so it still opens
// without a connection after the first visit. Game scores live in
// localStorage and are never sent anywhere by this worker.
const CACHE_NAME = "tictactoe-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./script.js",
  "./styles.css",
  "./favicon.svg",
  "./manifest.json",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png"
];

// Install: cache the app shell right away.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

// Activate: drop caches from older versions.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
});

// Fetch: serve the cached shell, refresh it in the background, and
// fall back to the cached page when a navigation happens offline.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });

      if (cached) {
        // Keep the cache fresh for the next visit.
        event.waitUntil(
          fetch(request)
            .then((response) => {
              if (response.ok && new URL(request.url).origin === self.location.origin) {
                return cache.put(request, response.clone());
              }
            })
            .catch(() => {})
        );
        return cached;
      }

      try {
        const response = await fetch(request);
        if (response.ok && new URL(request.url).origin === self.location.origin) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        if (request.mode === "navigate") {
          const shell = await cache.match("./index.html");
          if (shell) return shell;
        }
        throw error;
      }
    })()
  );
});
