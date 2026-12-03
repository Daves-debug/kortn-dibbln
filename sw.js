
// ========================================
// APP-VERSION
// ========================================

const APP_VERSION = "1.0.2";

const CACHE_NAME = `kortn-dibbln-${APP_VERSION}`;

// ========================================
// OFFLINE-DATEIEN
// ========================================

const APP_FILES = [
    "./",
    "./index.html",
    "./mulatschak.html",
    "./schnapsen.html",
    "./emma.html",
    "./settings.html",
    "./account.html",

    "./style.css",

    "./mulatschak.js",
    "./schnapsen.js",
    "./emma.js",
    "./settings.js",
    "./players.js",
    "./match-sync.js",
    "./theme.js",
    "./update.js",
    "./account.js",
    "./supabase-client.js",

    "./manifest.json",

    "./icons/icon-192.png",
    "./icons/icon-512.png",

    "./icons/mulatschak-icon-192.png",
    "./icons/schnapsen-icon-192.png",
    "./icons/emmatreiben-icon-192.png",
    "./icons/sgv-hintergrund-icon.png"
];

// ========================================
// SERVICE WORKER INSTALLIEREN
// ========================================

self.addEventListener("install", event => {

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(
                    APP_FILES.map(file =>
                        new Request(file, {
                            cache: "reload"
                        })
                    )
                );
            })
    );

    // Kein automatisches skipWaiting!
    // Der Benutzer entscheidet über das Update.

});

// ========================================
// SERVICE WORKER AKTIVIEREN
// ========================================

self.addEventListener("activate", event => {

    event.waitUntil(
        caches.keys()
            .then(cacheNames => {

                return Promise.all(
                    cacheNames
                        .filter(name => {
                            return (
                                name.startsWith("kortn-dibbln-") ||
                                name.startsWith("mulatschak-")
                            ) && name !== CACHE_NAME;
                        })
                        .map(name => caches.delete(name))
                );

            })
            .then(() => self.clients.claim())
    );

});

// ========================================
// NACHRICHTEN VON DER APP
// ========================================

self.addEventListener("message", event => {

    if (event.data?.type === "SKIP_WAITING") {

        event.waitUntil(self.skipWaiting());

    }

    if (event.data?.type === "GET_VERSION") {

        event.ports[0]?.postMessage({
            version: APP_VERSION
        });

    }

});

// ========================================
// DATEIEN LADEN
// ========================================

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") {
        return;
    }

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) {
        return;
    }

    if (!url.href.startsWith(self.registration.scope)) {
        return;
    }

    event.respondWith(

        caches.open(CACHE_NAME)
            .then(async cache => {

                // Installierte Version bevorzugen

                const cached = await cache.match(
                    event.request,
                    { ignoreSearch: true }
                );

                if (cached) {
                    return cached;
                }

                // Nicht gespeicherte Dateien online laden

                try {
                    const response = await fetch(
                        event.request
                    );

                    return response;

                } catch (error) {

                    return new Response(
                        "Diese Datei ist offline nicht verfügbar.",
                        {
                            status: 503,
                            headers: {
                                "Content-Type":
                                    "text/plain; charset=utf-8"
                            }
                        }
                    );

                }

            })
    );

});
