const cacheName = "ttl-reader-v1";
const files = [
  "/offline.html",
  "/reader.js",
  "/reader.webmanifest",
  "/reader.svg",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    !files.includes(u.pathname) ||
    e.request.method !== "GET"
  )
    return;
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(u.pathname)) || fetch(e.request)),
  );
});
