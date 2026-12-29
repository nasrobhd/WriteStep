const CACHE = "writestep-shell-v3";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([
        "/",
        "/manifest.webmanifest",
        "/icon.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/icon-maskable.png",
      ]);
      const html = await (await cache.match("/")).text();
      const files = [
        ...new Set(
          [
            ...html.matchAll(
              /(?:src|href)="([^"<>]+\/_next\/static\/[^"<>]+|\/_next\/static\/[^"<>]+)"/g,
            ),
          ].map((m) => m[1].replaceAll("&amp;", "&")),
        ),
      ];
      await cache.addAll(files);
      await cache.add("/writing-model-v1.js").catch(() => {});
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("writestep-shell-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    request.headers.has("RSC")
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (
            response.ok &&
            url.pathname === "/" &&
            response.headers.get("content-type")?.includes("text/html")
          ) {
            const cache = await caches.open(CACHE);
            await cache.put("/", response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(async () => (await caches.match("/")) || Response.error()),
    );
    return;
  }
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/writing-model-v1.js" ||
    [
      "/manifest.webmanifest",
      "/icon.svg",
      "/icon-192.png",
      "/icon-512.png",
      "/icon-maskable.png",
    ].includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then(async (response) => {
            if (response.ok) {
              const cache = await caches.open(CACHE);
              await cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          }),
      ),
    );
  }
});
