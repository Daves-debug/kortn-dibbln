
// ========================================
// HTML-ELEMENTE
// ========================================

const setup = document.getElementById("setup");
const game = document.getElementById("game");
const settlement = document.getElementById("settlement");

const playerNames = document.getElementById("playerNames");

const firstDealer = document.getElementById("firstDealer");
const stakeInput = document.getElementById("stake");
const startGame = document.getElementById("startGame");

// ========================================
// SPIELEINSTELLUNGEN
// ========================================

const TARGET_POINTS = 7;
const SAVE_KEY = "schnapsen-session-v1";

let players = [];
let dealerIndex = 0;

let round = 1;
let match = 1;

let stake = 0;
let gameOver = false;

let selectedPlayer = null;
let selectedPoints = null;

let history = [];
let roundHistory = [];
let matchHistory = [];

// ========================================
// GEBERAUSWAHL
// ========================================

function createPlayerInputs() {
    PlayerPicker.render(
        playerNames,
        2,
        updateDealerOptions
    );
}

function updateDealerOptions() {
    const inputs = playerNames.querySelectorAll("input");

    firstDealer.options[0].textContent =
        inputs[0]?.value.trim() || "Spieler 1";

    firstDealer.options[1].textContent =
        inputs[1]?.value.trim() || "Spieler 2";
}

// ========================================
// SPIELABEND STARTEN
// ========================================



function initializeGame() {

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

    // Spieler inklusive IDs erstellen

    players = selectedPlayers.map(player => ({

        ...player,

        points: 0,

        balance: 0

    }));

    dealerIndex = Number(firstDealer.value);

    stake = Number(stakeInput.value);

    round = 1;

    match = 1;

    gameOver = false;

    selectedPlayer = null;

    selectedPoints = null;

    history = [];

    roundHistory = [];

    matchHistory = [];

    renderGame();

}


// ========================================
// GELD FORMATIEREN
// ========================================

function formatMoney(cents, showPlus = false) {
    const amount = new Intl.NumberFormat("de-AT", {
        style: "currency",
        currency: "EUR"
    }).format(cents / 100);

    return showPlus && cents > 0
        ? "+" + amount
        : amount;
}

// ========================================
// ZUSTAND SPEICHERN
// ========================================

function getState() {
    return JSON.parse(JSON.stringify({
        players,
        dealerIndex,
        round,
        match,
        stake,
        gameOver,
        selectedPlayer,
        selectedPoints,
        roundHistory,
        matchHistory
    }));
}

function restoreState(state) {
    players = state.players;
    dealerIndex = state.dealerIndex;
    round = state.round;
    match = state.match;
    stake = state.stake;
    gameOver = state.gameOver;

    selectedPlayer = state.selectedPlayer;
    selectedPoints = state.selectedPoints;

    roundHistory = state.roundHistory || [];
    matchHistory = state.matchHistory || [];
}

function saveState() {
    history.push(getState());
}

// ========================================
// RÜCKGÄNGIG
// ========================================

function undo() {
    if (history.length === 0) {
        return;
    }

    restoreState(history.pop());

    renderGame();
}

// ========================================
// AUTOMATISCHE SPEICHERUNG
// ========================================

function saveGame() {
    try {
        localStorage.setItem(
            SAVE_KEY,
            JSON.stringify({
                state: getState(),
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

        if (!saved) {
            return false;
        }

        const data = JSON.parse(saved);

        if (
            !Array.isArray(data.state?.players) ||
            data.state.players.length !== 2
        ) {
            return false;
        }

        restoreState(data.state);

        history = data.history || [];


        updateDealerOptions();

        firstDealer.value = String(dealerIndex);
        stakeInput.value = String(stake);

        renderGame();

        return true;

    } catch (error) {
        console.error("Laden fehlgeschlagen", error);
        return false;
    }
}

// ========================================
// PUNKTE AUSWÄHLEN
// ========================================

function selectPoints(playerIndex, points) {
    if (gameOver) {
        return;
    }

    // Der andere Spieler ist gesperrt.

    if (
        selectedPlayer !== null &&
        selectedPlayer !== playerIndex
    ) {
        return;
    }

    saveState();

    // Erneutes Drücken hebt die Auswahl auf.

    if (
        selectedPlayer === playerIndex &&
        selectedPoints === points
    ) {
        selectedPlayer = null;
        selectedPoints = null;

    } else {
        selectedPlayer = playerIndex;
        selectedPoints = points;
    }

    renderGame();
}

// ========================================
// RUNDE ABSCHLIESSEN
// ========================================

function finishRound() {
    if (
        gameOver ||
        selectedPlayer === null ||
        selectedPoints === null
    ) {
        return;
    }

    saveState();

    const before = players.map(player => player.points);

    const winnerIndex = selectedPlayer;

    players[winnerIndex].points = Math.min(
        TARGET_POINTS,
        players[winnerIndex].points + selectedPoints
    );

    // Runde protokollieren

    roundHistory.push({
        match,
        round,

        dealer: players[dealerIndex].name,

        winner: players[winnerIndex].name,

        awardedPoints: selectedPoints,

        players: players.map((player, index) => ({

            name: player.name,

            localId: player.localId ?? null,

            onlineId: player.onlineId ?? null,

            username: player.username ?? null,

            before: before[index],

            after: player.points,

            change: player.points - before[index]

        }))
    });

    selectedPlayer = null;
    selectedPoints = null;

    // Partie beendet?

    if (players[winnerIndex].points >= TARGET_POINTS) {
        gameOver = true;

        settleMatch(winnerIndex);

    } else {
        round++;

        // Geber wechseln

        dealerIndex = 1 - dealerIndex;
    }

    renderGame();
}

// ========================================
// PARTIE ABRECHNEN
// ========================================


function settleMatch(winnerIndex) {

    const loserIndex = 1 - winnerIndex;

    players[winnerIndex].balance += stake;

    players[loserIndex].balance -= stake;

    matchHistory.push({

        matchId: crypto.randomUUID(),

        finishedAt: new Date().toISOString(),

        match,

        stake,

        winner: players[winnerIndex].name,

        players: players.map((player, index) => ({

            name: player.name,

            localId: player.localId ?? null,

            onlineId: player.onlineId ?? null,

            username: player.username ?? null,

            points: player.points,

            won: index === winnerIndex,

            change: index === winnerIndex

                ? stake

                : -stake

        }))

    });

}


// ========================================
// NÄCHSTE PARTIE
// ========================================

function nextMatch() {
    if (!gameOver) {
        return;
    }

    const nextStake = Number(
        document.getElementById("nextStake").value
    );

    saveState();

    players.forEach(player => {
        player.points = 0;
    });

    stake = nextStake;

    match++;
    round = 1;

    gameOver = false;

    selectedPlayer = null;
    selectedPoints = null;

    // Nächster Geber

    dealerIndex = 1 - dealerIndex;

    renderGame();
}

// ========================================
// BUTTON ERSTELLEN
// ========================================

function createButton(label, action, className = "") {
    const button = document.createElement("button");

    button.textContent = label;
    button.className = className;

    button.addEventListener("click", action);

    return button;
}

// ========================================
// GELDSALDEN ANZEIGEN
// ========================================

function createBalanceRow(name, amount) {
    const row = document.createElement("div");
    row.className = "balance-row";

    const nameElement = document.createElement("span");
    nameElement.textContent = name;

    const value = document.createElement("strong");

    value.textContent = formatMoney(amount, true);

    if (amount > 0) {
        value.classList.add("positive");

    } else if (amount < 0) {
        value.classList.add("negative");
    }

    row.append(nameElement, value);

    return row;
}

// ========================================
// SPIELSTAND ANZEIGEN
// ========================================

function renderGame() {
    setup.hidden = true;
    game.hidden = false;
    settlement.hidden = true;

    game.innerHTML = `
        <h2>Spielstand</h2>

        <div class="session-info">
            <span>Partie ${match} · Runde ${round}</span>
            <span>${formatMoney(stake)} / Partie</span>
        </div>

        <p class="payment-info">
            Ziel: 7 Punkte
        </p>

        <div id="scoreboard"></div>

        <div id="gameActions"></div>

        <p id="saveStatus" class="save-status"></p>
    `;

    const scoreboard = document.getElementById("scoreboard");
    const gameActions = document.getElementById("gameActions");

    players.forEach((player, index) => {

        const card = document.createElement("div");

        card.className =
            "player-card schnapsen-player";

        const header = document.createElement("div");
        header.className = "player-header";

        const identity = document.createElement("div");
        identity.className = "player-identity";

        const name = document.createElement("span");
        name.textContent = player.name;

        // Geber markieren

        if (index === dealerIndex && !gameOver) {
            card.classList.add("dealer");

            name.textContent = "➜ " + player.name;
        }

        // Geldsaldo anzeigen

        const balance = document.createElement("div");
        balance.className = "player-balance";

        balance.textContent = formatMoney(
            player.balance,
            true
        );

        if (player.balance > 0) {
            balance.classList.add("positive");

        } else if (player.balance < 0) {
            balance.classList.add("negative");
        }

        identity.appendChild(name);

        // Online-Account anzeigen

        if (player.onlineId) {

            const onlineInfo = document.createElement("small");

            onlineInfo.className = "game-player-online";

            onlineInfo.textContent = `☁ @${player.username}`;

            identity.appendChild(onlineInfo);

        }

        identity.appendChild(balance);

        // Punktestand

        const points = document.createElement("strong");

        points.textContent =
            `${player.points} / ${TARGET_POINTS}`;

        header.append(identity, points);

        card.appendChild(header);

        // Fortschrittsanzeige

        const progress = document.createElement("div");
        progress.className = "schnapsen-progress";

        for (let i = 0; i < TARGET_POINTS; i++) {
            const segment = document.createElement("div");

            segment.className = "progress-segment";

            if (i < player.points) {
                segment.classList.add("filled");
            }

            progress.appendChild(segment);
        }

        card.appendChild(progress);

        // Punktebuttons

        if (!gameOver) {
            const buttons = document.createElement("div");

            buttons.className = "schnapsen-buttons";

            for (let i = 1; i <= 3; i++) {

                const button = createButton(
                    `+${i}`,
                    () => selectPoints(index, i),
                    "result-button"
                );

                // Auswahl markieren

                if (
                    selectedPlayer === index &&
                    selectedPoints === i
                ) {
                    button.classList.add("selected");
                }

                // Gegner sperren

                button.disabled =
                    selectedPlayer !== null &&
                    selectedPlayer !== index;

                buttons.appendChild(button);
            }

            card.appendChild(buttons);
        }

        // Vorschau

        if (
            selectedPlayer === index &&
            !gameOver
        ) {
            const preview = document.createElement("div");

            preview.className = "points-preview positive";

            const nextPoints = Math.min(
                TARGET_POINTS,
                player.points + selectedPoints
            );

            preview.textContent =
                `${player.points} → ${nextPoints} Punkte`;

            card.appendChild(preview);
        }

        // Gewinner

        if (
            gameOver &&
            player.points >= TARGET_POINTS
        ) {
            card.classList.add("winner");
        }

        scoreboard.appendChild(card);
    });

    // Runde abschließen

    if (!gameOver) {
        const finishButton = createButton(
            "Runde abschließen",
            finishRound
        );

        finishButton.disabled = selectedPlayer === null;

        gameActions.appendChild(finishButton);

    } else {
        renderMatchEnd(gameActions);
    }

    // Rückgängig

    const undoButton = createButton(
        "↶ Rückgängig",
        undo,
        "secondary-button"
    );

    undoButton.disabled = history.length === 0;

    gameActions.appendChild(undoButton);

    // Spielverlauf

    gameActions.appendChild(
        createButton(
            "Spielverlauf",
            showHistory,
            "secondary-button"
        )
    );

    // Auszahlen

    gameActions.appendChild(
        createButton(
            "Auszahlen",
            showSettlement,
            "secondary-button"
        )
    );

    // Automatisch speichern

    const saved = saveGame();

    document.getElementById("saveStatus").textContent =
        saved
            ? "✓ Spielstand automatisch gespeichert"
            : "⚠ Spielstand konnte nicht gespeichert werden.";
}

// ========================================
// PARTIE BEENDET
// ========================================

function renderMatchEnd(container) {
    const winner = players.find(
        player => player.points === TARGET_POINTS
    );

    const message = document.createElement("div");

    message.className = "winner-message";

    message.textContent =
        `🏆 ${winner.name} gewinnt!`;

    container.appendChild(message);

    // Partieabrechnung

    const lastMatch = matchHistory[
        matchHistory.length - 1
    ];

    if (lastMatch) {
        const summary = document.createElement("div");
        summary.className = "match-summary";

        const title = document.createElement("h3");
        title.textContent = "Partieabrechnung";

        summary.appendChild(title);

        lastMatch.players.forEach(player => {
            summary.appendChild(
                createBalanceRow(
                    player.name,
                    player.change
                )
            );
        });

        container.appendChild(summary);
    }

    // Einsatz der nächsten Partie

    const settings = document.createElement("div");

    settings.innerHTML = `
        <h3>Nächste Partie</h3>

        <label for="nextStake">Einsatz pro Partie</label>

        <select id="nextStake">
            <option value="0">Ohne Geld</option>
            <option value="100">1 €</option>
            <option value="200">2 €</option>
            <option value="500">5 €</option>
            <option value="1000">10 €</option>
            <option value="2000">20 €</option>
            <option value="5000">50 €</option>
        </select>
    `;

    container.appendChild(settings);

    document.getElementById("nextStake").value =
        String(stake);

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
            ${matchHistory.length} abgeschlossene Partien
            · ${roundHistory.length} gespielte Runden
        </p>
    `;

    for (
        let matchNumber = match;
        matchNumber >= 1;
        matchNumber--
    ) {
        const matchEntry = matchHistory.find(
            entry => entry.match === matchNumber
        );

        const rounds = roundHistory.filter(
            entry => entry.match === matchNumber
        );

        const matchCard = document.createElement("details");

        matchCard.className = "history-match";
        matchCard.open = matchNumber === match;

        const title = document.createElement("summary");

        title.textContent =
            `Partie ${matchNumber} ${
                matchEntry ? "✓" : "– Laufend"
            }`;

        matchCard.appendChild(title);

        // Geld nur bei abgeschlossenen Partien

        if (matchEntry) {
            const info = document.createElement("p");

            info.textContent =
                `Einsatz: ${formatMoney(matchEntry.stake)}`;

            matchCard.appendChild(info);

            matchEntry.players.forEach(player => {
                matchCard.appendChild(
                    createBalanceRow(
                        `${player.points === 7 ? "🏆 " : ""}${
                            player.name
                        } (${player.points} P.)`,
                        player.change
                    )
                );
            });
        }

        const heading = document.createElement("h3");

        heading.textContent = "Rundenverlauf";

        matchCard.appendChild(heading);

        if (rounds.length === 0) {
            const notice = document.createElement("p");

            notice.textContent =
                "Noch keine gespielten Runden.";

            matchCard.appendChild(notice);
        }

        [...rounds].reverse().forEach(entry => {
            matchCard.appendChild(
                createRoundHistoryCard(entry)
            );
        });

        settlement.appendChild(matchCard);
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
    const card = document.createElement("details");

    card.className = "history-round";

    const title = document.createElement("summary");

    title.textContent = `Runde ${entry.round}`;

    card.appendChild(title);

    const dealer = document.createElement("p");

    dealer.textContent =
        `Geber: ${entry.dealer}`;

    card.appendChild(dealer);

    const result = document.createElement("p");

    result.textContent =
        `${entry.winner}: +${entry.awardedPoints}`;

    result.className = "positive";

    card.appendChild(result);

    entry.players.forEach(player => {
        const row = document.createElement("div");

        row.className = "history-player";

        const name = document.createElement("strong");

        name.textContent = player.name;

        const points = document.createElement("div");

        points.className = "history-points";

        const change = document.createElement("strong");

        change.textContent =
            `+${player.change}`;

        if (player.change > 0) {
            change.className = "positive";
        }

        const score = document.createElement("small");

        score.textContent =
            `${player.before} → ${player.after}`;

        points.append(change, score);

        row.append(name, points);

        card.appendChild(row);
    });

    return card;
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
            ${matchHistory.length} abgeschlossene Partien
        </p>

        <h3>Gesamtsalden</h3>
    `;

    players.forEach(player => {
        settlement.appendChild(
            createBalanceRow(
                player.name,
                player.balance
            )
        );
    });

    const title = document.createElement("h3");

    title.textContent = "Wer zahlt wem?";

    settlement.appendChild(title);

    const debtor = players.find(
        player => player.balance < 0
    );

    const creditor = players.find(
        player => player.balance > 0
    );

    if (debtor && creditor) {
        const row = document.createElement("div");

        row.className = "balance-row";

        const names = document.createElement("span");

        names.textContent =
            `${debtor.name} → ${creditor.name}`;

        const amount = document.createElement("strong");

        amount.textContent =
            formatMoney(creditor.balance);

        row.append(names, amount);

        settlement.appendChild(row);

    } else {
        const notice = document.createElement("p");

        notice.textContent =
            "Keine offenen Zahlungen.";

        settlement.appendChild(notice);
    }

    if (!gameOver) {
        const notice = document.createElement("p");

        notice.className = "payment-info";

        notice.textContent =
            "Die laufende Partie ist noch nicht abgerechnet.";

        settlement.appendChild(notice);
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
    const message = gameOver
        ? "Sind alle Beträge ausgezahlt? Die Partie wird gelöscht."
        : "Die laufende Partie wird verworfen. Sind die bisherigen Beträge ausgezahlt?";

    if (!confirm(message)) {
        return;
    }

    try {
        localStorage.removeItem(SAVE_KEY);

    } catch (error) {
        alert("Spielstand konnte nicht gelöscht werden.");

        return;
    }

    players = [];

    history = [];
    roundHistory = [];
    matchHistory = [];

    selectedPlayer = null;
    selectedPoints = null;

    gameOver = false;

// Spielerauswahl zurücksetzen

    playerNames.innerHTML = "";

    firstDealer.value = "0";

    createPlayerInputs();

    // Startbildschirm anzeigen

    game.hidden = true;
    settlement.hidden = true;
    setup.hidden = false;
}


// ========================================
// EVENT LISTENER
// ========================================

playerNames.addEventListener(
    "input",
    updateDealerOptions
);

startGame.addEventListener(
    "click",
    initializeGame
);

// ========================================
// APP STARTEN
// ========================================

createPlayerInputs();

loadGame();

