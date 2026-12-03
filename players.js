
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

        const previousNames = Array.from(
            container.querySelectorAll(".player-name-input"),
            input => input.value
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

        // Auswahllisten aktualisieren

        function refreshOptions() {

            slots.forEach((slot, index) => {

                const currentValue = slot.select.value;

                const selectedNames = slots
                    .filter((_, i) => i !== index)
                    .map(other => PlayerStore.compareName(
                        other.input.value
                    ));

                slot.select.innerHTML = "";

                // Standardspieler

                const placeholder =
                    document.createElement("option");

                placeholder.value = "";
                placeholder.textContent = `Spieler ${index + 1}`;

                slot.select.appendChild(placeholder);

                // Gespeicherte Spieler

                savedPlayers.forEach(player => {

                    const option =
                        document.createElement("option");

                    option.value = player.id;
                    option.textContent = player.name;

                    option.disabled =
                        player.id !== currentValue &&
                        selectedNames.includes(
                            PlayerStore.compareName(player.name)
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

        // Spielerplätze erstellen

        for (let i = 0; i < count; i++) {

            const wrapper = document.createElement("div");

            wrapper.className = "player-picker";

            const select = document.createElement("select");

            select.className = "player-picker-select";

            select.setAttribute(
                "aria-label",
                `Spieler ${i + 1} auswählen`
            );

            // Namensfeld für bestehende Spiellogik

            const input = document.createElement("input");

            input.type = "text";
            input.id = `player-${i}`;

            input.className = "player-name-input";

            input.placeholder = `Spieler ${i + 1}`;
            input.maxLength = 40;
            input.autocomplete = "off";

            input.value = previousNames[i] || "";

            input.hidden = true;

            wrapper.append(select, input);

            container.appendChild(wrapper);

            slots.push({
                select,
                input
            });

            // Spieler auswählen

            select.addEventListener("change", () => {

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
            });
        }

        refreshOptions();

        // Auswahl bei geänderter Spieleranzahl erhalten

        slots.forEach(slot => {

            if (!slot.input.value.trim()) {
                return;
            }

            const savedPlayer = savedPlayers.find(
                player =>
                    PlayerStore.compareName(player.name) ===
                    PlayerStore.compareName(slot.input.value)
            );

            if (savedPlayer) {

                slot.select.value = savedPlayer.id;

            } else {

                slot.select.value = "manual";
                slot.input.hidden = false;
            }
        });

        refreshOptions();

        onChange?.();
    }

    // Doppelte Spielernamen überprüfen

    function validate(names) {

        const usedNames = new Set();

        for (let i = 0; i < names.length; i++) {

            const name =
                names[i].trim() || `Spieler ${i + 1}`;

            const normalized =
                PlayerStore.compareName(name);

            if (usedNames.has(normalized)) {

                alert(
                    `Der Spieler "${name}" wurde mehrfach ausgewählt.\n\n` +
                    "Bitte verwende unterschiedliche Spielernamen."
                );

                return false;
            }

            usedNames.add(normalized);
        }

        return true;
    }

    return {
        render,
        validate
    };

})();

