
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

    function enqueueMatch(gameType, match, ownerId) {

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

    async function submitQueuedMatch(matchId) {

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

            if (entry.status === "submitted") {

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

                        "submit_match",

                        entry.payload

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

        submitQueuedMatch,

        syncQueue

    };

})();
