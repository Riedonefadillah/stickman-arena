// HUD: health bar, timer, banner, menu, layar menang

const FONT = "'Arial Black', Impact, 'Trebuchet MS', sans-serif";

function barPath(ctx, x, y, w, h, s, mirror) {
    ctx.beginPath();
    if (!mirror) {
        ctx.moveTo(x + s, y); ctx.lineTo(x + w + s, y);
        ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h);
    } else {
        ctx.moveTo(x, y); ctx.lineTo(x + w, y);
        ctx.lineTo(x + w + s, y + h); ctx.lineTo(x + s, y + h);
    }
    ctx.closePath();
}

function drawBar(ctx, p, x, y, w, h, mirror, time) {

    const s = 18;
    const full = w + s;
    const frac = Math.max(0, p.health / p.maxHealth);
    const ghost = Math.max(0, p.ghost / p.maxHealth);

    ctx.save();
    barPath(ctx, x, y, w, h, s, mirror);
    ctx.fillStyle = "rgba(10, 12, 24, 0.85)";
    ctx.fill();
    ctx.clip();

    function fill(f, color) {
        ctx.fillStyle = color;
        if (!mirror) ctx.fillRect(x, y, full * f, h);
        else ctx.fillRect(x + full * (1 - f), y, full * f, h);
    }

    fill(ghost, "#e8a23c");

    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, p.color);
    grad.addColorStop(1, p.accent);
    fill(frac, grad);

    if (frac > 0 && frac < 0.3) {
        fill(frac, "rgba(255, 40, 40," + (0.25 + 0.25 * Math.sin(time * 0.015)) + ")");
    }

    // Kilau
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x, y, full, h * 0.38);
    ctx.restore();

    ctx.save();
    barPath(ctx, x, y, w, h, s, mirror);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(220, 228, 255, 0.85)";
    ctx.stroke();
    ctx.restore();
}

function drawPips(ctx, p, x, y, dir) {
    for (let i = 0; i < WINS_NEEDED; i++) {
        ctx.beginPath();
        ctx.arc(x + dir * i * 26, y, 8, 0, Math.PI * 2);
        if (i < p.wins) {
            ctx.fillStyle = "#ffdf5a";
            ctx.shadowColor = "#ffdf5a";
            ctx.shadowBlur = 10;
            ctx.fill();
            ctx.shadowBlur = 0;
        } else {
            ctx.strokeStyle = "rgba(220,228,255,0.6)";
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

function drawSpecialMeter(ctx, p, x, y, w, mirror) {
    const fillWidth = w * Math.max(0, Math.min(1, p.specialMeter / 100));
    const ready = p.specialMeter >= 100;
    ctx.save();
    ctx.textAlign = mirror ? "right" : "left";
    ctx.font = "700 12px " + FONT;
    ctx.fillStyle = ready ? p.accent : "#c3c9ea";
    ctx.fillText(ready ? "SPECIAL READY" : "SPECIAL", mirror ? x + w : x, y);

    ctx.beginPath();
    ctx.roundRect(x, y + 5, w, 10, 5);
    ctx.fillStyle = "rgba(10, 12, 24, 0.9)";
    ctx.fill();
    ctx.clip();

    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, "#4dd8ff");
    grad.addColorStop(0.55, p.accent);
    grad.addColorStop(1, "#ffdf5a");
    ctx.fillStyle = grad;
    if (mirror) ctx.fillRect(x + w - fillWidth, y + 5, fillWidth, 10);
    else ctx.fillRect(x, y + 5, fillWidth, 10);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y + 5, w, 10, 5);
    ctx.strokeStyle = ready ? p.accent : "rgba(220,228,255,0.65)";
    ctx.lineWidth = ready ? 2 : 1;
    ctx.shadowColor = ready ? p.accent : "transparent";
    ctx.shadowBlur = ready ? 12 : 0;
    ctx.stroke();
    ctx.restore();
}

function outlinedText(ctx, str, x, y, fill, stroke, lw) {
    ctx.lineJoin = "round";
    ctx.lineWidth = lw || 6;
    ctx.strokeStyle = stroke || "rgba(0,0,0,0.75)";
    ctx.strokeText(str, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(str, x, y);
}

function drawHUD(ctx, time) {

    if (game.state === "login") return;

    if (game.state === "menu") {
        drawMenu(ctx, time);
        drawFooter(ctx);
        return;
    }

    const barW = 470, barH = 30, y = 50;

    // Bar kesehatan
    drawBar(ctx, player1, 50, y, barW, barH, false, time);
    drawBar(ctx, player2, W - 50 - barW - 18, y, barW, barH, true, time);

    // Nama
    ctx.font = "900 22px " + FONT;
    ctx.textAlign = "left";
    outlinedText(ctx, player1.name, 70, y - 10, "#ffffff", "rgba(0,0,0,0.8)", 5);
    ctx.textAlign = "right";
    outlinedText(ctx, player2.name, W - 70, y - 10, "#ffffff", "rgba(0,0,0,0.8)", 5);

    // Pip kemenangan
    drawPips(ctx, player1, 68, y + barH + 22, 1);
    drawPips(ctx, player2, W - 68, y + barH + 22, -1);
    drawSpecialMeter(ctx, player1, 50, 132, 250, false);
    drawSpecialMeter(ctx, player2, W - 300, 132, 250, true);

    // Timer
    const secs = Math.max(0, Math.ceil(game.timeLeft / 60));
    const low = secs <= 10 && game.state === "fight";

    ctx.save();
    ctx.fillStyle = "rgba(10, 12, 24, 0.9)";
    ctx.strokeStyle = low ? "#ff5a5f" : "rgba(220,228,255,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 46, y - 12, 92, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.font = "900 40px " + FONT;
    ctx.fillStyle = low && Math.floor(time / 250) % 2 ? "#ff5a5f" : "#ffffff";
    ctx.fillText(String(secs), W / 2, y + 34);

    ctx.font = "700 13px " + FONT;
    ctx.fillStyle = "#9aa6d8";
    ctx.fillText("ROUND " + game.round, W / 2, y + 64);

    // Combo
    [player1, player2].forEach((p, i) => {
        if (p.combo >= 2 && p.comboTimer > 0) {
            const pop = 1 + 0.35 * Math.max(0, (p.comboTimer - 80) / 10);
            ctx.save();
            ctx.translate(i === 0 ? 70 : W - 70, 190);
            ctx.scale(pop, pop);
            ctx.textAlign = i === 0 ? "left" : "right";
            ctx.font = "900 34px " + FONT;
            outlinedText(ctx, p.combo + " HIT COMBO!", 0, 0, "#ffdf5a", "rgba(0,0,0,0.8)", 6);
            ctx.restore();
        }
    });

    drawBanner(ctx);
    drawFooter(ctx);

    if (game.paused) {
        ctx.fillStyle = "rgba(5, 7, 16, 0.65)";
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center";
        ctx.font = "900 70px " + FONT;
        outlinedText(ctx, game.mode === "online" ? "MENJEDA" : "PAUSE", W / 2, 340, "#ffffff", "#000", 8);
        ctx.font = "700 22px " + FONT;
        ctx.fillStyle = "#cfd6ff";
        ctx.fillText(game.mode === "online" ? "Menunggu kedua pemain siap" : "Tekan P untuk lanjut", W / 2, 385);
    }

    if (game.state === "matchEnd") drawMatchEnd(ctx, time);
}

function drawFooter(ctx) {
    ctx.textAlign = "center";
    ctx.font = "700 15px Arial, sans-serif";
    ctx.fillStyle = "rgba(190, 200, 240, 0.65)";
    const controls = game.mode === "online"
        ? "ESC = keluar room   |   M = " + (Sound.isMuted() ? "nyalakan" : "matikan") + " suara"
        : "P = pause   |   M = " + (Sound.isMuted() ? "nyalakan" : "matikan") + " suara";
    ctx.fillText(controls, W / 2, 700);
}

function drawBanner(ctx) {

    const b = game.banner;
    if (!b) return;

    const pop = 1 + 0.6 * Math.max(0, 1 - b.t / 9);
    const alpha = Math.min(1, (b.dur - b.t) / 12);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(W / 2, 330);
    ctx.scale(pop, pop);
    ctx.textAlign = "center";
    ctx.font = "900 96px " + FONT;
    outlinedText(ctx, b.text, 0, 0, b.color, "rgba(0,0,0,0.85)", 12);

    if (b.text === "K.O." || b.text === "TIME!") {
        ctx.font = "700 26px " + FONT;
        let sub = "SERI";
        if (game.roundWinner) sub = game.roundWinner.name + " MENANG RONDE INI";
        outlinedText(ctx, sub, 0, 56, "#ffffff", "rgba(0,0,0,0.85)", 6);
    }

    ctx.restore();
}

function drawMenu(ctx, time) {

    ctx.fillStyle = "rgba(6, 8, 20, 0.55)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";

    // Judul
    ctx.save();
    ctx.shadowColor = "#6a7cff";
    ctx.shadowBlur = 30;
    ctx.font = "900 92px " + FONT;
    const tg = ctx.createLinearGradient(0, 110, 0, 190);
    tg.addColorStop(0, "#ffffff");
    tg.addColorStop(1, "#8aa0ff");
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(5,6,18,0.9)";
    ctx.strokeText("STICKMAN ARENA", W / 2, 180);
    ctx.fillStyle = tg;
    ctx.fillText("STICKMAN ARENA", W / 2, 180);
    ctx.restore();

    ctx.font = "700 22px " + FONT;
    ctx.fillStyle = "#b8c4ff";
    ctx.fillText("2D FIGHTING GAME  -  BEST OF 3", W / 2, 222);

    // Pilihan
    const items = [
        ["1", "1 PEMAIN  -  CPU MUDAH"],
        ["2", "1 PEMAIN  -  CPU SULIT"],
        ["3", "2 PEMAIN  -  LOKAL"]
    ];

    items.forEach((it, i) => {
        const y = 290 + i * 58;
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.004 + i);
        ctx.fillStyle = "rgba(12, 15, 34, 0.85)";
        ctx.strokeStyle = "rgba(138, 160, 255," + (0.45 + 0.3 * pulse) + ")";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 230, y - 32, 460, 46, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.font = "900 22px " + FONT;
        ctx.fillStyle = "#ffdf5a";
        ctx.fillText("[" + it[0] + "]", W / 2 - 212, y);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(it[1], W / 2 - 150, y);
    });

    ctx.fillStyle = "rgba(6, 8, 20, 0.8)";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 230, 468, 460, 44, 10);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.font = "700 20px " + FONT;
    ctx.fillStyle = "rgba(255,255,255," + (0.6 + 0.4 * Math.sin(time * 0.006)) + ")";
    ctx.fillText("TEKAN 1, 2, ATAU 3 UNTUK MULAI", W / 2, 497);
}

function drawMatchEnd(ctx, time) {

    ctx.fillStyle = "rgba(5, 7, 16, 0.6)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.save();
    ctx.shadowColor = game.matchWinner.accent;
    ctx.shadowBlur = 28;
    ctx.font = "900 78px " + FONT;
    outlinedText(ctx, game.matchWinner.name + " MENANG!", W / 2, 300, "#ffdf5a", "rgba(0,0,0,0.85)", 10);
    ctx.restore();

    ctx.font = "700 24px " + FONT;
    ctx.fillStyle = "#e8ecff";
    ctx.fillText(player1.wins + "  -  " + player2.wins, W / 2, 350);

    if (game.timer > 30) {
        ctx.font = "700 22px " + FONT;
        ctx.fillStyle = "rgba(255,255,255," + (0.6 + 0.4 * Math.sin(time * 0.006)) + ")";
        ctx.fillText(game.mode === "online" ? "ESC = KELUAR ROOM" : "ENTER = MAIN LAGI   |   ESC = MENU", W / 2, 420);
    }
}
