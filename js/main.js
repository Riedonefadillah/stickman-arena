// Input keyboard
const keys = {};
const tapped = new Set();   // tombol yang baru ditekan (untuk menu, pause, dll)
const touchInputs = {
    p1: { held: blankInput(), tapped: new Set() },
    p2: { held: blankInput(), tapped: new Set() }
};

const BLOCKED_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "];

const loginScreen = document.getElementById("loginScreen");
const gameScreen = document.getElementById("gameScreen");
const loginForm = document.getElementById("loginForm");
const playerNameInput = document.getElementById("playerName");
const opponentField = document.getElementById("opponentField");
const opponentNameInput = document.getElementById("opponentName");
const touchPlayerTwo = document.getElementById("touchPlayerTwo");
const touchPlayerOne = document.getElementById("touchPlayerOne");
const onlineOptions = document.getElementById("onlineOptions");
const onlineError = document.getElementById("onlineError");
const roomCodeField = document.getElementById("roomCodeField");
const roomCodeInput = document.getElementById("roomCode");
const startButton = loginForm.querySelector(".start-button");
const onlineLobby = document.getElementById("onlineLobby");
const lobbyStatus = document.getElementById("lobbyStatus");
const roomCodeDisplay = document.getElementById("roomCodeDisplay");
const roomCodeValue = document.getElementById("roomCodeValue");
const copyRoomCodeButton = document.getElementById("copyRoomCode");
const cancelOnlineButton = document.getElementById("cancelOnline");

function showLoginScreen() {
    loginScreen.hidden = false;
    gameScreen.hidden = true;
    loginForm.hidden = false;
    onlineLobby.hidden = true;
    roomCodeDisplay.hidden = true;
    playerNameInput.focus();
}

function updateLoginOptions() {
    const mode = loginForm.elements.mode.value;
    const isLocalMatch = mode === "pvp";
    const isOnline = mode === "online";
    const isJoining = isOnline && loginForm.elements.onlineAction.value === "join";
    opponentField.hidden = !isLocalMatch;
    opponentNameInput.required = isLocalMatch;
    onlineOptions.hidden = !isOnline;
    roomCodeField.hidden = !isJoining;
    roomCodeInput.required = isJoining;
    startButton.textContent = isOnline ? "BUAT / GABUNG ROOM" : "MASUK & MULAI";
    onlineError.hidden = true;
}

loginForm.addEventListener("change", function (event) {
    if (event.target.name === "mode" || event.target.name === "onlineAction") updateLoginOptions();
});

loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    playerNameInput.value = playerNameInput.value.trim();
    const mode = loginForm.elements.mode.value;
    const action = loginForm.elements.onlineAction.value;
    if (mode === "pvp") {
        opponentNameInput.value = opponentNameInput.value.trim();
    }
    if (mode === "online" && action === "join") {
        roomCodeInput.value = roomCodeInput.value.trim().toUpperCase();
    }
    if (!loginForm.reportValidity()) return;

    if (mode === "online") {
        loginForm.hidden = true;
        onlineLobby.hidden = false;
        roomCodeDisplay.hidden = true;
        lobbyStatus.textContent = action === "create" ? "Menghubungkan dan membuat room..." : "Menghubungkan dan mencari room...";
        Online.connect(action, playerNameInput.value.slice(0, 16), roomCodeInput.value);
        return;
    }

    player1.name = playerNameInput.value.slice(0, 16);
    if (mode === "pvp") player2.name = opponentNameInput.value.slice(0, 16);

    releaseAllKeys();
    touchPlayerOne.hidden = false;
    touchPlayerTwo.hidden = mode !== "pvp";
    loginScreen.hidden = true;
    gameScreen.hidden = false;
    startMatch(mode);
});

function sendOnlineInput() {
    if (game.mode !== "online" || game.state === "login" || Online.playerIndex === null) return;
    const localPlayer = Online.playerIndex === 0 ? player1 : player2;
    Online.sendInput(humanInput(localPlayer));
    Object.values(localPlayer.controls).forEach(function (key) {
        tapped.delete(key);
    });
    touchInputs[localPlayer.touchId].tapped.clear();
}

function showOnlineLogin(message) {
    Online.leave();
    if (game.state !== "login") goToMenu();
    loginForm.hidden = false;
    onlineLobby.hidden = true;
    roomCodeDisplay.hidden = true;
    onlineError.textContent = message || "";
    onlineError.hidden = !message;
    loginScreen.hidden = false;
    gameScreen.hidden = true;
    game.mode = "cpu0";
    touchPlayerOne.hidden = false;
    touchPlayerTwo.hidden = true;
}

Online.onEvent = function (type, data) {
    if (type === "created") {
        lobbyStatus.textContent = "Room siap. Kirim kode ini ke temanmu:";
        roomCodeValue.textContent = data.code;
        roomCodeDisplay.hidden = false;
    } else if (type === "joined") {
        lobbyStatus.textContent = "Berhasil bergabung. Menunggu pemain lain...";
        roomCodeValue.textContent = data.code;
        roomCodeDisplay.hidden = false;
    } else if (type === "ready") {
        player1.name = data.names[0];
        player2.name = data.names[1];
        touchPlayerOne.hidden = data.playerIndex !== 0;
        touchPlayerTwo.hidden = data.playerIndex !== 1;
        onlineLobby.hidden = true;
        loginScreen.hidden = true;
        gameScreen.hidden = false;
        startMatch("online");
    } else if (type === "error") {
        showOnlineLogin(data.message || "Terjadi masalah saat menghubungkan ke room.");
    } else if (type === "peer-left") {
        showOnlineLogin("Pemain lain keluar. Buat atau gabung room untuk bermain lagi.");
    } else if (type === "closed" && game.mode === "online") {
        showOnlineLogin("Koneksi ke server terputus. Coba lagi.");
    } else if (type === "paused") {
        game.paused = data.paused;
    }
};

cancelOnlineButton.addEventListener("click", function () {
    showOnlineLogin();
});

copyRoomCodeButton.addEventListener("click", async function () {
    try {
        await navigator.clipboard.writeText(roomCodeValue.textContent);
        copyRoomCodeButton.textContent = "TERSALIN";
    } catch (error) {
        lobbyStatus.textContent = "Salin kode room secara manual untuk membagikannya.";
    }
});

document.querySelectorAll("[data-touch-player]").forEach(function (button) {
    const playerId = button.dataset.touchPlayer;
    const action = button.dataset.touchAction;
    const touch = touchInputs[playerId];
    const isHold = button.hasAttribute("data-touch-hold");

    button.addEventListener("pointerdown", function (event) {
        event.preventDefault();
        Sound.init();
        if (isHold) touch.held[action] = true;
        else touch.tapped.add(action);
        if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
        sendOnlineInput();
    });

    function release() {
        if (isHold) touch.held[action] = false;
        sendOnlineInput();
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
});

function normalizeKey(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
}

function consumeTap(k) {
    return tapped.delete(k);
}

window.addEventListener("keydown", function (event) {

    Sound.init();

    const key = normalizeKey(event);

    if (loginScreen.hidden && BLOCKED_KEYS.includes(key)) event.preventDefault();

    if (!event.repeat) tapped.add(key);
    keys[key] = true;
    sendOnlineInput();
});

window.addEventListener("keyup", function (event) {
    keys[normalizeKey(event)] = false;
    sendOnlineInput();
});

// Hindari tombol "nyangkut" saat jendela kehilangan fokus
function releaseAllKeys() {
    for (const k in keys) keys[k] = false;
    tapped.clear();
    Object.keys(touchInputs).forEach(function (playerId) {
        touchInputs[playerId].held = blankInput();
        touchInputs[playerId].tapped.clear();
    });
    sendOnlineInput();
}

window.addEventListener("blur", releaseAllKeys);

document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
        releaseAllKeys();
        if (game.mode === "online") Online.setPaused(true);
        else if (game.state === "fight") game.paused = true;
    } else if (game.mode === "online") {
        Online.setPaused(false);
    }
});

// Game loop dengan fixed timestep (60 update/detik, apa pun refresh rate monitor)
const STEP = 1000 / 60;
let lastTime = performance.now();
let acc = 0;

function gameLoop(now) {

    const elapsed = Math.min(now - lastTime, 100);
    lastTime = now;

    let n = 0;
    if (game.mode === "online" && game.state !== "login") {
        while (!game.paused && onlineFrames.length > 0 && n < 20) {
            stepGame(onlineFrames.shift());
            tapped.clear();
            n++;
        }
    } else {
        acc += elapsed;
        while (acc >= STEP && n < 5) {
            const bufferingTouchTap = game.state === "fight" && game.hitstop > 0 && !game.paused;
            stepGame();
            tapped.clear();
            if (!bufferingTouchTap) {
                touchInputs.p1.tapped.clear();
                touchInputs.p2.tapped.clear();
            }
            acc -= STEP;
            n++;
        }
    }

    renderGame(now);

    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
