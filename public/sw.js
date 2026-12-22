/**
 * Service Worker for Opus to MP3 PWA
 * - Offline support
 * - Asset caching
 * - Web Share Target handling
 */

/* Caminho onde o app está publicado ("" na raiz, "/audio-converter" em subpasta) */
const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const CACHE_NAME = "opus2mp3-v6";
const SHARED_FILES_CACHE = "shared-files";

/* Assets do próprio app */
const STATIC_ASSETS = [
  `${BASE_PATH}/`,
  `${BASE_PATH}/index.html`,
  `${BASE_PATH}/manifest.json`,
  `${BASE_PATH}/assets/icons/icon-192.png`,
  `${BASE_PATH}/assets/icons/icon-512.png`,
  `${BASE_PATH}/assets/icons/icon.svg`,
];

/* =======================
   INSTALL
======================= */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(STATIC_ASSETS).catch((error) => {
        console.warn("Failed to cache static assets:", error);
      })
    )
  );

  self.skipWaiting();
});

/* =======================
   ACTIVATE
======================= */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              (name) => name !== CACHE_NAME && name !== SHARED_FILES_CACHE
            )
            .map((name) => caches.delete(name))
        )
      )
  );

  self.clients.claim();
});

/* =======================
   FETCH
======================= */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  /* ---- Share Target POST ---- */
  if (
    request.method === "POST" &&
    url.pathname === `${BASE_PATH}/` &&
    url.searchParams.has("share-target")
  ) {
    event.respondWith(handleShareTarget(event));
    return;
  }

  if (request.method !== "GET") return;

  /* ---- Só cuida do próprio app (tudo é empacotado, sem CDNs) ---- */
  if (url.origin !== self.location.origin) return;

  /* Assets com hash no nome (build do Vite) nunca mudam: cache-first */
  if (url.pathname.startsWith(`${BASE_PATH}/_app/`)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(networkFirst(request));
});

/* =======================
   SHARE TARGET HANDLER
======================= */
async function handleShareTarget(event) {
  try {
    const formData = await event.request.formData();
    const audioFiles = formData.getAll("audio");

    if (audioFiles.length > 0) {
      const file = audioFiles[0];

      if (file instanceof File) {
        const cache = await caches.open(SHARED_FILES_CACHE);

        await cache.put(
          "shared-audio-file",
          new Response(file, {
            headers: {
              "Content-Type": file.type || "audio/opus",
              "X-File-Name": file.name,
            },
          })
        );
      }
    }

    /* Redirect SEMPRE dentro do scope */
    return Response.redirect(`${BASE_PATH}/?receiving-file-share=true`, 303);
  } catch (error) {
    console.error("Error handling share target:", error);
    return Response.redirect(`${BASE_PATH}/`, 303);
  }
}

/* =======================
   CACHE STRATEGIES
======================= */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;

    /* Fallback offline para SPA */
    if (request.destination === "document") {
      const indexCache = await caches.match(`${BASE_PATH}/index.html`);
      if (indexCache) return indexCache;
    }

    throw error;
  }
}
