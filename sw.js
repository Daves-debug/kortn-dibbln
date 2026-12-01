
// Version des App-Caches


const CACHE_NAME = "mulatschak-v13";

const APP_FILES = [
    "./",
    "./index.html",
    "./mulatschak.html",
    "./schnapsen.html",
    "./emma.html",
    "./style.css",
    "./mulatschak.js",
    "./schnapsen.js",
    "./emma.js",
    "./manifest.json",
    "./settings.html",
    "./settings.js",
    "./players.js",
    "./theme.js",

    "./icons/sgv-hintergrund-icon.png",
    "./icons/icon-192.png",
    "./icons/icon-512.png",

    "./icons/mulatschak-icon-192.png",
    "./icons/schnapsen-icon-192.png",
    "./icons/emmatreiben-icon-192.png"
];

// Service Worker installieren

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_FILES))
    );

    self.skipWaiting();
});

// Alte Cache-Versionen entfernen

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys
                    .filter(key =>
                        key.startsWith("mulatschak-") &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))
            );
        }).then(() => self.clients.claim())
    );
});

// Dateien online oder offline laden

self.addEventListener("fetch", event => {
    if (
        event.request.method !== "GET" ||
        new URL(event.request.url).origin !== self.location.origin
    ) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();

                    caches.open(CACHE_NAME)
                        .then(cache => {
                            cache.put(event.request, copy);
                        });
                }

                return response;
            })
            .catch(async () => {
                const cached = await caches.match(event.request);

                if (cached) {
                    return cached;
                }

                if (event.request.mode === "navigate") {
                    return caches.match("./index.html");
                }

                return Response.error();
            })
    );
});
