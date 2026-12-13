const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = 1280;
const H = 720;
canvas.width = W;
canvas.height = H;

const ROUND_TIME = 60 * 60;   // 60 detik
const WINS_NEEDED = 2;        // best of 3

// Player 1 & 2
const player1 = createPlayer({
    name: "PLAYER 1", color: "#f2f5ff", accent: "#4dd8ff",
    x: 380, facing: 1,
    touchId: "p1",
    controls: { left: "a", right: "d", jump: "w", punch: "j", kick: "k", special: "u", block: "s" }
});

const player2 = createPlayer({
    name: "PLAYER 2", color: "#ff6b70", accent: "#ffd24d",
    x: 900, facing: -1,
    touchId: "p2",
    controls: { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", punch: "l", kick: ";", special: "o", block: "ArrowDown" }
});

const game = {
    state: "login",       // login | intro | fight | roundEnd | matchEnd
    mode: "cpu0",         // cpu0 | cpu1 | pvp
    round: 1,
    timer: 0,
    timeLeft: ROUND_TIME,
    hitstop: 0,
    frame: 0,
    paused: false,
    banner: null,
    roundWinner: null,
    matchWinner: null
};

// ===== Latar belakang (digambar sekali ke canvas tersembunyi) =====

const FLOOR_Y = 575;
const bg = document.createElement("canvas");
bg.width = W;
bg.height = H;

const stars = [];

function rng(seed) {
    return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function buildBackground() {

    const g = bg.getContext("2d");
    const rand = rng(7);

    // Langit
    const sky = g.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, "#080b1a");
    sky.addColorStop(0.55, "#221a4a");
    sky.addColorStop(1, "#6a2d6b");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // Bintang
    for (let i = 0; i < 70; i++) {
        stars.push({
            x: rand() * W, y: rand() * 300,
            r: 0.6 + rand() * 1.4, ph: rand() * 6.28
        });
    }

    // Bulan + cahaya
    const mx = 990, my = 150;
    const glow = g.createRadialGradient(mx, my, 20, mx, my, 220);
    glow.addColorStop(0, "rgba(255, 230, 200, 0.35)");
    glow.addColorStop(1, "rgba(255, 230, 200, 0)");
    g.fillStyle = glow;
    g.fillRect(mx - 230, my - 230, 460, 460);

    g.fillStyle = "#fff1dd";
    g.beginPath();
    g.arc(mx, my, 52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(200, 170, 150, 0.35)";
    [[-14, -10, 12], [16, 12, 9], [8, -22, 6]].forEach(c => {
        g.beginPath();
        g.arc(mx + c[0], my + c[1], c[2], 0, Math.PI * 2);
        g.fill();
    });

    // Siluet kota (2 lapis)
    function skyline(color, minH, maxH, minW, maxW, lit) {
        let x = -20;
        while (x < W) {
            const w = minW + rand() * (maxW - minW);
            const h = minH + rand() * (maxH - minH);
            g.fillStyle = color;
            g.fillRect(x, FLOOR_Y - h, w, h + 2);

            if (rand() < 0.35) {
                g.fillRect(x + w * 0.45, FLOOR_Y - h - 26, 4, 28);
            }

            if (lit) {
                for (let wy = FLOOR_Y - h + 12; wy < FLOOR_Y - 14; wy += 16) {
                    for (let wx = x + 8; wx < x + w - 10; wx += 14) {
                        if (rand() < 0.28) {
                            g.fillStyle = rand() < 0.5 ? "rgba(255, 214, 120, 0.8)" : "rgba(120, 220, 255, 0.7)";
                            g.fillRect(wx, wy, 6, 8);
                        }
                    }
                }
            }
            x += w + 2 + rand() * 6;
        }
    }

    skyline("#2a2150", 90, 230, 50, 100, false);
    skyline("#141228", 60, 170, 60, 120, true);

    // Lantai
    const floor = g.createLinearGradient(0, FLOOR_Y, 0, H);
    floor.addColorStop(0, "#232844");
    floor.addColorStop(1, "#0a0c18");
    g.fillStyle = floor;
    g.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    // Garis perspektif
    g.save();
    g.beginPath();
    g.rect(0, FLOOR_Y, W, H - FLOOR_Y);
    g.clip();
    g.strokeStyle = "rgba(130, 150, 255, 0.16)";
    g.lineWidth = 2;
    for (let i = -14; i <= 14; i++) {
        g.beginPath();
        g.moveTo(W / 2 + i * 26, FLOOR_Y);
        g.lineTo(W / 2 + i * 150, H);
        g.stroke();
    }
    for (let k = 1; k <= 6; k++) {
        const y = FLOOR_Y + 145 * Math.pow(k / 6, 1.8);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
    }
    g.restore();

    // Garis neon tepi lantai
    g.save();
    g.shadowColor = "#7a8cff";
    g.shadowBlur = 18;
    g.strokeStyle = "#8a9bff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, FLOOR_Y);
    g.lineTo(W, FLOOR_Y);
    g.stroke();
    g.restore();
}

buildBackground();

function drawBackground(time) {

    ctx.drawImage(bg, 0, 0);

    // Bintang berkedip
    ctx.fillStyle = "#ffffff";
    stars.forEach(s => {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.0015 + s.ph));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Lampu sorot yang bergoyang
    [[160, 1], [1120, -1]].forEach(([bx, side]) => {
        const sway = Math.sin(time * 0.0007 * side + bx) * 90;
        const tx = bx + side * 200 + sway;
        const grad = ctx.createLinearGradient(bx, 0, tx, FLOOR_Y);
        grad.addColorStop(0, "rgba(160, 190, 255, 0.16)");
        grad.addColorStop(1, "rgba(160, 190, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx - 10, 0);
        ctx.lineTo(bx + 10, 0);
        ctx.lineTo(tx + 120, FLOOR_Y);
        ctx.lineTo(tx - 120, FLOOR_Y);
        ctx.closePath();
        ctx.fill();
    });
}

// ===== Alur permainan =====

function startMatch(mode) {

    game.mode = mode;
    game.round = 1;
    game.matchWinner = null;

    player1.wins = 0;
    player2.wins = 0;
    game.paused = false;

    if (mode === "pvp" || mode === "online") {
        player2.ai = null;
    } else {
        player2.ai = createAI(mode === "cpu1" ? 1 : 0);
        player2.name = "CPU";
    }

    startRound();
}

function startRound() {

    resetPlayer(player1, 380, 1);
    resetPlayer(player2, 900, -1);

    game.state = "intro";
    game.timer = 0;
    game.timeLeft = ROUND_TIME;
    game.hitstop = 0;
    game.roundWinner = null;
    game.banner = null;

    FX.clear();
}

function goToMenu() {
    resetPlayer(player1, 380, 1);
    resetPlayer(player2, 900, -1);
    player1.wins = 0;
    player2.wins = 0;
    game.paused = false;
    game.state = "login";
    game.mode = "cpu0";
    game.banner = null;
    FX.clear();
    showLoginScreen();
}

function showBanner(text, color, dur) {
    game.banner = { text: text, color: color || "#ffffff", t: 0, dur: dur || 60 };
}

function readInput(p, foe, allowInput, onlineInputs) {
    if (!allowInput) {
        p.input = blankInput();
    } else if (game.mode === "online" && onlineInputs) {
        const remoteInput = onlineInputs[p.touchId];
        p.input = Object.assign(blankInput(), remoteInput.held);
        remoteInput.pressed.forEach(action => { p.input[action] = true; });
    } else if (p.ai) {
        p.input = aiThink(p, foe);
    } else {
        p.input = humanInput(p);
    }
}

// Satu langkah simulasi karakter
function simulate(allowInput, onlineInputs) {

    if (game.hitstop > 0) {
        game.hitstop--;
        return false;
    }

    readInput(player1, player2, allowInput, onlineInputs);
    readInput(player2, player1, allowInput, onlineInputs);

    updatePlayer(player1, player2);
    updatePlayer(player2, player1);

    separatePlayers(player1, player2);
    updateFacing(player1, player2);

    if (allowInput) resolveCombat(player1, player2);

    return true;
}

function endRound(winner, text) {

    game.state = "roundEnd";
    game.timer = 0;
    game.roundWinner = winner;

    [player1, player2].forEach(p => {
        if (p.health <= 0) {
            p.ko = true;
            p.koTimer = 0;
            p.attack = null;
            p.vy = -6;
            p.grounded = false;
            p.vx = -p.facing * 5;
        }
    });

    if (winner && !winner.ko) winner.cheer = true;

    if (text === "K.O.") {
        FX.flash = 0.9;
        FX.addShake(16);
        Sound.play("ko");
    } else {
        Sound.play("tick");
    }

    showBanner(text, "#ffdf5a", 150);
}

function finishRound() {

    if (game.roundWinner) game.roundWinner.wins++;

    if (player1.wins >= WINS_NEEDED || player2.wins >= WINS_NEEDED) {
        game.state = "matchEnd";
        game.matchWinner = player1.wins >= WINS_NEEDED ? player1 : player2;
        game.timer = 0;
        game.matchWinner.cheer = true;
        Sound.play("win");
        return;
    }

    game.round++;
    startRound();
}

// Dipanggil 60x per detik
function stepGame(onlineFrame) {

    game.frame++;

    if (game.mode === "online" && consumeTap("Escape") && game.state !== "login") {
        Online.leave();
        goToMenu();
        return;
    }

    if (game.mode !== "online" && game.state !== "login" && game.state !== "menu" && consumeTap("p") && game.state !== "matchEnd") {
        game.paused = !game.paused;
    }

    if (game.state !== "login" && consumeTap("m")) {
        const m = Sound.toggle();
        FX.text(W / 2, 690, m ? "SUARA MATI" : "SUARA NYALA", "#cfd6ff", 20);
    }

    if (game.paused) return;

    FX.update();

    if (game.banner && ++game.banner.t > game.banner.dur) game.banner = null;

    switch (game.state) {

        case "login":
            break;

        case "menu":
            break;

        case "intro":
            game.timer++;
            simulate(false);

            if (game.timer === 1) { showBanner("ROUND " + game.round, "#ffffff", 70); Sound.play("tick"); }
            if (game.timer === 75) {
                game.state = "fight";
                game.timer = 0;
                showBanner("FIGHT!", "#ff5a5f", 45);
                Sound.play("fight");
            }
            break;

        case "fight":
            if (simulate(true, onlineFrame && onlineFrame.inputs)) {

                game.timeLeft--;

                const d1 = player1.health <= 0;
                const d2 = player2.health <= 0;

                if (d1 || d2) {
                    endRound(d1 && d2 ? null : (d1 ? player2 : player1), "K.O.");
                } else if (game.timeLeft <= 0) {
                    let w = null;
                    if (player1.health > player2.health) w = player1;
                    else if (player2.health > player1.health) w = player2;
                    endRound(w, "TIME!");
                }
            }
            break;

        case "roundEnd":
            game.timer++;
            // Slow motion saat KO
            if (game.timer > 90 || game.frame % 3 === 0) simulate(false);
            if (game.timer >= 220) finishRound();
            break;

        case "matchEnd":
            game.timer++;
            simulate(false);
            if (game.timer > 30) {
                if (game.mode !== "online" && consumeTap("Enter")) startMatch(game.mode);
                else if (consumeTap("Escape")) goToMenu();
            }
            break;
    }
}

// Menggambar satu frame
function renderGame(time) {

    drawBackground(time);

    ctx.save();
    if (FX.shake > 0) {
        ctx.translate((Math.random() - 0.5) * FX.shake * 2, (Math.random() - 0.5) * FX.shake * 2);
    }

    // Yang sedang menyerang digambar di depan
    const order = isActive(player2) || player2.attack ? [player1, player2] : [player2, player1];
    order.forEach(p => drawStickman(ctx, p, time));

    FX.draw(ctx);
    ctx.restore();

    drawHUD(ctx, time);

    if (FX.flash > 0) {
        ctx.fillStyle = "rgba(255,255,255," + FX.flash * 0.8 + ")";
        ctx.fillRect(0, 0, W, H);
    }
}
