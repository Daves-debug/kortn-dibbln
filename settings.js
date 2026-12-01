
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
