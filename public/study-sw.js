// Keeps only the empty app shell so /hoc can open without a network on a trusted machine.
// Personal data never passes through here: API responses are not touched.
const CACHE = "study-shell-v1";
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("study-shell-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  const page = request.mode === "navigate" && url.pathname === "/hoc";
  const asset =
    (url.pathname.startsWith("/_next/static/") &&
      !url.pathname.includes("hot-update")) ||
    /^\/(study-[\w-]+\.(png|svg)|manifest\.webmanifest)$/.test(url.pathname);
  if (!page && !asset) return;
  const key = page ? "/hoc" : request;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        // A redirect means the session ended. Never keep the sign-in page as the shell.
        if (response.ok && !response.redirected)
          event.waitUntil(cache.put(key, response.clone()));
        return response;
      } catch (error) {
        const saved = await cache.match(key, { ignoreVary: true });
        if (saved) return saved;
        throw error;
      }
    })(),
  );
});
