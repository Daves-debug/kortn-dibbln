
// HTML-Elemente holen

const playerCount = document.getElementById("playerCount");
const playerNames = document.getElementById("playerNames");
const startGame = document.getElementById("startGame");
const setup = document.getElementById("setup");
const game = document.getElementById("game");
const firstDealer = document.getElementById("firstDealer");

// Spieleinstellungen

const START_POINTS = 21;

let players = [];
let multiplier = 1;
let round = 1;
let dealerIndex = 0;
let gameOver = false;

let gameMode = "normal";
let mulatschakPlayer = 0;
let mulatschakSuccess = null;

let history = [];

// Namensfelder erstellen

function createPlayerInputs() {
    const count = Number(playerCount.value);

    const previousNames = Array.from(
        playerNames.querySelectorAll("input"),
        input => input.value
    );

    playerNames.innerHTML = "";

    for (let i = 0; i < count; i++) {
        const input = document.createElement("input");

        input.type = "text";
        input.placeholder = `Spieler ${i + 1}`;
        input.id = `player-${i}`;
        input.value = previousNames[i] || "";

        playerNames.appendChild(input);
    }

    updateDealerOptions();
}

// Geberauswahl aktualisieren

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

    if (Number(previousDealer) < inputs.length) {
        firstDealer.value = previousDealer || "0";
    }
}

// Neues Spiel starten

function initializeGame() {
    players = [];

    const count = Number(playerCount.value);

    for (let i = 0; i < count; i++) {
        const input = document.getElementById(`player-${i}`);

        players.push({
            name: input.value.trim() || `Spieler ${i + 1}`,
            points: START_POINTS,
            result: null
        });
    }

    round = 1;
    multiplier = 1;
    dealerIndex = Number(firstDealer.value);
    gameOver = false;

    gameMode = "normal";
    mulatschakPlayer = 0;
    mulatschakSuccess = null;

    history = [];

    setup.hidden = true;
    game.hidden = false;

    renderGame();
}

// Punktestand berechnen

function calculatePoints(points, change) {
    return Math.max(0, points + change * multiplier);
}

// Punkteänderung eines Spielers berechnen

function getChange(index) {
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

// Aktuellen Zustand für Rückgängig speichern

function saveState() {
    history.push({
        players: players.map(player => ({ ...player })),
        multiplier,
        round,
        dealerIndex,
        gameOver,
        gameMode,
        mulatschakPlayer,
        mulatschakSuccess
    });
}

// Letzte Aktion rückgängig machen

function undo() {
    if (history.length === 0) {
        return;
    }

    const previous = history.pop();

    players = previous.players;
    multiplier = previous.multiplier;
    round = previous.round;
    dealerIndex = previous.dealerIndex;
    gameOver = previous.gameOver;
    gameMode = previous.gameMode;
    mulatschakPlayer = previous.mulatschakPlayer;
    mulatschakSuccess = previous.mulatschakSuccess;

    renderGame();
}

// Prüfen, ob alle Ergebnisse eingetragen sind

function roundIsReady() {
    if (gameMode === "mulatschak") {
        return mulatschakSuccess !== null;
    }

    return players.every(player => player.result !== null);
}

// Runde abschließen

function finishRound() {
    if (gameOver || !roundIsReady()) {
        return;
    }

    saveState();

    // Punkte für alle Spieler berechnen

    players.forEach((player, index) => {
        player.points = calculatePoints(
            player.points,
            getChange(index)
        );
    });

    // Gewinner überprüfen

    gameOver = players.some(player => player.points === 0);

    // Rundenergebnisse zurücksetzen

    players.forEach(player => {
        player.result = null;
    });

    gameMode = "normal";
    mulatschakSuccess = null;

    if (!gameOver) {
        // Nächster Geber im Uhrzeigersinn

        dealerIndex = (dealerIndex + 1) % players.length;

        // Nächste Runde

        round++;

        // Automatischer Multiplikator

        multiplier = players.every(player => player.points > 20)
            ? 2 : 1;
    }

    renderGame();
}

// Ergebnisbutton erstellen

function createResultButton(player, label, value) {
    const button = document.createElement("button");

    button.className = "result-button";

    const change = value * multiplier;
    const sign = change > 0 ? "+" : "";

    button.textContent = `${label} (${sign}${change})`;

    if (player.result === value) {
        button.classList.add("selected");
    }

    button.addEventListener("click", () => {
        player.result = player.result === value
            ? null : value;

        renderGame();
    });

    return button;
}

// Spielstand anzeigen

function renderGame() {
    game.innerHTML = `
        <h2>Spielstand</h2>

        <p>Runde ${round}</p>

        <div class="multiplier-controls">
            <button id="decreaseMultiplier">÷2</button>
            <strong>×${multiplier}</strong>
            <button id="increaseMultiplier">×2</button>
        </div>

        <div class="game-mode">
            <button id="normalMode">Normal</button>
            <button id="mulatschakMode">Mulatschak</button>
        </div>

        <div id="mulatschakOptions"></div>
        <div id="scoreboard"></div>
        <div id="gameActions"></div>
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

    // Spielmodus auswählen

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
        gameMode = "normal";
        renderGame();
    });

    mulatschakButton.addEventListener("click", () => {
        gameMode = "mulatschak";
        mulatschakSuccess = null;
        renderGame();
    });

    // Mulatschak-Einstellungen anzeigen

    if (gameMode === "mulatschak" && !gameOver) {
        renderMulatschakOptions();
    }

    // Spieler anzeigen

    players.forEach((player, index) => {
        const card = document.createElement("div");
        card.className = "player-card";

        const header = document.createElement("div");
        header.className = "player-header";

        const name = document.createElement("span");
        name.textContent = player.name;

        // Geber markieren

        if (index === dealerIndex && !gameOver) {
            card.classList.add("dealer");
            name.textContent = "➜ " + player.name;
        }

        // Aktueller Punktestand

        const points = document.createElement("strong");
        points.textContent = player.points;

        // Zusätzliche Strafpunkte

        const penaltyButton = document.createElement("button");

        penaltyButton.className = "penalty-button";
        penaltyButton.textContent = `+${multiplier}`;
        penaltyButton.disabled = gameOver;

        penaltyButton.addEventListener("click", () => {
            saveState();
            player.points += multiplier;
            renderGame();
        });

        header.append(name, points, penaltyButton);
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

            // Stichbuttons

            const tricks = document.createElement("div");
            tricks.className = "trick-buttons";

            for (let i = 1; i <= 5; i++) {
                tricks.appendChild(
                    createResultButton(player, `${i}`, -i)
                );
            }

            card.appendChild(tricks);
        }

        // Vorschau des neuen Punktestands

        const hasResult = gameMode === "normal"
            ? player.result !== null
            : mulatschakSuccess !== null;

        if (hasResult && !gameOver) {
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

        // Gewinner markieren

        if (gameOver && player.points === 0) {
            card.classList.add("winner");
        }

        scoreboard.appendChild(card);
    });

    // Runde abschließen oder Gewinner anzeigen

    if (!gameOver) {
        const finishButton = document.createElement("button");

        finishButton.textContent = "Runde abschließen";
        finishButton.disabled = !roundIsReady();

        finishButton.addEventListener("click", finishRound);

        gameActions.appendChild(finishButton);
    } else {
        const winners = players
            .filter(player => player.points === 0)
            .map(player => player.name);

        const message = document.createElement("div");
        message.className = "winner-message";

        message.textContent =
            `🏆 ${winners.join(" & ")} ${
                winners.length === 1 ? "gewinnt!" : "gewinnen!"
            }`;

        gameActions.appendChild(message);
    }

    // Rückgängig-Button

    const undoButton = document.createElement("button");

    undoButton.textContent = "↶ Rückgängig";
    undoButton.className = "secondary-button";
    undoButton.disabled = history.length === 0;

    undoButton.addEventListener("click", undo);

    gameActions.appendChild(undoButton);

    // Neues Spiel

    if (gameOver) {
        const restartButton = document.createElement("button");

        restartButton.textContent = "Neues Spiel";

        restartButton.addEventListener("click", () => {
            game.hidden = true;
            setup.hidden = false;
        });

        gameActions.appendChild(restartButton);
    }
}

// Mulatschak-Einstellungen

function renderMulatschakOptions() {
    const container = document.getElementById("mulatschakOptions");

    const label = document.createElement("label");
    label.textContent = "Wer spielt Mulatschak?";

    const select = document.createElement("select");

    players.forEach((player, index) => {
        const option = document.createElement("option");

        option.value = index;
        option.textContent = player.name;

        select.appendChild(option);
    });

    select.value = String(mulatschakPlayer);

    select.addEventListener("change", () => {
        mulatschakPlayer = Number(select.value);
        renderGame();
    });

    const successButton = document.createElement("button");
    successButton.textContent = "Geschafft";

    const failedButton = document.createElement("button");
    failedButton.textContent = "Verloren";

    if (mulatschakSuccess === true) {
        successButton.classList.add("selected");
    }

    if (mulatschakSuccess === false) {
        failedButton.classList.add("selected");
    }

    successButton.addEventListener("click", () => {
        mulatschakSuccess = true;
        renderGame();
    });

    failedButton.addEventListener("click", () => {
        mulatschakSuccess = false;
        renderGame();
    });

    const buttons = document.createElement("div");
    buttons.className = "game-mode";

    buttons.append(successButton, failedButton);

    container.append(label, select, buttons);
}

// Event Listener

playerCount.addEventListener("change", createPlayerInputs);
playerNames.addEventListener("input", updateDealerOptions);
startGame.addEventListener("click", initializeGame);

// Beim Öffnen der App ausführen

createPlayerInputs();
