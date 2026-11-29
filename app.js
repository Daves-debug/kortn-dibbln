
// HTML-Elemente holen

const playerCount = document.getElementById("playerCount");
const playerNames = document.getElementById("playerNames");
const startGame = document.getElementById("startGame");
const setup = document.getElementById("setup");
const game = document.getElementById("game");

// Spieleinstellungen

const START_POINTS = 21;

let players = [];
let multiplier = 1;
let round = 1;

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
}

// Neues Spiel starten

function initializeGame() {
    players = [];

    const count = Number(playerCount.value);

    for (let i = 0; i < count; i++) {
        const input = document.getElementById(`player-${i}`);

        players.push({
            name: input.value.trim() || `Spieler ${i + 1}`,
            points: START_POINTS
        });
    }

    round = 1;

    multiplier = 1;

    setup.hidden = true;
    game.hidden = false;

    renderGame();
}

// Spielstand anzeigen

function renderGame() {
    game.innerHTML = `
        <h2>Spielstand</h2>
        <p>Runde ${round}</p>
        <p>Multiplikator: ×${multiplier}</p>
    `;

    players.forEach(player => {
        const card = document.createElement("div");
        card.className = "player-card";

        const name = document.createElement("span");
        name.textContent = player.name;

        const points = document.createElement("strong");
        points.textContent = player.points;

        card.append(name, points);
        game.appendChild(card);
    });
}

// Event Listener

playerCount.addEventListener("change", createPlayerInputs);
startGame.addEventListener("click", initializeGame);

// Beim Öffnen der App ausführen

createPlayerInputs();
