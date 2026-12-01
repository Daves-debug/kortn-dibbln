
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

    savedPlayerCount.textContent =
        players.length === 1
            ? "1 gespeicherter Spieler"
            : `${players.length} gespeicherte Spieler`;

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

    const name = element(
        "strong",
        player.name,
        "saved-player-name"
    );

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

    const deleteButton = createButton(
        "×",
        () => deletePlayer(player),
        "player-delete-button"
    );

    deleteButton.title = "Spieler löschen";
    deleteButton.setAttribute(
        "aria-label",
        "Spieler löschen"
    );

    card.append(
        avatar,
        name,
        editButton,
        deleteButton
    );
}

// ========================================
// SPIELER BEARBEITEN
// ========================================

function renderEditMode(card, player) {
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

    card.append(
        input,
        saveButton,
        cancelButton
    );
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
        `Möchtest du ${player.name} wirklich löschen?\n\n` +
        "Laufende Spiele bleiben unverändert."
    );

    if (!confirmed) return;

    try {
        PlayerStore.remove(player.id);

        editingPlayerId = null;

        renderPlayers();

        showMessage(
            `${player.name} wurde gelöscht.`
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

