
// ========================================
// HTML-ELEMENTE
// ========================================

const savedPlayers =
    document.getElementById("savedPlayers");

const savedPlayerCount =
    document.getElementById("savedPlayerCount");

const newPlayerName =
    document.getElementById("newPlayerName");

const addPlayerForm =
    document.getElementById("addPlayerForm");

const settingsMessage =
    document.getElementById("settingsMessage");

let editingPlayerId = null;

// ========================================
// HILFSFUNKTIONEN
// ========================================

function element(tag, text = "", className = "") {
    const node = document.createElement(tag);

    node.textContent = text;
    node.className = className;

    return node;
}

function createButton(label, action, className = "") {
    const button = element("button", label, className);

    button.type = "button";

    button.addEventListener("click", action);

    return button;
}

// ========================================
// MELDUNGEN
// ========================================

function showMessage(message, error = false) {
    settingsMessage.textContent = message;

    settingsMessage.className =
        "settings-message " +
        (error ? "negative" : "positive");
}

// ========================================
// SPIELERLISTE ANZEIGEN
// ========================================

function renderPlayers() {
    savedPlayers.innerHTML = "";

    let players;

    try {
        players = PlayerStore.getAll();

    } catch (error) {
        showMessage(error.message, true);
        return;
    }

    const onlineCount = players.filter(
        player => player.onlineId
    ).length;

    savedPlayerCount.textContent =
        `${players.length} gespeicherte Spieler` +
        ` · ${onlineCount} Online-Spieler`;

    // Noch keine Spieler vorhanden

    if (players.length === 0) {
        savedPlayers.appendChild(
            element(
                "p",
                "Noch keine Spieler gespeichert.",
                "empty-player-list"
            )
        );

        return;
    }

    // Spieler anzeigen

    players.forEach(player => {

        const card = element(
            "div", "", "saved-player-card"
        );

        if (editingPlayerId === player.id) {

            renderEditMode(card, player);

        } else {

            renderNormalMode(card, player);

        }

        savedPlayers.appendChild(card);
    });
}

// ========================================
// NORMALE SPIELERANZEIGE
// ========================================


function renderNormalMode(card, player) {

    const avatar = element(
        "div",
        player.name.charAt(0).toUpperCase(),
        "saved-player-avatar"
    );

    // Spielername und Account-Informationen

    const identity = element(
        "div",
        "",
        "saved-player-identity"
    );

    const name = element(
        "strong",
        player.name,
        "saved-player-name"
    );

    const accountInfo = element(

        "small",

        player.onlineId
            ? `☁ @${player.username}`
            : "Lokaler Spieler",

        player.onlineId
            ? "saved-player-online"
            : "saved-player-local"

    );

    identity.append(name, accountInfo);

    // Spieler bearbeiten

    const editButton = createButton(
        "✎",
        () => {
            editingPlayerId = player.id;
            renderPlayers();
        },
        "player-edit-button"
    );

    editButton.title = "Spieler bearbeiten";

    editButton.setAttribute(
        "aria-label",
        "Spieler bearbeiten"
    );

    // Spieler entfernen

    const deleteButton = createButton(
        "×",
        () => deletePlayer(player),
        "player-delete-button"
    );

    deleteButton.title = "Spieler entfernen";

    deleteButton.setAttribute(
        "aria-label",
        "Spieler entfernen"
    );

    card.append(
        avatar,
        identity,
        editButton,
        deleteButton
    );

}


// ========================================
// SPIELER BEARBEITEN
// ========================================


function renderEditMode(card, player) {

    const wrapper = element(
        "div",
        "",
        "saved-player-edit-wrapper"
    );

    const editRow = element(
        "div",
        "",
        "saved-player-edit-row"
    );

    const input = document.createElement("input");

    input.type = "text";
    input.value = player.name;
    input.maxLength = 40;

    input.className = "player-edit-input";

    function saveName() {

        try {

            PlayerStore.rename(player.id, input.value);

            editingPlayerId = null;

            renderPlayers();

            showMessage("Spielername aktualisiert.");

        } catch (error) {

            showMessage(error.message, true);

        }

    }

    const saveButton = createButton(
        "✓",
        saveName,
        "player-edit-button"
    );

    saveButton.setAttribute(
        "aria-label",
        "Änderung speichern"
    );

    const cancelButton = createButton(
        "×",
        () => {

            editingPlayerId = null;
            renderPlayers();

        },
        "player-delete-button"
    );

    cancelButton.setAttribute(
        "aria-label",
        "Bearbeitung abbrechen"
    );

    input.addEventListener("keydown", event => {

        if (event.key === "Enter") {

            event.preventDefault();

            saveName();

        }

        if (event.key === "Escape") {

            editingPlayerId = null;

            renderPlayers();

        }

    });

    editRow.append(
        input,
        saveButton,
        cancelButton
    );

    wrapper.appendChild(editRow);

    // ONLINE-ACCOUNT

    if (player.onlineId) {

        const info = element(

            "p",

            `Verknüpft mit @${player.username}`,

            "saved-player-online"

        );

        wrapper.appendChild(info);

        const unlinkButton = createButton(

            "Online-Verknüpfung entfernen",

            () => {

                const confirmed = confirm(

                    "Möchtest du die Online-Verknüpfung " +
                    "wirklich entfernen?\n\n" +

                    "Der lokale Spieler und sein " +
                    "Online-Account bleiben bestehen."

                );

                if (!confirmed) return;

                try {

                    PlayerStore.unlinkOnline(player.id);

                    editingPlayerId = null;

                    renderPlayers();

                    showMessage(
                        "Online-Verknüpfung entfernt."
                    );

                } catch (error) {

                    showMessage(error.message, true);

                }

            },

            "secondary-button"

        );

        wrapper.appendChild(unlinkButton);

    } else {

        const linkButton = createButton(

            "Mit Online-Account verknüpfen",

            () => {

                startOnlineLink(player.id);

            },

            "secondary-button"

        );

        wrapper.appendChild(linkButton);

    }

    card.appendChild(wrapper);

}


// ========================================
// SPIELER HINZUFÜGEN
// ========================================

addPlayerForm.addEventListener("submit", event => {
    event.preventDefault();

    try {
        const player = PlayerStore.add(
            newPlayerName.value
        );

        newPlayerName.value = "";

        editingPlayerId = null;

        renderPlayers();

        showMessage(
            `${player.name} wurde hinzugefügt.`
        );

    } catch (error) {
        showMessage(error.message, true);
    }
});

// ========================================
// SPIELER LÖSCHEN
// ========================================

function deletePlayer(player) {

    const confirmed = confirm(

        `Möchtest du ${player.name} wirklich ` +
        `aus deiner Spielerliste entfernen?\n\n` +

        "Laufende Spiele bleiben unverändert." +

        (
            player.onlineId
                ? "\n\nDer Online-Account bleibt bestehen."
                : ""
        )

    );

    if (!confirmed) return;

    try {

        PlayerStore.remove(player.id);

        editingPlayerId = null;

        renderPlayers();

        showMessage(
            `${player.name} wurde entfernt.`
        );

    } catch (error) {

        showMessage(error.message, true);

    }

}

// ========================================
// APP STARTEN
// ========================================

renderPlayers();


// ========================================
// EINSTELLUNGSTABS
// ========================================

const playersTab = document.getElementById("playersTab");
const designTab = document.getElementById("designTab");

const playersPanel = document.getElementById("playersPanel");
const designPanel = document.getElementById("designPanel");

function openSettingsTab(tab) {
    const showPlayers = tab === "players";

    playersPanel.hidden = !showPlayers;
    designPanel.hidden = showPlayers;

    playersTab.classList.toggle(
        "selected", showPlayers
    );

    designTab.classList.toggle(
        "selected", !showPlayers
    );

    playersTab.setAttribute(
        "aria-pressed", String(showPlayers)
    );

    designTab.setAttribute(
        "aria-pressed", String(!showPlayers)
    );
}

playersTab.addEventListener("click", () => {
    openSettingsTab("players");
});

designTab.addEventListener("click", () => {
    openSettingsTab("design");
});

// ========================================
// DESIGN-ELEMENTE
// ========================================

const themeOptions =
    document.getElementById("themeOptions");

const customThemeSettings =
    document.getElementById("customThemeSettings");

const customBackground =
    document.getElementById("customBackground");

const customCard =
    document.getElementById("customCard");

const customAccent =
    document.getElementById("customAccent");

const backgroundOpacity =
    document.getElementById("backgroundOpacity");

const opacityValue =
    document.getElementById("opacityValue");

const backgroundOpacitySettings =
    document.getElementById("backgroundOpacitySettings");

const designMessage =
    document.getElementById("designMessage");

// ========================================
// DESIGNNAMEN
// ========================================

const themeNames = {
    default: "Standard",
    dark: "Dunkel",
    blue: "Nachtblau",
    bordeaux: "Bordeaux",
    casino: "Casino",
    purple: "Violett",
    sgv: "SG Vulkanland",
    custom: "Eigene Farben"
};

// ========================================
// FARBSCHEMATA ANZEIGEN
// ========================================

function renderThemeOptions() {
    themeOptions.innerHTML = "";

    const activeTheme = readDesignSetting(
        THEME_KEY, "default"
    );

    Object.entries(themeNames).forEach(
        ([key, name]) => {

            const button =
                document.createElement("button");

            button.type = "button";
            button.className = "theme-option";

            button.classList.toggle(
                "selected", activeTheme === key
            );

            button.setAttribute(
                "aria-pressed",
                String(activeTheme === key)
            );

            const preview =
                document.createElement("div");

            preview.className = "theme-preview";

            if (key === "custom") {

                preview.classList.add(
                    "custom-theme-preview"
                );

            } else {

                const theme = THEMES[key];

                preview.style.backgroundColor =
                    theme["--background"];

                const card =
                    document.createElement("div");

                card.className = "theme-preview-card";

                card.style.backgroundColor =
                    theme["--card"];

                const accent =
                    document.createElement("div");

                accent.className = "theme-preview-accent";

                accent.style.backgroundColor =
                    theme["--accent"];

                preview.append(card, accent);
            }

            const title =
                document.createElement("span");

            title.textContent = name;

            button.append(preview, title);

            button.addEventListener("click", () => {

                applyTheme(key);

                // SGV-Farbschema aktiviert auch das Logo

                if (key === "sgv") {
                    applyBackground("sgv");
                }

                renderThemeOptions();
                updateBackgroundOptions();

                designMessage.textContent =
                    `${name} ausgewählt.`;

            });

            themeOptions.appendChild(button);
        }
    );

    customThemeSettings.hidden =
        activeTheme !== "custom";
}

// ========================================
// EIGENE FARBEN
// ========================================

function loadCustomColors() {
    const colors = getCustomTheme();

    customBackground.value = colors.background;
    customCard.value = colors.card;
    customAccent.value = colors.accent;
}

function updateCustomColors() {
    saveCustomTheme({
        background: customBackground.value,
        card: customCard.value,
        accent: customAccent.value
    });
}

customBackground.addEventListener(
    "input", updateCustomColors
);

customCard.addEventListener(
    "input", updateCustomColors
);

customAccent.addEventListener(
    "input", updateCustomColors
);

// ========================================
// HINTERGRUNDAUSWAHL
// ========================================

const backgroundButtons =
    document.querySelectorAll(".background-option");

function updateBackgroundOptions() {
    const activeBackground = readDesignSetting(
        BACKGROUND_KEY, "default"
    );

    backgroundButtons.forEach(button => {

        const selected =
            button.dataset.background === activeBackground;

        button.classList.toggle(
            "selected", selected
        );

        button.setAttribute(
            "aria-pressed", String(selected)
        );
    });

    backgroundOpacitySettings.hidden =
        activeBackground === "default";
}

backgroundButtons.forEach(button => {

    button.addEventListener("click", () => {

        const background =
            button.dataset.background;

        applyBackground(background);

        // SGV-Hintergrund erhält passende Vereinsfarben

        if (background === "sgv") {
            applyTheme("sgv");
        }

        renderThemeOptions();
        updateBackgroundOptions();

        designMessage.textContent =
            "Hintergrund aktualisiert.";
    });
});

// ========================================
// HINTERGRUNDINTENSITÄT
// ========================================

backgroundOpacity.addEventListener("input", () => {

    applyBackgroundOpacity(
        backgroundOpacity.value
    );

    opacityValue.textContent =
        `${backgroundOpacity.value} %`;
});

// ========================================
// STANDARD WIEDERHERSTELLEN
// ========================================

document.getElementById("resetDesign")
    .addEventListener("click", () => {

        resetThemeSettings();

        renderThemeOptions();
        updateBackgroundOptions();

        backgroundOpacity.value = 15;
        opacityValue.textContent = "15 %";

        designMessage.textContent =
            "Standarddesign wiederhergestellt.";
    });

// ========================================
// DESIGNVERWALTUNG STARTEN
// ========================================

loadCustomColors();

renderThemeOptions();
updateBackgroundOptions();

backgroundOpacity.value =
    readDesignSetting(OPACITY_KEY, "15");

opacityValue.textContent =
    `${backgroundOpacity.value} %`;

openSettingsTab("players");


// ========================================
// ONLINE-SPIELERVERWALTUNG
// ========================================

const onlinePlayerStatus =
    document.getElementById("onlinePlayerStatus");

const onlineLoginRequired =
    document.getElementById("onlineLoginRequired");

const onlinePlayerControls =
    document.getElementById("onlinePlayerControls");

const onlinePlayerMessage =
    document.getElementById("onlinePlayerMessage");

const onlineSearchForm =
    document.getElementById("onlineSearchForm");

const onlineSearchInput =
    document.getElementById("onlineSearchInput");

const onlineSearchResults =
    document.getElementById("onlineSearchResults");

const addOwnAccount =
    document.getElementById("addOwnAccount");

let linkingPlayerId = null;

let onlineUser = null;

let onlineSearchVersion = 0;

// ========================================
// ONLINE-MELDUNGEN
// ========================================

function showOnlineMessage(message, error = false) {

    onlinePlayerMessage.textContent = message;

    onlinePlayerMessage.className =
        "settings-message " +
        (error ? "negative" : "positive");

}

// ========================================
// ANMELDESTATUS ÜBERPRÜFEN
// ========================================

async function requireOnlineUser() {

    if (
        typeof supabaseClient === "undefined" ||
        !supabaseClient
    ) {

        throw new Error(
            "Der Online-Dienst ist nicht verfügbar."
        );

    }

    if (!navigator.onLine) {

        throw new Error(
            "Keine Internetverbindung."
        );

    }

    const { data, error } =
        await supabaseClient.auth.getUser();

    if (error || !data.user) {

        throw new Error(
            "Bitte melde dich zuerst mit deinem Account an."
        );

    }

    return data.user;

}

function updateOnlinePlayerStatus(user) {

    const previousId = onlineUser?.id;

    onlineUser = user || null;

    const signedIn = Boolean(onlineUser);

    onlineLoginRequired.hidden = signedIn;

    onlinePlayerControls.hidden = !signedIn;

    onlinePlayerStatus.textContent = signedIn
        ? "● Angemeldet"
        : "○ Nicht angemeldet";

    onlinePlayerStatus.classList.toggle(
        "connected",
        signedIn
    );

    if (previousId !== onlineUser?.id) {

        onlineSearchVersion++;

        onlineSearchResults.replaceChildren();

        linkingPlayerId = null;

        showOnlineMessage("");

    }

}

// ========================================
// ONLINE-VERKNÜPFUNG STARTEN
// ========================================

function startOnlineLink(localId) {

    if (!onlineUser) {

        showMessage(
            "Bitte melde dich zuerst mit deinem Account an.",
            true
        );

        onlineLoginRequired.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        return;

    }

    try {

        const player = PlayerStore.getAll().find(
            p => p.id === localId
        );

        if (!player) {

            throw new Error("Spieler nicht gefunden.");

        }

        linkingPlayerId = localId;

        onlineSearchVersion++;

        onlineSearchResults.replaceChildren();

        onlineSearchInput.value = player.name;

        showOnlineMessage(

            `Wähle den passenden Online-Account ` +
            `für ${player.name}.`

        );

        const cancel = createButton(

            "Verknüpfung abbrechen",

            () => {

                linkingPlayerId = null;

                onlineSearchVersion++;

                onlineSearchResults.replaceChildren();

                showOnlineMessage(
                    "Verknüpfung abgebrochen."
                );

            },

            "secondary-button"

        );

        onlineSearchResults.appendChild(cancel);

        onlineSearchInput.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        onlineSearchInput.focus();

    } catch (error) {

        showOnlineMessage(error.message, true);

    }

}

// ========================================
// ONLINE-ACCOUNT SPEICHERN
// ========================================

async function saveOnlinePlayer(profile) {

    const targetId = linkingPlayerId;

    const user = await requireOnlineUser();

    // Profil erneut von Supabase laden

    const { data, error } = await supabaseClient

        .from("profiles")

        .select("id, username, display_name")

        .eq("id", profile.id)

        .maybeSingle();

    if (error) throw error;

    if (!data) {

        throw new Error(
            "Dieser Online-Account existiert nicht mehr."
        );

    }

    if (
        onlineUser?.id !== user.id ||
        targetId !== linkingPlayerId
    ) {

        throw new Error(
            "Die Auswahl wurde geändert. Bitte erneut versuchen."
        );

    }

    profile = data;

    if (PlayerStore.isOnlineSaved(profile.id)) {

        throw new Error(
            "Dieser Online-Spieler ist bereits gespeichert."
        );

    }

    // Bestehenden lokalen Spieler verknüpfen

    if (targetId) {

        const localPlayer = PlayerStore.getAll().find(
            p => p.id === targetId
        );

        if (!localPlayer) {

            throw new Error("Lokaler Spieler nicht gefunden.");

        }

        const confirmed = confirm(

            `${localPlayer.name} wirklich mit ` +
            `@${profile.username} verknüpfen?`

        );

        if (!confirmed) return;

        PlayerStore.linkOnline(
            targetId,
            profile
        );

        linkingPlayerId = null;

        showOnlineMessage(
            `${localPlayer.name} wurde mit ` +
            `@${profile.username} verknüpft.`
        );

    } else {

        // Prüfen, ob ein lokaler Spieler
        // mit demselben Namen vorhanden ist

        const existing = PlayerStore.getAll().find(

            player =>

                PlayerStore.compareName(player.name) ===

                PlayerStore.compareName(
                    profile.display_name
                )

        );

        if (existing && !existing.onlineId) {

            const confirmed = confirm(

                `Der lokale Spieler "${existing.name}" ` +
                `ist bereits gespeichert.\n\n` +

                `Möchtest du ihn mit ` +
                `@${profile.username} verknüpfen?`

            );

            if (confirmed) {

                PlayerStore.linkOnline(
                    existing.id,
                    profile
                );

            } else {

                const alternativeName = prompt(

                    "Gib einen anderen lokalen " +
                    "Spielernamen ein:",

                    profile.username

                );

                if (alternativeName === null) return;

                PlayerStore.addOnline(
                    profile,
                    alternativeName
                );

            }

        } else if (existing) {

            const alternativeName = prompt(

                "Dieser Name wird bereits verwendet. " +
                "Gib einen anderen lokalen Namen ein:",

                profile.username

            );

            if (alternativeName === null) return;

            PlayerStore.addOnline(
                profile,
                alternativeName
            );

        } else {

            PlayerStore.addOnline(profile);

        }

        showOnlineMessage(

            `@${profile.username} wurde hinzugefügt.`

        );

    }

    editingPlayerId = null;

    onlineSearchVersion++;

    onlineSearchResults.replaceChildren();

    renderPlayers();

}

// ========================================
// SUCHERGEBNISSE ANZEIGEN
// ========================================

function renderOnlineSearchResults(profiles) {

    onlineSearchResults.replaceChildren();

    if (linkingPlayerId) {

        const cancel = createButton(

            "Verknüpfung abbrechen",

            () => {

                linkingPlayerId = null;

                onlineSearchVersion++;

                onlineSearchResults.replaceChildren();

                showOnlineMessage(
                    "Verknüpfung abgebrochen."
                );

            },

            "secondary-button"

        );

        onlineSearchResults.appendChild(cancel);

    }

    if (profiles.length === 0) {

        onlineSearchResults.appendChild(

            element(

                "p",

                "Keine passenden Online-Spieler gefunden.",

                "empty-player-list"

            )

        );

        return;

    }

    profiles.forEach(profile => {

        const card = element(
            "div",
            "",
            "online-search-card"
        );

        const identity = element(
            "div",
            "",
            "saved-player-identity"
        );

        const name = element(
            "strong",
            profile.display_name
        );

        const username = element(
            "small",
            "@" + profile.username,
            "saved-player-online"
        );

        identity.append(name, username);

        if (profile.id === onlineUser?.id) {

            identity.appendChild(

                element(
                    "small",
                    "Dein Account",
                    "saved-player-local"
                )

            );

        }

        const alreadySaved =
            PlayerStore.isOnlineSaved(profile.id);

        const button = createButton(

            alreadySaved

                ? "✓ Gespeichert"

                : linkingPlayerId

                    ? "Verknüpfen"

                    : "+ Hinzufügen",

            async () => {

                button.disabled = true;

                try {

                    await saveOnlinePlayer(profile);

                } catch (error) {

                    showOnlineMessage(error.message, true);

                } finally {

                    button.disabled =
                        PlayerStore.isOnlineSaved(profile.id);

                }

            },

            "online-add-button"

        );

        button.disabled = alreadySaved;

        card.append(identity, button);

        onlineSearchResults.appendChild(card);

    });

}

// ========================================
// ONLINE-SPIELER SUCHEN
// ========================================

onlineSearchForm.addEventListener(

    "submit",

    async event => {

        event.preventDefault();

        const search = onlineSearchInput.value

            .trim()

            .replace(/^@/, "");

        if (search.length < 2) {

            showOnlineMessage(

                "Bitte mindestens 2 Zeichen eingeben.",

                true

            );

            return;

        }

        const button = onlineSearchForm.querySelector(
            'button[type="submit"]'
        );

        const searchVersion = ++onlineSearchVersion;

        button.disabled = true;

        onlineSearchResults.replaceChildren();

        showOnlineMessage("Spieler werden gesucht …");

        try {

            const user = await requireOnlineUser();

            // SQL-Suchplatzhalter maskieren

            const escaped = search.replace(
                /[\\%_*]/g,
                "\\$&"
            );

            const pattern = `%${escaped}%`;

            const [byUsername, byName] =
                await Promise.all([

                    supabaseClient

                        .from("profiles")

                        .select(
                            "id, username, display_name"
                        )

                        .ilike("username", pattern)

                        .limit(20),

                    supabaseClient

                        .from("profiles")

                        .select(
                            "id, username, display_name"
                        )

                        .ilike("display_name", pattern)

                        .limit(20)

                ]);

            if (byUsername.error) throw byUsername.error;

            if (byName.error) throw byName.error;

            // Veraltete Suchanfragen ignorieren

            if (
                searchVersion !== onlineSearchVersion ||
                onlineUser?.id !== user.id
            ) {
                return;
            }

            // Doppelte Suchergebnisse entfernen

            const unique = new Map();

            [
                ...byUsername.data,
                ...byName.data
            ].forEach(profile => {

                unique.set(profile.id, profile);

            });

            const profiles = Array.from(
                unique.values()
            ).sort((a, b) =>

                a.display_name.localeCompare(
                    b.display_name,
                    "de-AT"
                )

            );

            renderOnlineSearchResults(profiles);

            showOnlineMessage(

                `${profiles.length} Spieler gefunden.` +

                (linkingPlayerId
                    ? " Bitte passenden Account verknüpfen."
                    : "")

            );

        } catch (error) {

            if (searchVersion === onlineSearchVersion) {

                showOnlineMessage(error.message, true);

            }

        } finally {

            button.disabled = false;

        }

    }

);

// ========================================
// EIGENEN ACCOUNT HINZUFÜGEN
// ========================================

addOwnAccount.addEventListener("click", async () => {

    addOwnAccount.disabled = true;

    try {

        linkingPlayerId = null;

        const user = await requireOnlineUser();

        const { data, error } = await supabaseClient

            .from("profiles")

            .select("id, username, display_name")

            .eq("id", user.id)

            .maybeSingle();

        if (error) throw error;

        if (!data) {

            throw new Error(

                "Bitte vervollständige zuerst " +
                "dein eigenes Spielerprofil."

            );

        }

        await saveOnlinePlayer(data);

    } catch (error) {

        showOnlineMessage(error.message, true);

    } finally {

        addOwnAccount.disabled = false;

    }

});

// ========================================
// ONLINE-SPIELERVERWALTUNG STARTEN
// ========================================

function initializeOnlinePlayers() {

    if (
        typeof supabaseClient === "undefined" ||
        !supabaseClient
    ) {

        onlinePlayerStatus.textContent =
            "Online-Dienst momentan nicht verfügbar";

        return;

    }

    supabaseClient.auth.onAuthStateChange(

        (event, session) => {

            updateOnlinePlayerStatus(
                session?.user || null
            );

        }

    );

}

initializeOnlinePlayers();


