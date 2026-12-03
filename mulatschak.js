
// ========================================
// HTML-ELEMENTE
// ========================================

const playerCount = document.getElementById("playerCount");
const playerNames = document.getElementById("playerNames");
const firstDealer = document.getElementById("firstDealer");
const startGame = document.getElementById("startGame");
const setup = document.getElementById("setup");
const game = document.getElementById("game");
const settlement = document.getElementById("settlement");
const stakeInput = document.getElementById("stake");
const paymentModeInput = document.getElementById("paymentMode");

// ========================================
// SPIELEINSTELLUNGEN
// ========================================

const START_POINTS = 21;
const SAVE_KEY = "mulatschak-session-v1";

let players = [];
let multiplier = 1;
let automaticMultiplier = false;
let round = 1;
let match = 1;
let dealerIndex = 0;
let gameOver = false;

let gameMode = "normal";
let mulatschakPlayer = 0;
let mulatschakSuccess = null;

let stake = 0;
let paymentMode = "winner";

let history = [];
let matchHistory = [];
let roundHistory = [];
let roundPenalties = [];

let onlineOwnerId = null;

let onlineQueueTask = null;

let undoInProgress = false;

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
    const previousDealer = firstDealer.value;
    const inputs = playerNames.querySelectorAll("input");

    firstDealer.innerHTML = "";

    inputs.forEach((input, index) => {
        const option = document.createElement("option");

        option.value = index;
        option.textContent = input.value.trim()
            || `Spieler ${index + 1}`;

        firstDealer.appendChild(option);
    });

    firstDealer.value =
        Number(previousDealer) < inputs.length
            ? previousDealer || "0"
            : "0";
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

    // Doppelte Spieler überprüfen

    if (!PlayerPicker.validate(selectedPlayers)) {

        return;

    }
    // Online-Account für diesen Spielabend festlegen

    onlineOwnerId =
        typeof MatchSync !== "undefined"
            ? MatchSync.getLocalUserId()
            : null;

    // Spieler inklusive IDs übernehmen

    players = selectedPlayers.map(player => ({

        ...player,

        points: START_POINTS,

        balance: 0,

        result: null,

        mustPlay: false

    }));

    round = 1;

    match = 1;

    multiplier = 1;

    automaticMultiplier = false;

    dealerIndex = Number(firstDealer.value);

    stake = Number(stakeInput.value);

    paymentMode = paymentModeInput.value;

    gameOver = false;

    gameMode = "normal";

    mulatschakPlayer = 0;

    mulatschakSuccess = null;

    history = [];

    matchHistory = [];

    roundHistory = [];

    roundPenalties = [];

    setup.hidden = true;

    settlement.hidden = true;

    game.hidden = false;

    renderGame();

}


// ========================================
// PUNKTEBERECHNUNG
// ========================================

function calculatePoints(points, change) {
    return Math.max(0, points + change * multiplier);
}

function getChange(index) {

    // Geber pausiert bei genau 5 Spielern

    if (isDealerPaused(index)) {
        return 0;
    }

    if (gameMode === "mulatschak") {

        if (mulatschakSuccess === null) {
            return 0;
        }

        if (index === mulatschakPlayer) {
            return mulatschakSuccess ? -10 : 10;
        }

        return mulatschakSuccess ? 10 : -10;
    }

    return players[index].result ?? 0;
}

function roundIsReady() {

    if (gameMode === "mulatschak") {
        return mulatschakSuccess !== null &&
               !isDealerPaused(mulatschakPlayer);
    }

    return players.every((player, index) =>
        isDealerPaused(index) ||
        player.result !== null
    )

    && getUsedTricks() <= 5

    && players.every((player, index) =>
        isDealerPaused(index) ||
        !mustPlayerPlay(player) ||
        player.result !== 1
    );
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
// PARTIE ABRECHNEN
// ========================================

function calculatePayments() {
    const payments = [];

    players.forEach((payer, payerIndex) => {
        players.forEach((receiver, receiverIndex) => {

            if (payer.points <= receiver.points) {
                return;
            }

            if (
                paymentMode === "winner" &&
                receiver.points !== 0
            ) {
                return;
            }

            const difference =
                payer.points - receiver.points;

            const amount = difference * stake;

            if (amount > 0) {
                payments.push({
                    from: payerIndex,
                    to: receiverIndex,
                    amount
                });
            }
        });
    });

    return payments;
}



function settleMatch() {

    const payments = calculatePayments();

    const changes = players.map(() => 0);

    payments.forEach(payment => {

        changes[payment.from] -= payment.amount;

        changes[payment.to] += payment.amount;

    });

    players.forEach((player, index) => {

        player.balance += changes[index];

    });


    // Online-Übertragung nur bei zugeordnetem
    // Account und mindestens einem Online-Spieler

    const shouldSync = Boolean(onlineOwnerId) &&

        players.some(player => Boolean(player.onlineId));


    matchHistory.push({

        matchId: crypto.randomUUID(),

        finishedAt: new Date().toISOString(),

        syncOwnerId: shouldSync
            ? onlineOwnerId
            : null,

        match,

        stake,

        paymentMode,

        players: players.map((player, index) => ({

            name: player.name,

            localId: player.localId ?? null,

            onlineId: player.onlineId ?? null,

            username: player.username ?? null,

            points: player.points,

            won: player.points === 0,

            change: changes[index]

        })),

        payments

    });

}



// ========================================
// RUNDE ABSCHLIESSEN
// ========================================


function getResultLabel(index) {

    if (isDealerPaused(index)) {
        return "Geberpause";
    }

    if (gameMode === "mulatschak") {

        if (index === mulatschakPlayer) {

            return mulatschakSuccess
                ? "Mulatschak geschafft"
                : "Mulatschak verloren";

        }

        return "Mitspieler bei Mulatschak";
    }

    const result = players[index].result;

    if (result === 1) return "Daheim";
    if (result === 5) return "Kein Stich";
    if (result === 10) return "Ansage verloren";

    if (result < 0) {

        const tricks = Math.abs(result);

        return tricks === 1
            ? "1 Stich"
            : `${tricks} Stiche`;

    }

    return "Nicht eingetragen";
}

function recordRound() {
    roundHistory.push({
        match,
        round,
        multiplier,
        dealer: players[dealerIndex].name,
        gameMode,

        mulatschakPlayer: gameMode === "mulatschak"
            ? players[mulatschakPlayer].name
            : null,

        mulatschakSuccess,

        penalties: roundPenalties.map(p => ({ ...p })),

        players: players.map((player, index) => {
            const change = getChange(index);

            const penalties = roundPenalties
                .filter(p => p.playerIndex === index)
                .reduce((sum, p) => sum + p.amount, 0);

            const after = calculatePoints(
                player.points,
                change
            );

            const before = player.points - penalties;

            return {

                name: player.name,

                localId: player.localId ?? null,

                onlineId: player.onlineId ?? null,

                username: player.username ?? null,

                result: getResultLabel(index),

                before,

                after,

                change: after - before,

                penalties

            };
        })
    });

    roundPenalties = [];
}




function finishRound() {

    if (gameOver || !roundIsReady()) {
        return;
    }

    // Stichanzahl kontrollieren

    if (gameMode === "normal") {

        const usedTricks = getUsedTricks();

        const hasLostBid = players.some(
            (player, index) =>
                !isDealerPaused(index) &&
                player.result === 10
        );

        if (usedTricks > 5) {

            alert(
                "Es wurden zu viele Stiche eingetragen!"
            );

            return;
        }

        if (!hasLostBid && usedTricks !== 5) {

            alert(
                `Es wurden nur ${usedTricks} von 5 Stichen ` +
                `eingetragen.\n\n` +
                `Es fehlen noch ${5 - usedTricks} Stiche.`
            );

            return;
        }
    }

    // Spielzustand sichern

    saveState();

    // Runde protokollieren

    recordRound();

    // Punkte berechnen

    players.forEach((player, index) => {

        player.points = calculatePoints(
            player.points,
            getChange(index)
        );

    });

    // Spielende überprüfen

    gameOver = players.some(
        player => player.points === 0
    );

    // Mitgehpflicht für nächste Runde festlegen

    players.forEach((player, index) => {

        if (!isDealerPaused(index)) {

            player.mustPlay =
                gameMode === "normal" &&
                player.result === 1;

        }

        player.result = null;

    });

    // Spielmodus zurücksetzen

    gameMode = "normal";
    mulatschakSuccess = null;

    // Partie abrechnen oder nächste Runde vorbereiten

    if (gameOver) {

        settleMatch();

    } else {

        // Geber wechseln

        dealerIndex =
            (dealerIndex + 1) % players.length;

        // Rundenzähler erhöhen

        round++;

        // Automatischen Multiplikator berechnen

        automaticMultiplier = players.every(
            player => player.points >= 20
        );

        multiplier = automaticMultiplier ? 2 : 1;

    }

    // Spielstand aktualisieren

    renderGame();


    // Abgeschlossene Partie synchronisieren

    if (gameOver) {

        void queueCompletedMatches();

    }
}



// ========================================
// NÄCHSTE PARTIE
// ========================================

function nextMatch() {

    if (!gameOver || undoInProgress) {

        return;

    }

    if (!onlineMatchesAreSaved()) {

        void queueCompletedMatches();

        alert(
            "Das Online-Ergebnis wird noch lokal gespeichert. Bitte versuche es erneut."
        );

        return;

    }

    const newStake = Number(
        document.getElementById("nextStake").value
    );

    const newMode = document.getElementById(
        "nextPaymentMode"
    ).value;

    saveState();

    players.forEach(player => {
        player.points = START_POINTS;
        player.result = null;
        player.mustPlay = false;
    });

    stake = newStake;
    paymentMode = newMode;

    match++;
    round = 1;
    multiplier = 1;
    automaticMultiplier = false;

    dealerIndex = (dealerIndex + 1) % players.length;

    gameOver = false;
    gameMode = "normal";
    mulatschakPlayer = 0;
    mulatschakSuccess = null;

    renderGame();
}


// ========================================
// ONLINE-PARTIEN SYNCHRONISIEREN
// ========================================

function queueCompletedMatches() {

    if (onlineQueueTask) {

        return onlineQueueTask;

    }

    onlineQueueTask = (async () => {

        if (typeof MatchSync === "undefined") {

            return false;

        }

        // Nur erfolgreich gespeicherte Spielstände
        // dürfen online übertragen werden

        if (storageError) {

            return false;

        }

        for (const completedMatch of matchHistory) {

            // Alte oder rein lokale Partien überspringen

            if (!completedMatch.syncOwnerId) {

                continue;

            }

            // Bereits vorhandene Einträge überspringen

            if (MatchSync.getEntry(completedMatch.matchId)) {

                continue;

            }

            await MatchSync.enqueueMatch(

                "mulatschak",

                completedMatch,

                completedMatch.syncOwnerId

            );

        }

        return true;

    })()

    .catch(error => {

        console.warn(

            "Mulatschak – Warteschlange konnte nicht gespeichert werden:",

            error.message

        );

        return false;

    })

    .finally(() => {

        onlineQueueTask = null;

        updateOnlineMatchStatus();

    });

    return onlineQueueTask;

}


// ========================================
// FEHLENDE WARTESCHLANGENEINTRÄGE PRÜFEN
// ========================================

function onlineMatchesAreSaved() {

    const requiredMatches = matchHistory.filter(

        entry => Boolean(entry.syncOwnerId)

    );

    if (requiredMatches.length === 0) {

        return true;

    }

    if (
        storageError ||
        typeof MatchSync === "undefined"
    ) {

        return false;

    }

    try {

        return requiredMatches.every(entry =>

            Boolean(MatchSync.getEntry(entry.matchId))

        );

    } catch (error) {

        console.warn(error);

        return false;

    }

}


// ========================================
// ONLINE-STATUS ANZEIGEN
// ========================================

function updateOnlineMatchStatus() {

    const element = document.getElementById(

        "onlineMatchStatus"

    );

    if (!element) {

        return;

    }

    element.hidden = true;

    if (!gameOver) {

        return;

    }

    const lastMatch = matchHistory.at(-1);

    if (!lastMatch?.syncOwnerId) {

        return;

    }

    element.hidden = false;

    element.className = "online-match-status";

    try {

        const entry =
            typeof MatchSync !== "undefined"

                ? MatchSync.getEntry(lastMatch.matchId)

                : null;


        if (!entry) {

            element.textContent =
                "☁ Online-Ergebnis noch nicht in Warteschlange.";

            return;

        }


        switch (entry.status) {

            case "queued":

                element.textContent =
                    "☁ Gespeichert – wartet auf Übertragung.";

                break;


            case "syncing":

                element.textContent =
                    "☁ Online-Ergebnis wird übertragen …";

                break;


            case "submitted":

                element.textContent =
                    "✓ Online gespeichert – Bestätigung ausstehend oder noch nicht abgerufen.";

                element.classList.add("positive");

                break;


            case "confirmed":

                element.textContent =
                    "✓ Online-Ergebnis bestätigt.";

                element.classList.add("positive");

                break;


            case "cancelled":

                element.textContent =
                    "↶ Online-Ergebnis storniert oder abgelehnt.";

                break;


            case "error":

                element.textContent =
                    "⚠ Übertragung fehlgeschlagen – erneuter Versuch folgt.";

                element.classList.add("negative");

                break;


            default:

                element.textContent =
                    "☁ Online-Status unbekannt.";

        }

    } catch (error) {

        element.textContent =
            "⚠ Online-Status momentan nicht verfügbar.";

        element.classList.add("negative");

    }

}


// ========================================
// ZUSTAND SPEICHERN
// ========================================


function getState() {

    return JSON.parse(JSON.stringify({

        players,

        multiplier,

        automaticMultiplier,

        round,

        match,

        dealerIndex,

        gameOver,

        gameMode,

        mulatschakPlayer,

        mulatschakSuccess,

        stake,

        paymentMode,

        matchHistory,

        roundHistory,

        roundPenalties,

        onlineOwnerId

    }));

}



function restoreState(state) {

    players = state.players;

    multiplier = state.multiplier;

    automaticMultiplier =
        state.automaticMultiplier ?? false;

    round = state.round;

    match = state.match;

    dealerIndex = state.dealerIndex;

    gameOver = state.gameOver;

    gameMode = state.gameMode;

    mulatschakPlayer = state.mulatschakPlayer;

    mulatschakSuccess = state.mulatschakSuccess;

    stake = state.stake;

    paymentMode = state.paymentMode;

    matchHistory = state.matchHistory;

    roundHistory = state.roundHistory || [];

    roundPenalties = state.roundPenalties || [];

    onlineOwnerId = state.onlineOwnerId ?? null;

}


function saveState() {
    history.push(getState());
}


async function undo() {

    if (
        history.length === 0 ||
        undoInProgress
    ) {

        return;

    }

    undoInProgress = true;

    // Während der Korrektur keine weiteren
    // Spielaktionen zulassen

    game.inert = true;

    settlement.inert = true;

    try {

        const previousState = history.at(-1);

        const previousMatchIds = new Set(

            (previousState.matchHistory || [])

                .map(entry => entry.matchId)

        );

        // Prüfen, ob durch Rückgängig eine
        // abgeschlossene Partie entfernt wird

        const removedMatches = matchHistory.filter(

            entry => entry.matchId &&

                !previousMatchIds.has(entry.matchId)

        );


        if (removedMatches.length > 1) {

            alert(
                "Mehrere Partien können nicht gleichzeitig rückgängig gemacht werden."
            );

            return;

        }


        // Laufende Aufnahme in die Warteschlange
        // zuerst abschließen lassen

        if (onlineQueueTask) {

            await onlineQueueTask;

        }


        for (const removedMatch of removedMatches) {

            if (typeof MatchSync === "undefined") {

                if (removedMatch.syncOwnerId) {

                    alert(
                        "Online-Synchronisierung ist momentan nicht verfügbar."
                    );

                    return;

                }

                continue;

            }


            let entry = MatchSync.getEntry(

                removedMatch.matchId

            );


            // Fehlenden Eintrag gegebenenfalls
            // vor der Stornierung wiederherstellen

            if (!entry && removedMatch.syncOwnerId) {

                entry = await MatchSync.enqueueMatch(

                    "mulatschak",

                    removedMatch,

                    removedMatch.syncOwnerId

                );

            }


            // Rein lokale Partie

            if (!entry) {

                continue;

            }


            // Ursprünglichen Account überprüfen

            const currentOwnerId =
                MatchSync.getLocalUserId();

            if (
                !currentOwnerId ||
                currentOwnerId !== entry.ownerId
            ) {

                alert(
                    "Bitte melde dich mit dem ursprünglichen Account an, um diese Partie rückgängig zu machen."
                );

                return;

            }


            // Online-Partie sicher stornieren

            const result = await MatchSync.cancelQueuedMatch(

                removedMatch.matchId,

                currentOwnerId

            );


            if (!result.allowed) {

                alert(

                    result.message ||

                    "Diese Partie kann momentan nicht rückgängig gemacht werden."

                );

                return;

            }

        }


        // Erst nach erfolgreicher Stornierung
        // den bisherigen Spielstand wiederherstellen

        restoreState(history.pop());

        renderGame();

    } catch (error) {

        console.error(

            "Rückgängig fehlgeschlagen:",

            error

        );

        alert(

            "Die Korrektur konnte nicht durchgeführt werden.\n\n" +

            (error.message || "")

        );

    } finally {

        undoInProgress = false;

        game.inert = false;

        settlement.inert = false;

        updateOnlineMatchStatus();

    }

}


// ========================================
// AUTOMATISCHE SPEICHERUNG
// ========================================

let storageError = false;

function saveGame() {
    if (players.length === 0) {
        return;
    }

    try {
        localStorage.setItem(
            SAVE_KEY,
            JSON.stringify({
                state: getState(),
                history
            })
        );

        storageError = false;

    } catch (error) {
        storageError = true;
        console.error("Speichern fehlgeschlagen", error);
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
            data.state.players.length < 3
        ) {
            return false;
        }

        restoreState(data.state);
        history = data.history || [];

        setup.hidden = true;
        settlement.hidden = true;
        game.hidden = false;

        renderGame();


        // Fehlende Warteschlangeneinträge wiederherstellen

        void queueCompletedMatches();

        return true;

    } catch (error) {
        console.error("Spielstand konnte nicht geladen werden", error);
        return false;
    }
}

// ========================================
// HILFSFUNKTIONEN FÜR BUTTONS
// ========================================

function createButton(label, action, className = "") {
    const button = document.createElement("button");

    button.textContent = label;
    button.className = className;

    button.addEventListener("click", action);

    return button;
}

function isDealerPaused(index) {
    return players.length === 5 &&
           index === dealerIndex;
}

function mustPlayerPlay(player) {
    return player.mustPlay || player.points <= 5;
}

function cannotDrawCards(player) {
    return player.points <= 3;
}

function getUsedTricks(excludedPlayer = null) {

    return players.reduce((sum, player, index) => {

        if (
            player === excludedPlayer ||
            isDealerPaused(index)
        ) {
            return sum;
        }

        if (player.result < 0) {
            return sum + Math.abs(player.result);
        }

        return sum;

    }, 0);
}

function getRemainingTricks(player = null) {
    return 5 - getUsedTricks(player);
}


function createResultButton(player, label, value) {

    const index = players.indexOf(player);

    const paused = isDealerPaused(index);

    const change = value * multiplier;
    const sign = change > 0 ? "+" : "";

    // Mitgehpflicht prüfen

    const blockedByMustPlay =
        value === 1 && mustPlayerPlay(player);

    // Verfügbare Stiche prüfen

    const blockedByTricks =
        value < 0 &&
        Math.abs(value) > getRemainingTricks(player);

    const button = createButton(
        `${label} (${sign}${change})`,
        () => {

            if (
                paused ||
                blockedByMustPlay ||
                blockedByTricks
            ) {
                return;
            }

            saveState();

            player.result = player.result === value
                ? null : value;

            renderGame();
        },
        "result-button"
    );

    // Ausgewählten Button markieren

    if (!paused && player.result === value) {
        button.classList.add("selected");
    }

    // Daheim bei Mitgehpflicht sperren

    if (blockedByMustPlay) {
        button.disabled = true;
        button.title = "Dieser Spieler muss mitgehen!";
    }

    // Nicht verfügbare Stiche sperren

    if (blockedByTricks) {
        button.disabled = true;
        button.title =
            "Nicht mehr genügend Stiche verfügbar!";
    }

    // Geberpause bei 5 Spielern

    if (paused) {

        button.disabled = true;

        button.classList.add(
            "dealer-paused-button"
        );

        button.title =
            "Geber setzt diese Runde aus.";

    }

    return button;
}

// ========================================
// SPIELSTAND ANZEIGEN
// ========================================

function renderGame() {
    game.hidden = false;
    settlement.hidden = true;

    game.innerHTML = `
        <h2>Spielstand</h2>

        <div class="session-info">
            <span>Partie ${match} · Runde ${round}</span>
            <span>${stake} ct / Punkt</span>
        </div>

        <p class="payment-info">
            ${paymentMode === "winner"
                ? "Nur Gewinner auszahlen"
                : "Jeder zahlt jeden aus"}
        </p>

        <div class="multiplier-controls">
            <button id="decreaseMultiplier">÷2</button>
            <strong>×${multiplier}</strong>
            <button id="increaseMultiplier">×2</button>
        </div>

        ${automaticMultiplier && !gameOver ? `
            <div class="multiplier-notice">
                ⓘ Automatisch ×2 – alle Spieler hatten
                zu Rundenbeginn mindestens 20 Punkte.
            </div>
        ` : ""}

        <div class="game-mode">
            <button id="normalMode">Normal</button>
            <button id="mulatschakMode">Mulatschak</button>
        </div>

        <div id="mulatschakOptions"></div>
        <div id="scoreboard"></div>
        <div id="gameActions"></div>

        <p id="onlineMatchStatus"
        class="online-match-status"
        hidden>
        </p>

        <p id="saveStatus" class="save-status"></p>
    `;

    const scoreboard = document.getElementById("scoreboard");
    const gameActions = document.getElementById("gameActions");

    // Multiplikator

    const increaseButton = document.getElementById(
        "increaseMultiplier"
    );

    const decreaseButton = document.getElementById(
        "decreaseMultiplier"
    );

    increaseButton.disabled = gameOver;
    decreaseButton.disabled = multiplier === 1 || gameOver;

    increaseButton.addEventListener("click", () => {
        saveState();
        multiplier *= 2;
        renderGame();
    });

    decreaseButton.addEventListener("click", () => {
        saveState();
        multiplier /= 2;
        renderGame();
    });

    // Spielmodus

    const normalButton = document.getElementById("normalMode");
    const mulatschakButton = document.getElementById("mulatschakMode");

    normalButton.disabled = gameOver;
    mulatschakButton.disabled = gameOver;

    if (gameMode === "normal") {
        normalButton.classList.add("selected");
    } else {
        mulatschakButton.classList.add("selected");
    }

    normalButton.addEventListener("click", () => {
        if (gameMode === "normal") return;

        saveState();
        gameMode = "normal";
        renderGame();
    });

    mulatschakButton.addEventListener("click", () => {
        if (gameMode === "mulatschak") return;

        saveState();
        gameMode = "mulatschak";
        mulatschakSuccess = null;

        renderGame();
    });

    if (gameMode === "mulatschak" && !gameOver) {
        renderMulatschakOptions();
    }

    // Spieler

    players.forEach((player, index) => {
        const card = document.createElement("div");
        card.className = "player-card";

        const header = document.createElement("div");
        header.className = "player-header";

        const identity = document.createElement("div");
        identity.className = "player-identity";

        const name = document.createElement("span");
        name.textContent = player.name;

        if (index === dealerIndex && !gameOver) {
            card.classList.add("dealer");
            name.textContent = "➜ " + player.name;
        }

        // Geldsaldo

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


        // ========================================
        // MITGEHPFLICHT UND NACHHEBEVERBOT
        // ========================================

        const paused =
            !gameOver && isDealerPaused(index);

        const mandatoryPlay =
            !gameOver &&
            !paused &&
            mustPlayerPlay(player);

        const noCardDraw =
            !gameOver &&
            !paused &&
            cannotDrawCards(player);

        // Roter Punkt: Mitgehpflicht

        if (mandatoryPlay) {
            const indicator = document.createElement("span");

            indicator.className = "must-play-dot";
            indicator.title = "Mitgehpflicht";

            name.appendChild(indicator);
        }

        // Oranger Punkt: Kein Nachheben

        if (noCardDraw) {
            const indicator = document.createElement("span");

            indicator.className = "no-draw-dot";
            indicator.title = "Nachheben verboten";

            name.appendChild(indicator);
        }

        identity.appendChild(name);

        // Online-Account anzeigen

        if (player.onlineId) {

            const onlineInfo = document.createElement("small");

            onlineInfo.className = "game-player-online";

            onlineInfo.textContent = `☁ @${player.username}`;

            identity.appendChild(onlineInfo);

        }

        // Hinweis zur Mitgehpflicht

        if (mandatoryPlay) {
            const notice = document.createElement("div");

            notice.className = "must-play-notice";
            notice.textContent = "Mitgehpflicht";

            identity.appendChild(notice);
        }

        // Hinweis zum Nachhebeverbot

        if (noCardDraw) {
            const notice = document.createElement("div");

            notice.className = "no-draw-notice";
            notice.textContent = "Kein Nachheben";

            identity.appendChild(notice);
        }
        
        // Hinweis zur Geberpause

        if (paused) {

            const notice = document.createElement("div");

            notice.className = "dealer-pause-notice";

            notice.textContent =
                "Geberpause – setzt diese Runde aus";

            identity.appendChild(notice);

        }

        identity.appendChild(balance);


        // Punkte

        const points = document.createElement("strong");
        points.textContent = player.points;

        // Geberfehler

        
        const penaltyButton = createButton(
            `+${multiplier}`,
            () => {
                saveState();

                roundPenalties.push({
                    playerIndex: index,
                    name: player.name,
                    amount: multiplier,
                    multiplier: multiplier
                });

                player.points += multiplier;

                renderGame();
            },
            "penalty-button"
        );


        penaltyButton.disabled = gameOver;

        header.append(identity, points, penaltyButton);
        card.appendChild(header);

        // Rundenergebnisse

        if (!gameOver && gameMode === "normal") {
            const results = document.createElement("div");
            results.className = "result-buttons";

            results.append(
                createResultButton(player, "Daheim", 1),
                createResultButton(player, "Kein Stich", 5),
                createResultButton(player, "Verloren", 10)
            );

            card.appendChild(results);

            const tricks = document.createElement("div");
            tricks.className = "trick-buttons";

            for (let i = 1; i <= 5; i++) {
                tricks.appendChild(
                    createResultButton(player, `${i}`, -i)
                );
            }

            card.appendChild(tricks);
        }

        // Punktevorschau

        const hasResult = gameMode === "normal"
            ? player.result !== null
            : mulatschakSuccess !== null;

        if (hasResult && !gameOver && !paused) {
            const change = getChange(index) * multiplier;

            const preview = document.createElement("div");
            preview.className = "points-preview";

            const nextPoints = calculatePoints(
                player.points,
                getChange(index)
            );

            const sign = change > 0 ? "+" : "";

            preview.textContent =
                `${sign}${change} Punkte → ${nextPoints}`;

            preview.classList.add(
                change > 0 ? "negative" : "positive"
            );

            card.appendChild(preview);
        }

        if (gameOver && player.points === 0) {
            card.classList.add("winner");
        }

        scoreboard.appendChild(card);
    });

    // Aktionsbuttons

    if (!gameOver) {
        const finishButton = createButton(
            "Runde abschließen",
            finishRound
        );

        finishButton.disabled = !roundIsReady();

        gameActions.appendChild(finishButton);

    } else {
        renderMatchEnd(gameActions);
    }

    const undoButton = createButton(
        "↶ Rückgängig",
        undo,
        "secondary-button"
    );

    undoButton.disabled = history.length === 0;

    gameActions.appendChild(undoButton);

    gameActions.appendChild(
        createButton(
            "Partienverlauf",
            showMatchHistory,
            "secondary-button"
        )
    );

    gameActions.appendChild(
        createButton(
            "Auszahlen",
            showSettlement,
            "secondary-button"
        )
    );

    saveGame();

    document.getElementById("saveStatus").textContent =
        storageError
            ? "⚠ Spielstand konnte nicht gespeichert werden."
            : "✓ Spielstand automatisch gespeichert";

    updateOnlineMatchStatus();
}

// ========================================
// MULATSCHAK
// ========================================

function renderMulatschakOptions() {

    const container = document.getElementById(
        "mulatschakOptions"
    );

    const label = document.createElement("label");
    label.textContent = "Wer spielt Mulatschak?";

    const select = document.createElement("select");

    // Falls der bisher ausgewählte Spieler pausiert

    if (isDealerPaused(mulatschakPlayer)) {

        mulatschakPlayer = players.findIndex(
            (_, index) => !isDealerPaused(index)
        );

        mulatschakSuccess = null;

    }

    players.forEach((player, index) => {

        const option = document.createElement("option");

        option.value = index;
        option.textContent = player.name;

        if (isDealerPaused(index)) {

            option.disabled = true;

            option.textContent =
                player.name + " (Geberpause)";

        }

        select.appendChild(option);

    });

    select.value = String(mulatschakPlayer);

    select.addEventListener("change", () => {

        const index = Number(select.value);

        if (isDealerPaused(index)) {
            return;
        }

        saveState();

        mulatschakPlayer = index;

        renderGame();

    });

    const successButton = createButton(
        "Geschafft",
        () => {

            saveState();

            mulatschakSuccess = true;

            renderGame();

        }
    );

    const failedButton = createButton(
        "Verloren",
        () => {

            saveState();

            mulatschakSuccess = false;

            renderGame();

        }
    );

    if (mulatschakSuccess === true) {
        successButton.classList.add("selected");
    }

    if (mulatschakSuccess === false) {
        failedButton.classList.add("selected");
    }

    const buttons = document.createElement("div");

    buttons.className = "game-mode";

    buttons.append(successButton, failedButton);

    container.append(label, select, buttons);

}
// ========================================
// PARTIE BEENDET
// ========================================

function renderMatchEnd(container) {
    const winners = players
        .filter(player => player.points === 0)
        .map(player => player.name);

    const message = document.createElement("div");
    message.className = "winner-message";

    message.textContent =
        `🏆 ${winners.join(" & ")} ${
            winners.length === 1 ? "gewinnt!" : "gewinnen!"
        }`;

    container.appendChild(message);

    const lastMatch = matchHistory[matchHistory.length - 1];

    if (lastMatch) {
        const summary = document.createElement("div");
        summary.className = "match-summary";

        const title = document.createElement("h3");
        title.textContent = "Partieabrechnung";

        summary.appendChild(title);

        lastMatch.players.forEach(player => {
            summary.appendChild(
                createBalanceRow(player.name, player.change)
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
            <option value="20">20 Cent</option>
        </select>

        <label for="nextPaymentMode">Abrechnung</label>
        <select id="nextPaymentMode">
            <option value="winner">Nur Gewinner</option>
            <option value="all">Jeder zahlt jeden aus</option>
        </select>
    `;

    container.appendChild(settings);

    document.getElementById("nextStake").value =
        String(stake);

    document.getElementById("nextPaymentMode").value =
        paymentMode;

    container.appendChild(
        createButton("Nächste Partie starten", nextMatch)
    );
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
// AUSZAHLUNGEN ZUSAMMENFASSEN
// ========================================

function calculateSettlement() {
    const debtors = [];
    const creditors = [];

    players.forEach(player => {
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

    while (i < debtors.length && j < creditors.length) {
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
        <p>${matchHistory.length} abgeschlossene Partien</p>
        <h3>Gesamtsalden</h3>
    `;

    players.forEach(player => {
        settlement.appendChild(
            createBalanceRow(player.name, player.balance)
        );
    });

    const title = document.createElement("h3");
    title.textContent = "Wer zahlt wem?";

    settlement.appendChild(title);

    const transactions = calculateSettlement();

    if (transactions.length === 0) {
        const message = document.createElement("p");
        message.textContent = "Keine offenen Zahlungen.";

        settlement.appendChild(message);
    }

    transactions.forEach(transaction => {
        const row = document.createElement("div");
        row.className = "balance-row";

        const names = document.createElement("span");

        names.textContent =
            `${transaction.from} → ${transaction.to}`;

        const amount = document.createElement("strong");

        amount.textContent = formatMoney(transaction.amount);

        row.append(names, amount);

        settlement.appendChild(row);
    });

    if (!gameOver) {
        const notice = document.createElement("p");

        notice.textContent =
            "Die laufende Partie ist noch nicht abgerechnet.";

        notice.className = "payment-info";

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
            "Spiel abschließen",
            endSession
        )
    );
}

// ========================================
// PARTIENVERLAUF
// ========================================


function showMatchHistory() {
    game.hidden = true;
    settlement.hidden = false;

    settlement.innerHTML = `
        <h2>Spielverlauf</h2>

        <p>
            ${matchHistory.length} abgeschlossene Partien
            · ${roundHistory.length} gespielte Runden
        </p>
    `;

    for (let matchNumber = match;
        matchNumber >= 1;
        matchNumber--) {

        const matchEntry = matchHistory.find(
            entry => entry.match === matchNumber
        );

        const rounds = roundHistory.filter(
            entry => entry.match === matchNumber
        );

        const matchCard = document.createElement("details");
        matchCard.className = "history-match";
        matchCard.open = matchNumber === match;

        const matchTitle = document.createElement("summary");

        matchTitle.textContent =
            `Partie ${matchNumber} ${
                matchEntry ? "✓" : "– Laufend"
            }`;

        matchCard.appendChild(matchTitle);

        // Geldabrechnung nur abgeschlossener Partien

        if (matchEntry) {
            const info = document.createElement("p");

            info.textContent =
                `${matchEntry.stake} ct / Punkt · ${
                    matchEntry.paymentMode === "winner"
                        ? "Nur Gewinner"
                        : "Jeder zahlt jeden"
                }`;

            matchCard.appendChild(info);

            matchEntry.players.forEach(player => {
                matchCard.appendChild(
                    createBalanceRow(
                        `${player.points === 0 ? "🏆 " : ""}${
                            player.name
                        } (${player.points} P.)`,
                        player.change
                    )
                );
            });
        }

        // Einzelne Runden anzeigen

        const heading = document.createElement("h3");
        heading.textContent = "Rundenverlauf";

        matchCard.appendChild(heading);

        if (rounds.length === 0) {
            const notice = document.createElement("p");

            notice.textContent =
                "Keine aufgezeichneten Runden.";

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



function createRoundHistoryCard(entry) {
    const card = document.createElement("details");
    card.className = "history-round";

    const title = document.createElement("summary");

    title.textContent =
        `Runde ${entry.round} · ×${entry.multiplier}`;

    card.appendChild(title);

    const dealer = document.createElement("p");
    dealer.textContent = `Geber: ${entry.dealer}`;

    card.appendChild(dealer);

    // Mulatschak anzeigen

    if (entry.gameMode === "mulatschak") {
        const info = document.createElement("p");

        info.className = entry.mulatschakSuccess
            ? "positive"
            : "negative";

        info.textContent =
            `${entry.mulatschakPlayer}: Mulatschak ${
                entry.mulatschakSuccess
                    ? "geschafft"
                    : "verloren"
            }`;

        card.appendChild(info);
    }

    // Spielergebnisse

    entry.players.forEach(player => {
        const row = document.createElement("div");
        row.className = "history-player";

        const identity = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent = player.name;

        const result = document.createElement("small");
        result.textContent = player.result;

        identity.append(name, result);

        const points = document.createElement("div");
        points.className = "history-points";

        const difference = document.createElement("strong");

        difference.textContent =
            `${player.change > 0 ? "+" : ""}${player.change}`;

        difference.className = player.change > 0
            ? "negative"
            : player.change < 0
                ? "positive"
                : "";

        const score = document.createElement("small");

        score.textContent =
            `${player.before} → ${player.after}`;

        points.append(difference, score);
        row.append(identity, points);

        card.appendChild(row);
    });

    // Zusätzliche Strafpunkte

    if (entry.penalties.length > 0) {
        const heading = document.createElement("h4");
        heading.textContent = "Zusätzliche Strafpunkte";

        card.appendChild(heading);

        entry.penalties.forEach(penalty => {
            const info = document.createElement("p");

            info.className = "negative";

            info.textContent =
                `${penalty.name}: +${penalty.amount} ${
                    `(×${penalty.multiplier})`
                }`;

            card.appendChild(info);
        });
    }

    return card;
}


// ========================================
// SPIELABEND ABSCHLIESSEN
// ========================================

function endSession() {

    if (undoInProgress) {

        return;

    }

    if (!onlineMatchesAreSaved()) {

        void queueCompletedMatches();

        alert(
            "Es sind noch nicht alle Online-Partien in der Warteschlange gespeichert."
        );

        return;

    }

    const message = gameOver
        ? "Sind alle Beträge ausgezahlt? Das Spiel wird gelöscht."
        : "Die laufende Partie wird verworfen. Sind die bisherigen Beträge ausgezahlt?";

    if (!confirm(message)) {
        return;
    }

    try {
        localStorage.removeItem(SAVE_KEY);
    } catch (error) {
        alert("Das gespeicherte Spiel konnte nicht gelöscht werden.");
        return;
    }

    players = [];
    history = [];
    matchHistory = [];
    roundHistory = [];
    roundPenalties = [];
    onlineOwnerId = null;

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

playerCount.addEventListener("change", createPlayerInputs);

playerNames.addEventListener("input", updateDealerOptions);

startGame.addEventListener("click", initializeGame);

// Online-Synchronisierungsstatus aktualisieren

window.addEventListener(

    "match-sync-updated",

    updateOnlineMatchStatus

);

window.addEventListener("storage", event => {

    if (event.key === "kortn-dibbln-match-sync-v1") {

        updateOnlineMatchStatus();

    }

});

// ========================================
// APP STARTEN
// ========================================

createPlayerInputs();

loadGame();
