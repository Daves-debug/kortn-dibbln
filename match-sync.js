
// ========================================
// GEMEINSAME ONLINE-SYNCHRONISIERUNG
// ========================================

const MatchSync = (() => {

    const STORAGE_KEY =
        "kortn-dibbln-match-sync-v1";

    const GAME_TYPES = [

        "mulatschak",

        "schnapsen",

        "emma"

    ];

    // ========================================
    // WARTESCHLANGE LADEN
    // ========================================

    function getQueue() {

        const saved =
            localStorage.getItem(STORAGE_KEY);

        if (!saved) {

            return [];

        }

        const queue = JSON.parse(saved);

        if (!Array.isArray(queue)) {

            throw new Error(
                "Die Online-Warteschlange ist beschädigt."
            );

        }

        return queue;

    }

    // ========================================
    // WARTESCHLANGE SPEICHERN
    // ========================================

    function saveQueue(queue) {

        localStorage.setItem(

            STORAGE_KEY,

            JSON.stringify(queue)

        );

        window.dispatchEvent(

            new CustomEvent("match-sync-updated")

        );

    }

    // ========================================
    // ONLINE-SPIELER ERKENNEN
    // ========================================

    function hasOnlinePlayers(match) {

        return Array.isArray(match?.players) &&

            match.players.some(
                player => Boolean(player.onlineId)
            );

    }

    // ========================================
    // PARTIE FÜR SUPABASE VORBEREITEN
    // ========================================

    function createPayload(gameType, match) {

        if (!GAME_TYPES.includes(gameType)) {

            throw new Error(
                "Unbekanntes Kartenspiel."
            );

        }

        if (!match?.matchId || !match.finishedAt) {

            throw new Error(
                "Ungültige Partieninformationen."
            );

        }

        if (!Array.isArray(match.players)) {

            throw new Error(
                "Ungültige Spielerdaten."
            );

        }

        const players = match.players.map(player => {

            if (!Number.isSafeInteger(player.points)) {

                throw new Error(
                    "Ungültiger Punktestand."
                );

            }

            return {

                profile_id: player.onlineId ?? null,

                points: player.points

            };

        });

        const targetPoints = gameType === "emma"

            ? match.targetPoints

            : null;

        if (

            gameType === "emma" &&

            (
                !Number.isSafeInteger(targetPoints) ||

                targetPoints <= 0
            )

        ) {

            throw new Error(
                "Ungültige Emma-Zielpunkte."
            );

        }

        return {

            p_match_id: match.matchId,

            p_game_type: gameType,

            p_finished_at: match.finishedAt,

            p_players: players,

            p_target_points: targetPoints

        };

    }

    // ========================================
    // PARTIE IN WARTESCHLANGE AUFNEHMEN
    // ========================================

    function enqueueMatchInternal(gameType, match, ownerId) {

        // Rein lokale Partien nicht übertragen

        if (!hasOnlinePlayers(match)) {

            return null;

        }

        // Warteschlange an Account binden

        if (!ownerId) {

            throw new Error(
                "Kein Online-Account zugeordnet."
            );

        }

        const payload =
            createPayload(gameType, match);

        const queue = getQueue();

        // Doppelte Einträge verhindern

        const existing = queue.find(

            entry => entry.matchId === match.matchId

        );

        if (existing) {

            if (

                existing.ownerId !== ownerId ||

                JSON.stringify(existing.payload) !==
                    JSON.stringify(payload)

            ) {

                throw new Error(
                    "Konflikt bei der Partien-ID."
                );

            }

            return existing;

        }

        const entry = {

            matchId: match.matchId,

            ownerId,

            gameType,

            operation: "submit",

            status: "queued",

            payload,

            attempts: 0,

            lastError: null,

            createdAt: new Date().toISOString(),

            updatedAt: new Date().toISOString()

        };

        queue.push(entry);

        saveQueue(queue);

        return entry;

    }

    // ========================================
    // EINTRAG ABRUFEN
    // ========================================

    function getEntry(matchId) {

        return getQueue().find(

            entry => entry.matchId === matchId

        ) ?? null;

    }

    // ========================================
    // EINTRÄGE EINES ACCOUNTS ABRUFEN
    // ========================================

    function getEntriesForUser(ownerId) {

        if (!ownerId) {

            return [];

        }

        return getQueue().filter(

            entry => entry.ownerId === ownerId

        );

    }

    // ========================================
    // SYNCHRONISIERUNGSSTATUS
    // ========================================

    function getSummary(ownerId) {

        const entries =
            getEntriesForUser(ownerId);

        return {

            queued: entries.filter(
                e => e.status === "queued"
            ).length,

            syncing: entries.filter(
                e => e.status === "syncing"
            ).length,

            submitted: entries.filter(
                e => e.status === "submitted"
            ).length,

            confirmed: entries.filter(
                e => e.status === "confirmed"
            ).length,

            cancelled: entries.filter(
                e => e.status === "cancelled"
            ).length,

            errors: entries.filter(
                e => e.status === "error"
            ).length,

            total: entries.length

        };

    }


    // ========================================
    // SUPABASE-CLIENT ABRUFEN
    // ========================================

    function getClient() {

        if (
            typeof supabaseClient === "undefined" ||
            !supabaseClient
        ) {

            throw new Error(
                "Supabase ist momentan nicht verfügbar."
            );

        }

        return supabaseClient;

    }

    // ========================================
    // ANGEMELDETEN ACCOUNT ABRUFEN
    // ========================================

    async function getCurrentUser() {

        const client = getClient();

        const { data, error } =
            await client.auth.getUser();

        if (error) {

            throw error;

        }

        return data?.user ?? null;

    }


    // ========================================
    // LOKALEN ACCOUNT OFFLINE ERKENNEN
    // ========================================

    function getLocalUserId() {

        try {

            const projectReference =
                new URL(SUPABASE_URL)
                    .hostname
                    .split(".")[0];

            const storageKey =
                `sb-${projectReference}-auth-token`;

            const savedSession =
                localStorage.getItem(storageKey);

            if (!savedSession) {

                return null;

            }

            const session = JSON.parse(savedSession);

            const userId =
                session?.user?.id ?? null;

            if (
                typeof userId !== "string" ||
                !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
            ) {

                return null;

            }

            return userId;

        } catch (error) {

            console.warn(
                "Kortn Dibbln – Lokaler Account konnte nicht erkannt werden:",
                error.message
            );

            return null;

        }

    }

    // ========================================
    // WARTESCHLANGENEINTRAG AKTUALISIEREN
    // ========================================

    function updateEntry(matchId, changes) {

        const queue = getQueue();

        const index = queue.findIndex(

            entry => entry.matchId === matchId

        );

        if (index === -1) {

            throw new Error(
                "Partie nicht in Warteschlange gefunden."
            );

        }

        queue[index] = {

            ...queue[index],

            ...changes,

            updatedAt: new Date().toISOString()

        };

        saveQueue(queue);

        return queue[index];

    }

    // ========================================
    // EINZELNE PARTIE ÜBERTRAGEN
    // ========================================

    const activeUploads = new Set();

    async function submitQueuedMatchInternal(matchId) {

        if (activeUploads.has(matchId)) {

            return null;

        }

        activeUploads.add(matchId);

        try {

            const entry = getEntry(matchId);

            if (!entry) {

                throw new Error(
                    "Partie wurde nicht gefunden."
                );

            }

            if (entry.operation !== "submit") {

                throw new Error(
                    "Ungültige Synchronisierungsaktion."
                );

            }

            if (!navigator.onLine) {

                return entry;

            }

            const user = await getCurrentUser();

            if (!user || user.id !== entry.ownerId) {

                throw new Error(
                    "Die Partie gehört einem anderen Account."
                );

            }

            if (
                entry.status === "submitted" ||
                entry.status === "confirmed"
            ) {

                return entry;

            }

            if (entry.status === "cancelled") {

                return entry;

            }

            const client = getClient();

            updateEntry(matchId, {

                status: "syncing",

                attempts: entry.attempts + 1,

                lastError: null

            });

            try {

                const { data, error } =

                    await client.rpc(

                        "submit_match_owned",

                        {

                            p_owner_id: entry.ownerId,

                            ...entry.payload

                        }

                    );

                if (error) {

                    throw error;

                }

                if (data !== matchId) {

                    throw new Error(
                        "Unerwartete Antwort von Supabase."
                    );

                }

                return updateEntry(matchId, {

                    status: "submitted",

                    submittedAt: new Date().toISOString(),

                    lastError: null

                });

            } catch (error) {

                updateEntry(matchId, {

                    status: "error",

                    lastError:
                        error.message ??
                        "Unbekannter Übertragungsfehler."

                });

                throw error;

            }

        } finally {

            activeUploads.delete(matchId);

        }

    }

    // ========================================
    // WARTESCHLANGE SYNCHRONISIEREN
    // ========================================

    async function syncQueue() {

        if (!navigator.onLine) {

            return [];

        }

        const user = await getCurrentUser();

        if (!user) {

            return [];

        }

        const entries = getEntriesForUser(user.id)

            .filter(entry =>

                entry.operation === "submit" &&

                [

                    "queued",

                    "syncing",

                    "error"

                ].includes(entry.status)

            );

        const results = [];

        for (const entry of entries) {

            try {

                const result = await submitQueuedMatch(

                    entry.matchId

                );

                results.push({

                    matchId: entry.matchId,

                    success: result?.status === "submitted",

                    status: result?.status ?? "busy"

                });

            } catch (error) {

                results.push({

                    matchId: entry.matchId,

                    success: false,

                    error: error.message

                });

            }

        }

        return results;

    }

        // ========================================
    // GEMEINSAME SYNCHRONISIERUNGSSPERRE
    // ========================================

    const LOCK_NAME =
        "kortn-dibbln-match-sync-lock-v1";

    async function withSyncLock(callback) {

        if (!navigator.locks?.request) {

            throw new Error(
                "Dieser Browser unterstützt keine sichere Online-Synchronisierung."
            );

        }

        return navigator.locks.request(

            LOCK_NAME,

            { mode: "exclusive" },

            async () => {

                return await callback();

            }

        );

}


    // ========================================
    // GESICHERTE WARTESCHLANGENOPERATIONEN
    // ========================================

    async function enqueueMatch(gameType, match, ownerId) {

        return withSyncLock(() => {

            return enqueueMatchInternal(
                gameType,
                match,
                ownerId
            );

        });

    }


    async function submitQueuedMatch(matchId) {

        return withSyncLock(() => {

            return submitQueuedMatchInternal(matchId);

        });

    }


    // ========================================
    // PARTIE SICHER STORNIEREN
    // ========================================

    async function cancelQueuedMatch(matchId, ownerId) {

        return withSyncLock(async () => {

            const entry = getEntry(matchId);

            // Keine Online-Partie vorhanden

            if (!entry) {

                return {
                    allowed: false,
                    status: "missing",
                    message:
                        "Kein Synchronisierungseintrag vorhanden."
                };

            }


            // Account überprüfen

            if (!ownerId || entry.ownerId !== ownerId) {

                return {
                    allowed: false,
                    status: "account_mismatch",
                    message:
                        "Diese Partie gehört einem anderen Account."
                };

            }


            // Bereits erledigte Stornierung

            if (entry.status === "cancelled") {

                return {
                    allowed: true,
                    status: "cancelled"
                };

            }


            // Bereits bestätigte Partie

            if (entry.status === "confirmed") {

                return {
                    allowed: false,
                    status: "confirmed",
                    message:
                        "Diese Partie wurde bereits bestätigt."
                };

            }


            // Noch nie versucht zu übertragen

            if (
                entry.status === "queued" &&
                entry.attempts === 0
            ) {

                updateEntry(matchId, {

                    operation: "cancel",

                    status: "cancelled",

                    cancelledAt: new Date().toISOString(),

                    lastError: null

                });

                return {
                    allowed: true,
                    status: "cancelled"
                };

            }


            // Internetverbindung erforderlich

            if (!navigator.onLine) {

                return {
                    allowed: false,
                    status: "offline",
                    message:
                        "Für diese Korrektur ist eine Internetverbindung erforderlich."
                };

            }


            try {

                const user = await getCurrentUser();

                if (!user || user.id !== entry.ownerId) {

                    return {
                        allowed: false,
                        status: "account_mismatch",
                        message:
                            "Bitte melde dich mit dem ursprünglichen Account an."
                    };

                }


                const client = getClient();

                const { data, error } = await client.rpc(

                    "cancel_match_safe",

                    {

                        p_owner_id: entry.ownerId,

                        ...entry.payload

                    }

                );

                if (error) {

                    throw error;

                }


                // Bestätigte Partie darf nicht
                // rückgängig gemacht werden

                if (data === "confirmed") {

                    updateEntry(matchId, {

                        status: "confirmed",

                        lastError: null

                    });

                    return {
                        allowed: false,
                        status: "confirmed",
                        message:
                            "Diese Partie wurde bereits bestätigt und kann nicht mehr rückgängig gemacht werden."
                    };

                }


                // Stornierte oder abgelehnte Partie

                if (
                    data === "cancelled" ||
                    data === "rejected"
                ) {

                    updateEntry(matchId, {

                        operation: "cancel",

                        status: "cancelled",

                        serverStatus: data,

                        cancelledAt:
                            new Date().toISOString(),

                        lastError: null

                    });

                    return {
                        allowed: true,
                        status: data
                    };

                }


                throw new Error(
                    "Unbekannter Partienstatus."
                );

            } catch (error) {

                return {
                    allowed: false,
                    status: "error",
                    message:
                        error.message ??
                        "Die Stornierung ist fehlgeschlagen."
                };

            }

        });

    }


    // ========================================
    // AUTOMATISCHE SYNCHRONISIERUNG
    // ========================================

    let autoSyncInitialized = false;

    let autoSyncRunning = false;

    let autoSyncTimer = null;

    const AUTO_SYNC_INTERVAL = 60000;


    // ========================================
    // WARTENDE PARTIEN ERKENNEN
    // ========================================

    function hasPendingUploads() {

        return getQueue().some(entry =>

            entry.operation === "submit" &&

            [

                "queued",

                "syncing",

                "error"

            ].includes(entry.status)

        );

    }


    // ========================================
    // AUTOMATISCHEN VERSUCH AUSFÜHREN
    // ========================================

    async function runAutoSync() {

        if (autoSyncRunning) {

            return;

        }

        if (!navigator.onLine) {

            return;

        }

        autoSyncRunning = true;

        try {

            if (!hasPendingUploads()) {

                return;

            }

            const results = await syncQueue();

            if (results.length > 0) {

                console.info(

                    "Kortn Dibbln – Online-Synchronisierung:",

                    results

                );

            }

        } catch (error) {

            console.warn(

                "Kortn Dibbln – Synchronisierung momentan nicht möglich:",

                error.message

            );

        } finally {

            autoSyncRunning = false;

        }

    }


    // ========================================
    // SYNCHRONISIERUNG EINPLANEN
    // ========================================

    function scheduleAutoSync(delay = 1000) {

        if (autoSyncTimer !== null) {

            clearTimeout(autoSyncTimer);

        }

        autoSyncTimer = setTimeout(() => {

            autoSyncTimer = null;

            void runAutoSync();

        }, delay);

    }


    // ========================================
    // AUTOMATISCHE SYNCHRONISIERUNG STARTEN
    // ========================================

    function initializeAutoSync() {

        if (autoSyncInitialized) {

            return;

        }

        if (

            typeof supabaseClient === "undefined" ||

            !supabaseClient

        ) {

            return;

        }

        if (!navigator.locks?.request) {

            console.warn(

                "Kortn Dibbln – Sichere Synchronisierung nicht verfügbar."

            );

            return;

        }

        autoSyncInitialized = true;


        // Internet wieder verfügbar

        window.addEventListener("online", () => {

            scheduleAutoSync();

        });


        // App wieder im Vordergrund

        document.addEventListener(

            "visibilitychange",

            () => {

                if (document.visibilityState === "visible") {

                    scheduleAutoSync();

                }

            }

        );


        // Warteschlange wurde verändert

        window.addEventListener(

            "match-sync-updated",

            () => {

                if (!autoSyncRunning) {

                    scheduleAutoSync();

                }

            }

        );


        // Änderungen aus anderen Browser-Tabs

        window.addEventListener("storage", event => {

            if (event.key === STORAGE_KEY) {

                if (!autoSyncRunning) {

                    scheduleAutoSync();

                }

            }

        });


        // Anmeldung oder Account-Wechsel

        supabaseClient.auth.onAuthStateChange(

            event => {

                if (

                    event === "INITIAL_SESSION" ||

                    event === "SIGNED_IN" ||

                    event === "TOKEN_REFRESHED"

                ) {

                    scheduleAutoSync();

                }

            }

        );


        // Regelmäßige Wiederholungsversuche

        setInterval(() => {

            if (document.visibilityState === "visible") {

                void runAutoSync();

            }

        }, AUTO_SYNC_INTERVAL);


        // Erster Versuch nach dem Seitenstart

        scheduleAutoSync();


        console.info(

            "Kortn Dibbln – Automatische Synchronisierung aktiv."

        );

    }


    // ========================================
    // ÖFFENTLICHE FUNKTIONEN
    // ========================================

    return {

        getQueue,

        getEntry,

        getEntriesForUser,

        getSummary,

        hasOnlinePlayers,

        createPayload,

        enqueueMatch,

        getCurrentUser,

        getLocalUserId,

        submitQueuedMatch,

        syncQueue,

        withSyncLock,

        cancelQueuedMatch,

        runAutoSync,

        initializeAutoSync

    };

})();

MatchSync.initializeAutoSync();
