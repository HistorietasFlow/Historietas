const CACHE_PREFIX = "historietas-pwa-";
const DOWNLOADS_ATIVOS = new URL(self.location.href).searchParams.get("downloads") === "1";
const CACHE_NAME = `${CACHE_PREFIX}${DOWNLOADS_ATIVOS ? "v5-downloads" : "v4"}`;
const TELA_DOWNLOADS = "/downloads-offline/index.html";
const ARQUIVOS_DOWNLOADS = [
  TELA_DOWNLOADS,
  "/downloads-offline/tela.mjs",
  "/downloads-offline/armazenamento.mjs",
  "/downloads-offline/estilo.css",
];

const STATIC_ASSETS = [
  "/icon-192.png",
  "/icon-512.png",
  "/maskable-icon-512.png",
  "/apple-touch-icon.png",
  "/pwa-icon-192.png",
  "/pwa-icon-512.png",
  ...(DOWNLOADS_ATIVOS ? ARQUIVOS_DOWNLOADS : []),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
      cache.addAll(STATIC_ASSETS.map((path) => new Request(path, { cache: "reload" }))),
    )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Só o shell estático entra no cache. O HTML da aplicação e as APIs
  // seguem pela rede, inclusive respostas de autenticação e negação.
  if (request.mode === "navigate") {
    if (DOWNLOADS_ATIVOS && (url.pathname === "/" || url.pathname === "/downloads")) {
      event.respondWith(fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(TELA_DOWNLOADS)) ?? Response.error();
      }));
    }
    return;
  }

  if (url.search || !STATIC_ASSETS.includes(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request);
    }),
  );
});
