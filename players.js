
// ========================================
// GEMEINSAME SPIELERVERWALTUNG
// ========================================

const PlayerStore = (() => {

    const STORAGE_KEY = "kortn-dibbln-players-v1";

    // Spielernamen vereinheitlichen

    function normalize(name) {
        return name.trim().replace(/\s+/g, " ");
    }

    function compareName(name) {
        return normalize(name).toLocaleLowerCase("de-AT");
    }

    // Gespeicherte Spieler laden

    function getAll() {

        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) {
            return [];
        }

        const players = JSON.parse(saved);

        if (!Array.isArray(players)) {
            throw new Error("Die Spielerliste ist beschädigt.");
        }

        return players
            .map(player => ({
                ...player,
                onlineId: player.onlineId ?? null,
                username: player.username ?? null
            }))
            .sort((a, b) =>
                a.name.localeCompare(b.name, "de-AT")
            );
    }

    // Spielerliste speichern

    function save(players) {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(players)
        );
    }

    // Namen validieren

    function validateName(name, excludedId = null) {
        const cleaned = normalize(name);

        if (!cleaned) {
            throw new Error("Bitte einen Namen eingeben.");
        }

        if (cleaned.length > 40) {
            throw new Error(
                "Der Name darf maximal 40 Zeichen haben."
            );
        }

        const exists = getAll().some(player =>
            player.id !== excludedId &&
            compareName(player.name) === compareName(cleaned)
        );

        if (exists) {
            throw new Error(
                "Dieser Spieler ist bereits gespeichert."
            );
        }

        return cleaned;
    }

    // Spieler hinzufügen

    function add(name) {

        const cleaned = validateName(name);

        const players = getAll();

        const player = {
            id: crypto.randomUUID(),
            name: cleaned,
            onlineId: null,
            username: null
        };

        players.push(player);

        save(players);

        return player;
    }

    // Spieler umbenennen

    function rename(id, name) {
        const cleaned = validateName(name, id);

        const players = getAll();

        const player = players.find(p => p.id === id);

        if (!player) {
            throw new Error("Spieler nicht gefunden.");
        }

        player.name = cleaned;

        save(players);
    }

    // Spieler löschen

    function remove(id) {
        const players = getAll().filter(
            player => player.id !== id
        );

        save(players);
    }

    
    // ========================================
    // ONLINE-SPIELER
    // ========================================

    function validateOnlineProfile(profile) {

        if (
            !profile ||
            typeof profile.id !== "string" ||
            typeof profile.username !== "string" ||
            typeof profile.display_name !== "string"
        ) {
            throw new Error("Ungültiges Online-Spielerprofil.");
        }

    }

    function isOnlineSaved(onlineId) {

        return getAll().some(
            player => player.onlineId === onlineId
        );

    }

    // ========================================
    // ONLINE-SPIELER HINZUFÜGEN
    // ========================================

    function addOnline(profile, localName = profile.display_name) {

        validateOnlineProfile(profile);

        if (isOnlineSaved(profile.id)) {

            throw new Error(
                "Dieser Online-Spieler ist bereits gespeichert."
            );

        }

        const cleaned = validateName(localName);

        const players = getAll();

        const player = {

            id: crypto.randomUUID(),

            name: cleaned,

            onlineId: profile.id,

            username: profile.username

        };

        players.push(player);

        save(players);

        return player;

    }

    // ========================================
    // LOKALEN SPIELER VERKNÜPFEN
    // ========================================

    function linkOnline(localId, profile) {

        validateOnlineProfile(profile);

        const players = getAll();

        const player = players.find(
            p => p.id === localId
        );

        if (!player) {

            throw new Error("Spieler nicht gefunden.");

        }

        if (player.onlineId) {

            throw new Error(
                "Dieser Spieler ist bereits verknüpft."
            );

        }

        const alreadyLinked = players.some(
            p =>
                p.id !== localId &&
                p.onlineId === profile.id
        );

        if (alreadyLinked) {

            throw new Error(
                "Dieser Online-Account ist bereits " +
                "mit einem anderen Spieler verknüpft."
            );

        }

        player.onlineId = profile.id;

        player.username = profile.username;

        save(players);

        return player;

    }

    // ========================================
    // ONLINE-VERKNÜPFUNG ENTFERNEN
    // ========================================

    function unlinkOnline(localId) {

        const players = getAll();

        const player = players.find(
            p => p.id === localId
        );

        if (!player) {

            throw new Error("Spieler nicht gefunden.");

        }

        player.onlineId = null;

        player.username = null;

        save(players);

        return player;

    }


    // Öffentliche Funktionen

    return {
        getAll,
        add,
        rename,
        remove,
        compareName,
        addOnline,
        linkOnline,
        unlinkOnline,
        isOnlineSaved
    };

})();



// ========================================
// GEMEINSAME SPIELERAUSWAHL
// ========================================

const PlayerPicker = (() => {

    function render(container, count, onChange) {

        // Bisherige Auswahl anhand der IDs sichern

        const previousSelections = Array.from(

            container.querySelectorAll(".player-picker"),

            wrapper => ({

                selection:
                    wrapper.querySelector("select").value,

                name:
                    wrapper.querySelector("input").value

            })

        );

        let savedPlayers = [];

        try {

            savedPlayers = PlayerStore.getAll();

        } catch (error) {

            console.error(
                "Spielerliste konnte nicht geladen werden.",
                error
            );

        }

        container.innerHTML = "";

        const slots = [];

        // ========================================
        // AUSWAHLLISTEN AKTUALISIEREN
        // ========================================

        function refreshOptions() {

            slots.forEach((slot, index) => {

                const currentValue = slot.selection;

                const selectedNames = slots
                    .filter((_, i) => i !== index)
                    .map(other => PlayerStore.compareName(

                        other.input.value ||
                        other.input.placeholder

                    ));

                const selectedIds = slots
                    .filter((_, i) => i !== index)
                    .map(other => other.selection);

                slot.select.innerHTML = "";

                // Standardspieler

                const placeholder =
                    document.createElement("option");

                placeholder.value = "";

                placeholder.textContent =
                    `Spieler ${index + 1}`;

                slot.select.appendChild(placeholder);

                // Gespeicherte Spieler

                savedPlayers.forEach(player => {

                    const option =
                        document.createElement("option");

                    option.value = player.id;

                    option.textContent = player.onlineId

                        ? `☁ ${player.name} (@${player.username})`

                        : player.name;

                    option.disabled =

                        player.id !== currentValue &&

                        (
                            selectedIds.includes(player.id) ||

                            selectedNames.includes(
                                PlayerStore.compareName(player.name)
                            )
                        );

                    slot.select.appendChild(option);

                });

                // Gastspieler

                const manualOption =
                    document.createElement("option");

                manualOption.value = "manual";

                manualOption.textContent =
                    "+ Namen selbst eingeben";

                slot.select.appendChild(manualOption);

                slot.select.value = currentValue;

            });

        }

        // ========================================
        // SPIELERPLÄTZE ERSTELLEN
        // ========================================

        for (let i = 0; i < count; i++) {

            const wrapper = document.createElement("div");

            wrapper.className = "player-picker";

            const select = document.createElement("select");

            select.className = "player-picker-select";

            select.setAttribute(

                "aria-label",

                `Spieler ${i + 1} auswählen`

            );

            // Namensfeld für die Spiellogik

            const input = document.createElement("input");

            input.type = "text";

            input.id = `player-${i}`;

            input.className = "player-name-input";

            input.placeholder = `Spieler ${i + 1}`;

            input.maxLength = 40;

            input.autocomplete = "off";

            input.hidden = true;

            input.value = "";

            // Bisherige Auswahl wiederherstellen

            const previous = previousSelections[i];

            let selection = "";

            if (previous?.selection === "manual") {

                selection = "manual";

                input.value = previous.name;

                input.hidden = false;

            } else if (previous?.selection) {

                const player = savedPlayers.find(

                    p => p.id === previous.selection

                );

                if (player) {

                    selection = player.id;

                    input.value = player.name;

                } else {

                    // Gelöschter Spieler wird zum Gast

                    selection = "manual";

                    input.value = previous.name;

                    input.hidden = false;

                }

            }

            wrapper.append(select, input);

            container.appendChild(wrapper);

            const slot = {

                select,

                input,

                selection

            };

            slots.push(slot);

            // ========================================
            // SPIELER AUSWÄHLEN
            // ========================================

            select.addEventListener("change", () => {

                slot.selection = select.value;

                if (select.value === "manual") {

                    input.value = "";

                    input.hidden = false;

                    input.focus();

                } else {

                    input.hidden = true;

                    const player = savedPlayers.find(

                        p => p.id === select.value

                    );

                    input.value = player

                        ? player.name

                        : "";

                }

                refreshOptions();

                onChange?.();

            });

            // Gastnamen aktualisieren

            input.addEventListener("input", () => {

                refreshOptions();

                onChange?.();

            });

        }

        refreshOptions();

        onChange?.();

    }

    // ========================================
    // SPIELERIDENTITÄT AUSLESEN
    // ========================================

    function getPlayer(container, index) {

        const wrapper = container.querySelectorAll(
            ".player-picker"
        )[index];

        if (!wrapper) {

            throw new Error(
                "Spielerplatz wurde nicht gefunden."
            );

        }

        const select = wrapper.querySelector("select");

        const input = wrapper.querySelector("input");

        const name = input.value.trim()
            || `Spieler ${index + 1}`;

        // Standardspieler und manuelle Gäste

        if (
            !select.value ||
            select.value === "manual"
        ) {

            return {

                name,

                localId: null,

                onlineId: null,

                username: null

            };

        }

        // Gespeicherten Spieler anhand seiner ID finden

        const player = PlayerStore.getAll().find(

            p => p.id === select.value

        );

        if (!player) {

            throw new Error(

                "Ein ausgewählter Spieler existiert " +
                "nicht mehr. Bitte Auswahl aktualisieren."

            );

        }

        return {

            name: player.name,

            localId: player.id,

            onlineId: player.onlineId ?? null,

            username: player.username ?? null

        };

    }

    // ========================================
    // ALLE AUSGEWÄHLTEN SPIELER AUSLESEN
    // ========================================

    function getPlayers(container) {

        const count = container.querySelectorAll(
            ".player-picker"
        ).length;

        return Array.from(

            { length: count },

            (_, index) => getPlayer(container, index)

        );

    }

    // ========================================
    // DOPPELTE SPIELER VERHINDERN
    // ========================================

    function validate(players) {

        const usedNames = new Set();

        const usedOnlineIds = new Set();

        const usedLocalIds = new Set();

        for (let i = 0; i < players.length; i++) {

            const entry = players[i];

            // Kompatibilität mit bisheriger Namensprüfung

            const player = typeof entry === "string"

                ? { name: entry }

                : entry;

            const name = player.name.trim()
                || `Spieler ${i + 1}`;

            const normalized =
                PlayerStore.compareName(name);

            if (

                usedNames.has(normalized) ||

                (
                    player.localId &&
                    usedLocalIds.has(player.localId)
                ) ||

                (
                    player.onlineId &&
                    usedOnlineIds.has(player.onlineId)
                )

            ) {

                alert(

                    `Der Spieler "${name}" wurde ` +
                    `mehrfach ausgewählt.\n\n` +

                    "Bitte verwende unterschiedliche Spieler."

                );

                return false;

            }

            usedNames.add(normalized);

            if (player.localId) {

                usedLocalIds.add(player.localId);

            }

            if (player.onlineId) {

                usedOnlineIds.add(player.onlineId);

            }

        }

        return true;

    }

    return {

        render,

        validate,

        getPlayer,

        getPlayers

    };

})();

