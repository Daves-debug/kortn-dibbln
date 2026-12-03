
// ========================================
// HTML-ELEMENTE
// ========================================

const $ = id => document.getElementById(id);

const setup = $("setup");
const game = $("game");
const settlement = $("settlement");

const playerCount = $("playerCount");
const playerNames = $("playerNames");
const firstDealer = $("firstDealer");

const SAVE_KEY = "emma-session-v1";

let state = null;
let history = [];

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

    button.addEventListener("click", action);

    return button;
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function formatMoney(cents, showPlus = false) {
    const amount = new Intl.NumberFormat("de-AT", {
        style: "currency",
        currency: "EUR"
    }).format(cents / 100);

    return showPlus && cents > 0
        ? "+" + amount
        : amount;
}

function signed(value) {
    return value > 0 ? `+${value}` : String(value);
}

function changeColor(value) {
    return value > 0
        ? "negative"
        : value < 0
            ? "positive"
            : "";
}

// ========================================
// NAMENSFELDER
// ========================================

function createPlayerInputs() {
    const count = Number(playerCount.value);

    PlayerPicker.render(
        playerNames,
        count,
        updateDealerOptions
    );
}
function updateDealerOptions() {
    const previous = Number(firstDealer.value);

    const inputs =
        playerNames.querySelectorAll("input");

    firstDealer.innerHTML = "";

    inputs.forEach((input, index) => {
        const option = document.createElement("option");

        option.value = index;

        option.textContent =
            input.value.trim() || `Spieler ${index + 1}`;

        firstDealer.appendChild(option);
    });

    firstDealer.value = String(
        previous < inputs.length ? previous : 0
    );
}

// ========================================
// STRAFPUNKTE-EINSTELLUNGEN
// ========================================

function updatePenaltySettings() {
    $("fixedPenaltySettings").hidden =
        $("penaltyMode").value !== "fixed";
}

// ========================================
// SPIELABEND STARTEN
// ========================================


function initializeGame() {

    const maxPoints = Number($("maxPoints").value);

    const targetPoints = Number($("targetPoints").value);

    if (

        !Number.isSafeInteger(maxPoints) ||

        maxPoints <= 0 ||

        !Number.isSafeInteger(targetPoints) ||

        targetPoints <= 0

    ) {

        alert("Bitte gültige positive Spielgrenzen eingeben.");

        return;

    }

    // Spieler inklusive IDs auslesen

    let selectedPlayers;

    try {

        selectedPlayers =
            PlayerPicker.getPlayers(playerNames);

    } catch (error) {

        alert(error.message);

        return;

    }

    // Doppelte Spieler verhindern

    if (!PlayerPicker.validate(selectedPlayers)) {

        return;

    }

    // Spieler erstellen

    const players = selectedPlayers.map(player => ({

        ...player,

        points: 0,

        balance: 0,

        result: null,

        enteredPoints: ""

    }));

    state = {

        players,

        dealerIndex: Number(firstDealer.value),

        round: 1,

        match: 1,

        stake: Number($("stake").value),

        maxPoints,

        targetPoints,

        noTrickPenalty: Number(
            $("noTrickPenalty").value
        ),

        allTricksMode: $("allTricksMode").value,

        penaltyMode: $("penaltyMode").value,

        fixedPenalty: Number(
            $("fixedPenalty").value
        ),

        penaltyCount: 0,

        gameMode: "normal",

        allTricksPlayer: null,

        gameOver: false,

        roundPenalties: [],

        roundHistory: [],

        matchHistory: []

    };

    history = [];

    renderGame();

}


// ========================================
// RÜCKGÄNGIG
// ========================================

function saveState() {
    history.push(clone(state));
}

function undo() {
    if (history.length === 0) {
        return;
    }

    state = history.pop();

    renderGame();
}

// ========================================
// AUTOMATISCHE SPEICHERUNG
// ========================================

function saveGame() {
    if (!state) return false;

    try {
        localStorage.setItem(
            SAVE_KEY,
            JSON.stringify({
                state,
                history
            })
        );

        return true;

    } catch (error) {
        console.error("Speichern fehlgeschlagen", error);
        return false;
    }
}

function loadGame() {
    try {
        const saved = localStorage.getItem(SAVE_KEY);

        if (!saved) return false;

        const data = JSON.parse(saved);

        if (
            !Array.isArray(data.state?.players) ||
            data.state.players.length < 3 ||
            data.state.players.length > 8
        ) {
            return false;
        }

        state = data.state;
        history = data.history || [];

        restoreSetup();

        renderGame();

        return true;

    } catch (error) {
        console.error("Laden fehlgeschlagen", error);
        return false;
    }
}


function restoreSetup() {
    playerCount.value = String(state.players.length);

    // Neutrale Spielerauswahl erstellen

    playerNames.innerHTML = "";

    firstDealer.value = "0";

    createPlayerInputs();

    // Spieleinstellungen wiederherstellen

    $("stake").value = String(state.stake);

    $("maxPoints").value = state.maxPoints;

    $("targetPoints").value = state.targetPoints;

    $("noTrickPenalty").value =
        String(state.noTrickPenalty);

    $("allTricksMode").value =
        state.allTricksMode;

    $("penaltyMode").value =
        state.penaltyMode;

    $("fixedPenalty").value =
        String(state.fixedPenalty);

    updatePenaltySettings();
}


// ========================================
// STRAFPUNKTE
// ========================================

function getNextPenalty() {
    if (state.penaltyMode === "progressive") {
        return (state.penaltyCount + 1) * 5;
    }

    return state.fixedPenalty;
}

function addPenalty(index) {
    if (state.gameOver) return;

    saveState();

    const player = state.players[index];

    const amount = getNextPenalty();

    state.roundPenalties.push({
        playerIndex: index,
        name: player.name,
        amount
    });

    player.points += amount;

    // Gemeinsamer Zähler für den ganzen Tisch

    state.penaltyCount++;

    renderGame();
}

// ========================================
// RUNDERGEBNIS AUSWÄHLEN
// ========================================

function selectResult(index, result) {
    if (state.gameOver) return;

    saveState();

    const player = state.players[index];

    player.result = player.result === result
        ? null
        : result;

    renderGame();

    if (player.result === "points") {
        $(`emma-points-${index}`)?.focus();
    }
}

function validPoints(player) {
    const value = Number(player.enteredPoints);

    return (
        player.enteredPoints.trim() !== "" &&
        Number.isSafeInteger(value) &&
        value > 0 &&
        value <= state.maxPoints
    );
}

// ========================================
// PUNKTEBERECHNUNG
// ========================================

function getChange(index) {
    const player = state.players[index];

    // Sonderfall: Alle Stiche

    if (state.gameMode === "all") {
        if (state.allTricksPlayer === null) {
            return 0;
        }

        if (state.allTricksMode === "minus") {
            return index === state.allTricksPlayer
                ? -state.maxPoints
                : 0;
        }

        return index === state.allTricksPlayer
            ? 0
            : state.maxPoints;
    }

    // Normale Runde

    if (player.result === "none") {
        return -state.noTrickPenalty;
    }

    if (player.result === "free") {
        return 0;
    }

    if (player.result === "points") {
        return validPoints(player)
            ? Number(player.enteredPoints)
            : 0;
    }

    return 0;
}

function getResultLabel(index) {
    const player = state.players[index];

    if (state.gameMode === "all") {
        return index === state.allTricksPlayer
            ? "Alle Stiche"
            : "Mitspieler bei allen Stichen";
    }

    if (player.result === "none") {
        return "Kein Stich";
    }

    if (player.result === "free") {
        return "Freistich";
    }

    return `${player.enteredPoints} Kartenpunkte`;
}

function roundIsReady() {
    if (state.gameMode === "all") {
        return state.allTricksPlayer !== null;
    }

    return state.players.every(player => {
        if (player.result === null) return false;

        if (player.result === "points") {
            return validPoints(player);
        }

        return true;
    });
}

function getTotalCardPoints() {
    return state.players.reduce((sum, player) => {
        if (
            player.result === "points" &&
            validPoints(player)
        ) {
            return sum + Number(player.enteredPoints);
        }

        return sum;
    }, 0);
}

// ========================================
// RUNDE PROTOKOLLIEREN
// ========================================

function recordRound() {
    state.roundHistory.push({
        match: state.match,
        round: state.round,

        dealer: state.players[state.dealerIndex].name,

        gameMode: state.gameMode,

        allTricksPlayer:
            state.allTricksPlayer !== null
                ? state.players[
                    state.allTricksPlayer
                ].name
                : null,

        allTricksMode: state.allTricksMode,

        penalties: clone(state.roundPenalties),

        players: state.players.map((player, index) => {
            const penalties = state.roundPenalties
                .filter(p => p.playerIndex === index)
                .reduce((sum, p) => sum + p.amount, 0);

            const before = player.points - penalties;

            const after = player.points
                + getChange(index);

            return {

                name: player.name,

                localId: player.localId ?? null,

                onlineId: player.onlineId ?? null,

                username: player.username ?? null,

                result: getResultLabel(index),

                before,

                after,

                change: after - before

            };
        })
    });
}

// ========================================
// RUNDE ABSCHLIESSEN
// ========================================

function finishRound() {
    if (state.gameOver || !roundIsReady()) {
        return;
    }

    // Kartenpunkte kontrollieren

    if (
        state.gameMode === "normal" &&
        getTotalCardPoints() !== state.maxPoints
    ) {
        const confirmed = confirm(
            `Eingetragen: ${getTotalCardPoints()} ` +
            `von ${state.maxPoints} Kartenpunkten.\n\n` +
            "Runde trotzdem abschließen?"
        );

        if (!confirmed) return;
    }

    saveState();

    recordRound();

    // Keine Begrenzung nach oben oder unten!

    state.players.forEach((player, index) => {
        player.points += getChange(index);
    });

    // Erst nach vollständiger Runde prüfen

    state.gameOver = state.players.some(
        player => player.points >= state.targetPoints
    );

    state.players.forEach(player => {
        player.result = null;
        player.enteredPoints = "";
    });

    state.roundPenalties = [];
    state.gameMode = "normal";
    state.allTricksPlayer = null;

    if (state.gameOver) {
        settleMatch();

    } else {
        state.round++;

        state.dealerIndex =
            (state.dealerIndex + 1) %
            state.players.length;
    }

    renderGame();
}

// ========================================
// GEWINNER ERMITTELN
// ========================================

function getWinners() {
    const minimum = Math.min(
        ...state.players.map(player => player.points)
    );

    return state.players
        .map((player, index) => ({
            ...player,
            index
        }))
        .filter(player => player.points === minimum);
}

// ========================================
// PARTIE ABRECHNEN
// ========================================


function settleMatch() {

    const winners = getWinners();

    const winnerIndices = new Set(

        winners.map(winner => winner.index)

    );

    const changes = state.players.map(() => 0);

    const payments = [];

    state.players.forEach((payer, payerIndex) => {

        winners.forEach(winner => {

            const difference =
                payer.points - winner.points;

            if (difference <= 0) return;

            const amount = difference * state.stake;

            changes[payerIndex] -= amount;

            changes[winner.index] += amount;

            if (amount > 0) {

                payments.push({

                    from: payerIndex,

                    to: winner.index,

                    amount

                });

            }

        });

    });

    state.players.forEach((player, index) => {

        player.balance += changes[index];

    });

    state.matchHistory.push({

        matchId: crypto.randomUUID(),

        finishedAt: new Date().toISOString(),

        match: state.match,

        stake: state.stake,

        targetPoints: state.targetPoints,

        winners: winners.map(winner => winner.index),

        players: state.players.map((player, index) => ({

            name: player.name,

            localId: player.localId ?? null,

            onlineId: player.onlineId ?? null,

            username: player.username ?? null,

            points: player.points,

            won: winnerIndices.has(index),

            change: changes[index]

        })),

        payments

    });

}


// ========================================
// NÄCHSTE PARTIE
// ========================================

function nextMatch() {
    if (!state.gameOver) return;

    const nextStake = Number($("nextStake").value);

    saveState();

    state.players.forEach(player => {
        player.points = 0;
        player.result = null;
        player.enteredPoints = "";
    });

    state.stake = nextStake;

    state.match++;
    state.round = 1;

    state.gameOver = false;

    state.penaltyCount = 0;

    state.roundPenalties = [];

    state.gameMode = "normal";
    state.allTricksPlayer = null;

    state.dealerIndex =
        (state.dealerIndex + 1) %
        state.players.length;

    renderGame();
}

// ========================================
// ERGEBNISBUTTON
// ========================================

function createResultButton(index, label, result) {
    const button = createButton(
        label,

        () => selectResult(index, result),

        "result-button"
    );

    if (state.players[index].result === result) {
        button.classList.add("selected");
    }

    return button;
}

// ========================================
// PUNKTEVORSCHAU AKTUALISIEREN
// ========================================

function updatePreviews() {
    state.players.forEach((player, index) => {
        const preview = $(`preview-${index}`);

        if (!preview) return;

        if (
            state.gameMode === "normal" &&
            (
                player.result === null ||
                (
                    player.result === "points" &&
                    !validPoints(player)
                )
            )
        ) {
            preview.textContent = "";
            return;
        }

        if (
            state.gameMode === "all" &&
            state.allTricksPlayer === null
        ) {
            preview.textContent = "";
            return;
        }

        const change = getChange(index);

        preview.textContent =
            `${signed(change)} Punkte → ` +
            `${player.points + change}`;

        preview.className =
            `points-preview ${changeColor(change)}`;
    });

    const finishButton = $("finishRound");

    if (finishButton) {
        finishButton.disabled = !roundIsReady();
    }

    const total = $("cardPointsTotal");

    if (total) {
        const entered = getTotalCardPoints();

        total.textContent =
            `Kartenpunkte: ${entered} / ` +
            `${state.maxPoints}`;

        total.className =
            entered === state.maxPoints
                ? "positive emma-total"
                : "emma-total";
    }
}

// ========================================
// SPIELSTAND ANZEIGEN
// ========================================

function renderGame() {
    setup.hidden = true;
    settlement.hidden = true;
    game.hidden = false;

    game.innerHTML = `
        <h2>Spielstand</h2>

        <div class="session-info">
            <span>
                Partie ${state.match} · Runde ${state.round}
            </span>

            <span>${state.stake} ct / Punkt</span>
        </div>

        <p class="payment-info">
            Spielziel: ${state.targetPoints}
            · Kartenpunkte: ${state.maxPoints}
        </p>

        <div id="emmaMode"></div>
        <div id="scoreboard"></div>
        <div id="cardPointsTotal"></div>
        <div id="gameActions"></div>

        <p id="saveStatus" class="save-status"></p>
    `;

    const scoreboard = $("scoreboard");
    const actions = $("gameActions");

    if (!state.gameOver) {
        renderGameMode();
    }

    const winners = state.gameOver
        ? getWinners().map(winner => winner.index)
        : [];

    state.players.forEach((player, index) => {
        const card = element(
            "div", "", "player-card emma-player"
        );

        const header = element(
            "div", "", "player-header"
        );

        const identity = element(
            "div", "", "player-identity"
        );

        const name = element("span", player.name);

        if (
            index === state.dealerIndex &&
            !state.gameOver
        ) {
            card.classList.add("dealer");

            name.textContent = "➜ " + player.name;
        }

        const balance = element(
            "div",
            formatMoney(player.balance, true),
            "player-balance"
        );

        if (player.balance > 0) {
            balance.classList.add("positive");

        } else if (player.balance < 0) {
            balance.classList.add("negative");
        }

        identity.appendChild(name);

        // Online-Account anzeigen

        if (player.onlineId) {

            const onlineInfo = element(

                "small",

                `☁ @${player.username}`,

                "game-player-online"

            );

            identity.appendChild(onlineInfo);

        }

        identity.appendChild(balance);

        const points = element(
            "strong",
            String(player.points)
        );

        header.append(identity, points);

        if (!state.gameOver) {
            const penaltyButton = createButton(
                `+${getNextPenalty()}`,
                () => addPenalty(index),
                "penalty-button"
            );

            penaltyButton.title = "Zusätzlicher Fehler";

            header.appendChild(penaltyButton);
        }

        card.appendChild(header);

        // Normale Rundenergebnisse

        if (
            !state.gameOver &&
            state.gameMode === "normal"
        ) {
            const buttons = element(
                "div", "", "result-buttons"
            );

            buttons.append(
                createResultButton(
                    index,

                    `Kein Stich (−${state.noTrickPenalty})`,

                    "none"
                ),

                createResultButton(
                    index,
                    "Freistich (0)",
                    "free"
                ),

                createResultButton(
                    index,
                    "Punkte",
                    "points"
                )
            );

            card.appendChild(buttons);

            // Manuelle Karteneingabe

            const input = document.createElement("input");

            input.type = "number";
            input.inputMode = "numeric";

            input.id = `emma-points-${index}`;

            input.className = "emma-points-input";

            input.placeholder = "Kartenpunkte eingeben";

            input.min = "1";
            input.max = String(state.maxPoints);
            input.step = "1";

            input.value = player.enteredPoints;

            input.disabled = player.result !== "points";

            // Zustand vor Bearbeitung sichern

            input.addEventListener("focus", () => {
                saveState();
            });

            // Nicht neu rendern, sonst verliert das
            // Eingabefeld während des Tippens den Fokus.

            input.addEventListener("input", () => {
                player.enteredPoints = input.value;

                updatePreviews();
                updateSaveStatus();
            });

            card.appendChild(input);
        }

        // Punktevorschau

        if (!state.gameOver) {
            const preview = element(
                "div", "", "points-preview"
            );

            preview.id = `preview-${index}`;

            card.appendChild(preview);
        }

        if (winners.includes(index)) {
            card.classList.add("winner");
        }

        scoreboard.appendChild(card);
    });

    // Runde abschließen

    if (!state.gameOver) {
        const finishButton = createButton(
            "Runde abschließen",
            finishRound
        );

        finishButton.id = "finishRound";

        actions.appendChild(finishButton);

    } else {
        renderMatchEnd(actions);
    }

    const undoButton = createButton(
        "↶ Rückgängig",
        undo,
        "secondary-button"
    );

    undoButton.disabled = history.length === 0;

    actions.appendChild(undoButton);

    actions.appendChild(
        createButton(
            "Spielverlauf",
            showHistory,
            "secondary-button"
        )
    );

    actions.appendChild(
        createButton(
            "Auszahlen",
            showSettlement,
            "secondary-button"
        )
    );

    if (!state.gameOver) {
        updatePreviews();
    }

    $("cardPointsTotal").hidden =
        state.gameOver || state.gameMode !== "normal";

    updateSaveStatus();
}

function updateSaveStatus() {
    const saved = saveGame();

    const status = $("saveStatus");

    if (status) {
        status.textContent = saved
            ? "✓ Spielstand automatisch gespeichert"
            : "⚠ Spielstand konnte nicht gespeichert werden.";
    }
}

// ========================================
// SPIELMODUS
// ========================================

function renderGameMode() {
    const container = $("emmaMode");

    const buttons = element(
        "div", "", "game-mode"
    );

    const normalButton = createButton(
        "Normal",
        () => {
            if (state.gameMode === "normal") return;

            saveState();

            state.gameMode = "normal";

            renderGame();
        }
    );

    const allButton = createButton(
        "Alle Stiche",
        () => {
            if (state.gameMode === "all") return;

            saveState();

            state.gameMode = "all";
            state.allTricksPlayer = null;

            renderGame();
        }
    );

    if (state.gameMode === "normal") {
        normalButton.classList.add("selected");
    } else {
        allButton.classList.add("selected");
    }

    buttons.append(normalButton, allButton);

    container.appendChild(buttons);

    if (state.gameMode !== "all") return;

    container.appendChild(
        element("label", "Wer hat alle Stiche gemacht?")
    );

    const select = document.createElement("select");

    const placeholder = document.createElement("option");

    placeholder.value = "";
    placeholder.textContent = "Spieler auswählen";

    select.appendChild(placeholder);

    state.players.forEach((player, index) => {
        const option = document.createElement("option");

        option.value = index;
        option.textContent = player.name;

        select.appendChild(option);
    });

    select.value = state.allTricksPlayer === null
        ? ""
        : String(state.allTricksPlayer);

    select.addEventListener("change", () => {
        saveState();

        state.allTricksPlayer = select.value === ""
            ? null
            : Number(select.value);

        renderGame();
    });

    container.appendChild(select);

    const description =
        state.allTricksMode === "minus"

            ? `Spieler erhält −${state.maxPoints} Punkte.`

            : `Alle anderen erhalten +${state.maxPoints} Punkte.`;

    container.appendChild(
        element("p", description, "payment-info")
    );
}

// ========================================
// GELDSALDEN ANZEIGEN
// ========================================

function createBalanceRow(name, amount) {
    const row = element(
        "div", "", "balance-row"
    );

    const nameElement = element("span", name);

    const value = element(
        "strong",
        formatMoney(amount, true)
    );

    if (amount > 0) {
        value.classList.add("positive");

    } else if (amount < 0) {
        value.classList.add("negative");
    }

    row.append(nameElement, value);

    return row;
}

// ========================================
// PARTIE BEENDET
// ========================================

function renderMatchEnd(container) {
    const winners = getWinners();

    const names = winners.map(winner => winner.name);

    container.appendChild(
        element(
            "div",

            `🏆 ${names.join(" & ")} ${
                names.length === 1
                    ? "gewinnt!"
                    : "gewinnen!"
            }`,

            "winner-message"
        )
    );

    const lastMatch = state.matchHistory[
        state.matchHistory.length - 1
    ];

    if (lastMatch) {
        const summary = element(
            "div", "", "match-summary"
        );

        summary.appendChild(
            element("h3", "Partieabrechnung")
        );

        lastMatch.players.forEach(player => {
            summary.appendChild(
                createBalanceRow(
                    `${player.name} (${player.points} P.)`,
                    player.change
                )
            );
        });

        container.appendChild(summary);
    }

    const settings = document.createElement("div");

    settings.innerHTML = `
        <h3>Nächste Partie</h3>

        <label for="nextStake">Einsatz pro Punkt</label>

        <select id="nextStake">
            <option value="0">Ohne Geld</option>
            <option value="1">1 Cent</option>
            <option value="2">2 Cent</option>
            <option value="5">5 Cent</option>
            <option value="10">10 Cent</option>
        </select>
    `;

    container.appendChild(settings);

    $("nextStake").value = String(state.stake);

    container.appendChild(
        createButton(
            "Nächste Partie starten",
            nextMatch
        )
    );
}

// ========================================
// SPIELVERLAUF
// ========================================

function showHistory() {
    game.hidden = true;
    settlement.hidden = false;

    settlement.innerHTML = `
        <h2>Spielverlauf</h2>

        <p>
            ${state.matchHistory.length} abgeschlossene Partien
            · ${state.roundHistory.length} gespielte Runden
        </p>
    `;

    for (
        let matchNumber = state.match;
        matchNumber >= 1;
        matchNumber--
    ) {
        const matchEntry = state.matchHistory.find(
            entry => entry.match === matchNumber
        );

        const rounds = state.roundHistory.filter(
            entry => entry.match === matchNumber
        );

        const card = element(
            "details", "", "history-match"
        );

        card.open = matchNumber === state.match;

        card.appendChild(
            element(
                "summary",

                `Partie ${matchNumber} ${
                    matchEntry ? "✓" : "– Laufend"
                }`
            )
        );

        // Geld nur bei abgeschlossenen Partien

        if (matchEntry) {
            card.appendChild(
                element(
                    "p",

                    `${matchEntry.stake} ct / Punkt` +
                    ` · Ziel: ${matchEntry.targetPoints}`
                )
            );

            matchEntry.players.forEach((player, index) => {
                const winner =
                    matchEntry.winners.includes(index);

                card.appendChild(
                    createBalanceRow(
                        `${winner ? "🏆 " : ""}` +
                        `${player.name} (${player.points} P.)`,

                        player.change
                    )
                );
            });
        }

        card.appendChild(
            element("h3", "Rundenverlauf")
        );

        if (rounds.length === 0) {
            card.appendChild(
                element("p", "Noch keine gespielten Runden.")
            );
        }

        [...rounds].reverse().forEach(entry => {
            card.appendChild(
                createRoundHistoryCard(entry)
            );
        });

        settlement.appendChild(card);
    }

    settlement.appendChild(
        createButton(
            "Zurück zum Spiel",
            renderGame,
            "secondary-button"
        )
    );
}

// ========================================
// EINZELNE RUNDE ANZEIGEN
// ========================================

function createRoundHistoryCard(entry) {
    const card = element(
        "details", "", "history-round"
    );

    card.appendChild(
        element("summary", `Runde ${entry.round}`)
    );

    card.appendChild(
        element("p", `Geber: ${entry.dealer}`)
    );

    if (entry.gameMode === "all") {
        card.appendChild(
            element(
                "p",
                `${entry.allTricksPlayer}: Alle Stiche`,
                "positive"
            )
        );
    }

    entry.players.forEach(player => {
        const row = element(
            "div", "", "history-player"
        );

        const identity = document.createElement("div");

        identity.append(
            element("strong", player.name),
            element("small", player.result)
        );

        const points = element(
            "div", "", "history-points"
        );

        points.append(
            element(
                "strong",
                signed(player.change),
                changeColor(player.change)
            ),

            element(
                "small",
                `${player.before} → ${player.after}`
            )
        );

        row.append(identity, points);

        card.appendChild(row);
    });

    if (entry.penalties.length > 0) {
        card.appendChild(
            element("h4", "Zusätzliche Strafpunkte")
        );

        entry.penalties.forEach(penalty => {
            card.appendChild(
                element(
                    "p",
                    `${penalty.name}: +${penalty.amount}`,
                    "negative"
                )
            );
        });
    }

    return card;
}

// ========================================
// AUSZAHLUNGEN ZUSAMMENFASSEN
// ========================================

function calculateSettlement() {
    const debtors = [];
    const creditors = [];

    state.players.forEach(player => {
        if (player.balance < 0) {
            debtors.push({
                name: player.name,
                amount: -player.balance
            });
        }

        if (player.balance > 0) {
            creditors.push({
                name: player.name,
                amount: player.balance
            });
        }
    });

    const transactions = [];

    let i = 0;
    let j = 0;

    while (
        i < debtors.length &&
        j < creditors.length
    ) {
        const debtor = debtors[i];
        const creditor = creditors[j];

        const amount = Math.min(
            debtor.amount,
            creditor.amount
        );

        transactions.push({
            from: debtor.name,
            to: creditor.name,
            amount
        });

        debtor.amount -= amount;
        creditor.amount -= amount;

        if (debtor.amount === 0) i++;
        if (creditor.amount === 0) j++;
    }

    return transactions;
}

// ========================================
// AUSZAHLUNGSÜBERSICHT
// ========================================

function showSettlement() {
    game.hidden = true;
    settlement.hidden = false;

    settlement.innerHTML = `
        <h2>Auszahlung</h2>

        <p>
            ${state.matchHistory.length}
            abgeschlossene Partien
        </p>

        <h3>Gesamtsalden</h3>
    `;

    state.players.forEach(player => {
        settlement.appendChild(
            createBalanceRow(
                player.name,
                player.balance
            )
        );
    });

    settlement.appendChild(
        element("h3", "Wer zahlt wem?")
    );

    const transactions = calculateSettlement();

    if (transactions.length === 0) {
        settlement.appendChild(
            element("p", "Keine offenen Zahlungen.")
        );
    }

    transactions.forEach(transaction => {
        const row = element(
            "div", "", "balance-row"
        );

        row.append(
            element(
                "span",

                `${transaction.from} → ${transaction.to}`
            ),

            element(
                "strong",

                formatMoney(transaction.amount)
            )
        );

        settlement.appendChild(row);
    });

    if (!state.gameOver) {
        settlement.appendChild(
            element(
                "p",

                "Die laufende Partie ist noch nicht abgerechnet.",

                "payment-info"
            )
        );
    }

    settlement.appendChild(
        createButton(
            "Zurück zum Spiel",
            renderGame,
            "secondary-button"
        )
    );

    settlement.appendChild(
        createButton(
            "Partie abschließen",
            endSession
        )
    );
}

// ========================================
// SPIELABEND ABSCHLIESSEN
// ========================================

function endSession() {
    const message = state.gameOver

        ? "Sind alle Beträge ausgezahlt? Die Partie wird gelöscht."

        : "Die laufende Partie wird verworfen. Sind die bisherigen Beträge ausgezahlt?";

    if (!confirm(message)) return;

    try {
        localStorage.removeItem(SAVE_KEY);

    } catch (error) {
        alert("Spielstand konnte nicht gelöscht werden.");
        return;
    }

    restoreSetup();

    state = null;
    history = [];

    game.hidden = true;
    settlement.hidden = true;
    setup.hidden = false;
}

// ========================================
// EVENT LISTENER
// ========================================

playerCount.addEventListener(
    "change",
    createPlayerInputs
);

playerNames.addEventListener(
    "input",
    updateDealerOptions
);

$("penaltyMode").addEventListener(
    "change",
    updatePenaltySettings
);

$("startGame").addEventListener(
    "click",
    initializeGame
);

// ========================================
// APP STARTEN
// ========================================

createPlayerInputs();

updatePenaltySettings();

loadGame();
