
// ========================================
// ENTWICKLUNGSMODUS
// ========================================

const IS_LOCAL_DEVELOPMENT = [
    "localhost",
    "127.0.0.1",
    "[::1]"
].includes(window.location.hostname);

if (IS_LOCAL_DEVELOPMENT) {

    console.info("Kortn Dibbln – Entwicklungsmodus aktiv");

} else {


// ========================================
// AUTOMATISCHE UPDATE-VERWALTUNG
// ========================================

(() => {

    if (!("serviceWorker" in navigator)) {
        return;
    }

    let registration = null;
    let waitingWorker = null;
    let updateAccepted = false;
    let reloading = false;

    // ========================================
    // VERSION ANZEIGEN
    // ========================================

    function showVersion() {

        const worker =
            navigator.serviceWorker.controller;

        if (!worker) return;

        const channel = new MessageChannel();

        channel.port1.onmessage = event => {

            const version = event.data?.version;

            if (!version) return;

            document.querySelectorAll(".app-version")
                .forEach(element => {

                    element.textContent =
                        `Version ${version}`;

                });

            channel.port1.close();

        };

        worker.postMessage(
            { type: "GET_VERSION" },
            [channel.port2]
        );

    }

    // ========================================
    // UPDATE-FENSTER ANZEIGEN
    // ========================================

    function showUpdateNotice(worker) {

        waitingWorker = worker;

        if (document.getElementById("updateNotice")) {
            return;
        }

        const notice = document.createElement("div");

        notice.id = "updateNotice";
        notice.className = "update-notice";

        notice.setAttribute("role", "region");
        notice.setAttribute(
            "aria-label",
            "App-Aktualisierung"
        );

        notice.innerHTML = `
            <div class="update-notice-header">

                <span class="update-icon">↻</span>

                <strong>Update verfügbar!</strong>

            </div>

            <p>
                Eine neue Version von Kortn Dibbln
                steht bereit.
            </p>

            <small>
                Deine Spieler, Spielstände und
                Einstellungen bleiben erhalten.
            </small>

            <button id="installUpdate"
                    type="button">

                Jetzt aktualisieren

            </button>

            <button id="dismissUpdate"
                    class="secondary-button"
                    type="button">

                Später

            </button>
        `;

        document.body.appendChild(notice);

        // Update bestätigen

        document.getElementById("installUpdate")
            .addEventListener("click", () => {

                if (!waitingWorker) return;

                updateAccepted = true;

                const button =
                    document.getElementById("installUpdate");

                button.textContent =
                    "Wird aktualisiert …";

                button.disabled = true;

                waitingWorker.postMessage({
                    type: "SKIP_WAITING"
                });

            });

        // Update verschieben

        document.getElementById("dismissUpdate")
            .addEventListener("click", () => {

                notice.remove();

            });

    }

    // ========================================
    // NEUEN SERVICE WORKER ÜBERWACHEN
    // ========================================

    function watchWorker(worker) {

        if (!worker) return;

        function checkState() {

            if (
                worker.state === "installed" &&
                navigator.serviceWorker.controller
            ) {

                showUpdateNotice(worker);

            }

        }

        worker.addEventListener(
            "statechange",
            checkState
        );

        checkState();

    }

    // ========================================
    // SERVICE WORKER WECHSEL
    // ========================================

    navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {

            if (updateAccepted && !reloading) {

                reloading = true;

                window.location.reload();

            } else {

                showVersion();

            }

        }
    );

    // ========================================
    // NACH UPDATES SUCHEN
    // ========================================

    async function checkForUpdates() {

        if (!registration || !navigator.onLine) {
            return;
        }

        try {

            await registration.update();

            if (registration.waiting) {

                showUpdateNotice(
                    registration.waiting
                );

            }

        } catch (error) {

            console.log(
                "Update-Prüfung derzeit nicht möglich.",
                error
            );

        }

    }

    // ========================================
    // MANUELLE UPDATE-PRÜFUNG
    // ========================================

    function initializeUpdateButton() {

        const button =
            document.getElementById("checkUpdate");

        const message =
            document.getElementById("updateStatus");

        if (!button || !message) return;

        button.addEventListener("click", async () => {

            if (!navigator.onLine) {

                message.textContent =
                    "Keine Internetverbindung.";

                return;

            }

            button.disabled = true;

            message.textContent =
                "Suche nach Aktualisierungen …";

            try {

                await registration.update();

                if (registration.waiting) {

                    showUpdateNotice(
                        registration.waiting
                    );

                    message.textContent =
                        "Ein Update ist verfügbar.";

                } else if (registration.installing) {

                    message.textContent =
                        "Ein Update wird vorbereitet.";

                } else {

                    message.textContent =
                        "Keine neue Version gefunden.";

                }

            } catch (error) {

                message.textContent =
                    "Update-Prüfung fehlgeschlagen.";

            } finally {

                button.disabled = false;

            }

        });

    }

    // ========================================
    // SERVICE WORKER REGISTRIEREN
    // ========================================

    async function initializeUpdates() {

        try {

            registration =
                await navigator.serviceWorker.register(
                    "./sw.js",
                    {
                        updateViaCache: "none"
                    }
                );

            // Bereits vorhandenes Update

            if (
                registration.waiting &&
                navigator.serviceWorker.controller
            ) {

                showUpdateNotice(
                    registration.waiting
                );

            }

            // Laufende Installation

            watchWorker(
                registration.installing
            );

            // Neue Aktualisierung erkannt

            registration.addEventListener(
                "updatefound",
                () => {

                    watchWorker(
                        registration.installing
                    );

                }
            );

            showVersion();

            initializeUpdateButton();

            checkForUpdates();

            // Beim Wiederöffnen erneut prüfen

            document.addEventListener(
                "visibilitychange",
                () => {

                    if (
                        document.visibilityState === "visible"
                    ) {

                        checkForUpdates();

                    }

                }
            );

            // Nach erneuter Internetverbindung prüfen

            window.addEventListener(
                "online",
                checkForUpdates
            );

        } catch (error) {

            console.error(
                "Service Worker Fehler:",
                error
            );

        }

    }

    // ========================================
    // UPDATE-VERWALTUNG STARTEN
    // ========================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeUpdates
        );

    } else {

        initializeUpdates();

    }

})();

}