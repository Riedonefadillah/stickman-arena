// ===== Konstanta dunia =====
const GROUND_Y = 640;
const GRAVITY = 0.75;
const MOVE_SPEED = 5.2;
const JUMP_POWER = -18;
const ARENA_L = 45;
const ARENA_R = 1235;
const BODY_HALF = 28;
const HURT_H = 190;
const S = 1.25; // skala gambar stickman

function blankInput() {
    return { left: false, right: false, jump: false, punch: false, kick: false, special: false, block: false };
}

// Membuat objek karakter
function createPlayer(cfg) {
    const p = {
        name: cfg.name,
        color: cfg.color,
        accent: cfg.accent,
        controls: cfg.controls,
        touchId: cfg.touchId,
        ai: null,
        wins: 0
    };
    resetPlayer(p, cfg.x, cfg.facing);
    return p;
}

function resetPlayer(p, x, facing) {
    Object.assign(p, {
        x: x, y: GROUND_Y, vx: 0, vy: 0,
        facing: facing,
        grounded: true,
        moving: false,
        anim: 0,

        maxHealth: 100,
        health: 100,
        ghost: 100,
        ghostDelay: 0,
        specialMeter: 0,

        attack: null,        // {type, frame, hit}
        hitstun: 0,
        blockstun: 0,
        blocking: false,
        ko: false,
        koTimer: 0,
        flash: 0,
        cheer: false,

        combo: 0,
        comboTimer: 0,

        trail: [],
        punchBuf: 0,
        kickBuf: 0,
        input: blankInput(),
        prev: blankInput()
    });
    if (p.ai) p.ai.timer = 0;
}

// Membaca keyboard untuk pemain manusia
function humanInput(p) {
    const c = p.controls;
    const touch = touchInputs[p.touchId];
    // tapped = ketukan super cepat (tekan & lepas dalam 1 frame) tetap terbaca
    const down = (key, action) => !!keys[key] || tapped.has(key) || touch.held[action] || touch.tapped.has(action);
    return {
        left: down(c.left, "left"),
        right: down(c.right, "right"),
        jump: down(c.jump, "jump"),
        punch: down(c.punch, "punch"),
        kick: down(c.kick, "kick"),
        special: down(c.special, "special"),
        block: down(c.block, "block")
    };
}

// Memperbarui satu karakter (dipanggil 60x per detik)
function updatePlayer(p, opp) {

    const inp = p.input;
    const pressed = k => inp[k] && !p.prev[k];

    p.moving = false;
    p.blocking = false;

    // Buffer input serangan
    if (pressed("punch")) p.punchBuf = 10; else if (p.punchBuf > 0) p.punchBuf--;
    if (pressed("kick")) p.kickBuf = 10; else if (p.kickBuf > 0) p.kickBuf--;

    if (p.flash > 0) p.flash--;

    if (p.comboTimer > 0 && --p.comboTimer === 0) p.combo = 0;

    if (p.ghostDelay > 0) p.ghostDelay--;
    else if (p.ghost > p.health) p.ghost = Math.max(p.health, p.ghost - 0.4);

    if (p.ko) {

        p.koTimer++;
        p.vx *= 0.9;

    } else if (p.hitstun > 0) {

        p.hitstun--;
        p.vx *= 0.88;

    } else if (p.blockstun > 0) {

        p.blockstun--;
        p.blocking = true;
        p.vx *= 0.85;

    } else {

        const busy = !!p.attack;

        p.blocking = inp.block && p.grounded && !busy;

        // Serangan (punch bisa di-cancel ke kick kalau sudah kena).
        // Input disimpan ~10 frame supaya tekan sedikit lebih awal tetap terbaca.
        if (!p.blocking) {
            if (!busy) {
                if (pressed("special") && p.specialMeter >= 100) startAttack(p, "special");
                else if (p.punchBuf > 0) { p.punchBuf = 0; startAttack(p, "punch"); }
                else if (p.kickBuf > 0) { p.kickBuf = 0; startAttack(p, "kick"); }
            } else if (p.attack.hit && p.attack.type === "punch" && p.kickBuf > 0) {
                p.kickBuf = 0;
                startAttack(p, "kick");
            }
        }

        // Gerak
        const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        let speed = MOVE_SPEED;
        if (p.attack) speed *= p.grounded ? 0.2 : 0.8;
        if (p.blocking) speed *= 0.35;

        if (p.grounded) {
            p.vx = dir * speed;
            if (dir !== 0 && !p.attack) {
                p.moving = true;
                p.anim += (dir === p.facing ? 1 : -1) * 0.22;
                if (!p.blocking && game.frame % 10 === 0) {
                    FX.dust(p.x, p.y, 1, -dir);
                }
            }
        } else {
            p.vx += (dir * MOVE_SPEED - p.vx) * 0.06;
        }

        // Lompat
        if (pressed("jump") && p.grounded && !p.attack && !p.blocking) {
            p.vy = JUMP_POWER;
            p.grounded = false;
            FX.dust(p.x, p.y, 4, 0);
            Sound.play("jump");
        }

        // Progres serangan
        if (p.attack) {
            p.attack.frame++;
            const a = ATTACKS[p.attack.type];
            if (p.attack.frame >= a.startup + a.active + a.recovery) {
                p.attack = null;
            }
        }
    }

    // Fisika
    p.x += p.vx;

    if (!p.grounded) {
        p.vy += GRAVITY;
        p.y += p.vy;

        if (p.y >= GROUND_Y) {
            if (p.vy > 6) {
                FX.dust(p.x, GROUND_Y, 6, 0);
                Sound.play("land");
            }
            p.y = GROUND_Y;
            p.vy = 0;
            p.grounded = true;
        }
    }

    p.x = Math.max(ARENA_L, Math.min(ARENA_R, p.x));

    p.prev = Object.assign({}, inp);
}

// Dua karakter tidak boleh saling menembus
function separatePlayers(a, b) {

    if (a.ko || b.ko) return;
    if (Math.abs(a.y - b.y) > 170) return;

    const minD = BODY_HALF * 2;
    let dx = b.x - a.x;

    if (Math.abs(dx) >= minD) return;

    const s = dx === 0 ? a.facing : Math.sign(dx);
    const push = (minD - Math.abs(dx)) / 2;

    a.x -= s * push;
    b.x += s * push;

    // Kalau salah satu menempel dinding, yang lain yang bergeser
    if (a.x < ARENA_L) { a.x = ARENA_L; b.x = a.x + minD; }
    if (a.x > ARENA_R) { a.x = ARENA_R; b.x = a.x - minD; }
    if (b.x < ARENA_L) { b.x = ARENA_L; a.x = b.x + minD; }
    if (b.x > ARENA_R) { b.x = ARENA_R; a.x = b.x - minD; }
}

// Arah hadap mengikuti lawan (hanya saat bebas)
function updateFacing(a, b) {
    [[a, b], [b, a]].forEach(([p, o]) => {
        if (p.grounded && !p.attack && p.hitstun <= 0 && !p.ko && p.x !== o.x) {
            p.facing = Math.sign(o.x - p.x);
        }
    });
}

// ===== Menggambar =====

function lerp(a, b, t) { return a + (b - a) * t; }

// Inverse kinematics 2 tulang -> posisi siku/lutut
function ik(hx, hy, fx, fy, l1, l2, dir) {
    let dx = fx - hx;
    let dy = fy - hy;
    let d = Math.hypot(dx, dy);
    const maxD = l1 + l2 - 0.5;
    if (d > maxD) {
        fx = hx + dx / d * maxD;
        fy = hy + dy / d * maxD;
        dx = fx - hx;
        dy = fy - hy;
        d = maxD;
    }
    if (d < 0.001) d = 0.001;
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const mx = hx + dx * a / d;
    const my = hy + dy * a / d;
    return {
        k: { x: mx + dir * h * (-dy / d), y: my + dir * h * (dx / d) },
        end: { x: fx, y: fy }
    };
}

// Menentukan pose (koordinat lokal, menghadap +x, kaki di y=0)
function computePose(p, time) {

    const bob = Math.sin(time * 0.004) * 1.6;

    const pose = {
        hip: { x: 0, y: -50 + bob * 0.5 },
        sh: { x: 4, y: -106 + bob },
        head: { x: 7, y: -144 + bob },
        hF: { x: 42, y: -110 + bob },
        hB: { x: 30, y: -102 + bob },
        fF: { x: 24, y: 0 },
        fB: { x: -22, y: 0 },
        strike: null
    };

    if (p.ko) {

        pose.hip = { x: 0, y: -62 };
        pose.sh = { x: -2, y: -112 };
        pose.head = { x: -4, y: -148 };
        pose.hF = { x: 8, y: -54 };
        pose.hB = { x: -14, y: -58 };
        pose.fF = { x: 14, y: 0 };
        pose.fB = { x: -12, y: 0 };

    } else if (p.hitstun > 0) {

        const k = Math.min(1, p.hitstun / 8);
        pose.hip.x = -5 * k;
        pose.sh = { x: -12 * k, y: -104 };
        pose.head = { x: -22 * k, y: -141 };
        pose.hF = { x: 6, y: -88 };
        pose.hB = { x: -16, y: -94 };
        pose.fF = { x: 16, y: 0 };
        pose.fB = { x: -34, y: 0 };

    } else if (p.attack) {

        const a = ATTACKS[p.attack.type];
        const f = p.attack.frame;
        let e;

        if (f < a.startup) e = -0.35 * (f / a.startup);
        else if (f < a.startup + a.active) e = 1;
        else e = 1 - (f - a.startup - a.active) / a.recovery;

        if (p.attack.type === "special") {

            const charge = Math.min(1, f / a.startup);
            const blast = f < a.startup ? 0 : Math.min(1, (f - a.startup) / 3);
            pose.hip = { x: -8 - 7 * blast, y: -48 };
            pose.sh = { x: -4 - 15 * blast, y: -104 };
            pose.head = { x: -9 - 13 * blast, y: -142 };
            pose.hF = { x: 42 + 8 * charge + 20 * blast, y: -104 - 7 * blast };
            pose.hB = { x: 32 + 8 * charge + 18 * blast, y: -91 - 7 * blast };
            pose.fF = { x: 34 + 9 * blast, y: 0 };
            pose.fB = { x: -38 - 5 * blast, y: 0 };
            if (f >= a.startup && f < a.startup + a.active) {
                pose.strike = { x: 230, y: -102 };
            }

        } else if (p.attack.type === "punch") {

            pose.sh = { x: 4 + 10 * e, y: -106 };
            pose.head = { x: 7 + 10 * e, y: -144 };
            pose.hip.x = 2 * e;
            pose.hF = { x: 40 + 40 * e, y: -110 };
            pose.hB = { x: 26, y: -102 };
            pose.fF = { x: 24 + 14 * e, y: 0 };
            pose.fB = { x: -22 - 4 * e, y: 0 };
            if (e > 0.3) pose.strike = pose.hF;

        } else {

            pose.sh = { x: 4 - 12 * e, y: -106 };
            pose.head = { x: 7 - 14 * e, y: -144 };
            pose.hip = { x: -4 * e, y: -50 };
            pose.hF = { x: 36, y: -116 };
            pose.hB = { x: 20, y: -108 };
            pose.fB = { x: -14, y: 0 };

            if (e < 0) {
                const t = -e / 0.35;
                pose.fF = { x: 24 + 6 * t, y: -34 * t };
            } else {
                pose.fF = { x: lerp(24, 66, e), y: lerp(0, -80, e) };
            }
            if (e > 0.3) pose.strike = pose.fF;
        }

    } else if (p.blocking) {

        pose.hip = { x: -3, y: -42 };
        pose.sh = { x: 0, y: -96 };
        pose.head = { x: 1, y: -133 };
        pose.hF = { x: 30, y: -122 };
        pose.hB = { x: 24, y: -108 };
        pose.fF = { x: 24, y: 0 };
        pose.fB = { x: -24, y: 0 };

    } else if (p.cheer) {

        pose.hF = { x: 38, y: -162 + Math.sin(time * 0.02) * 5 };
        pose.hB = { x: -26, y: -158 - Math.sin(time * 0.02) * 5 };
        pose.fF = { x: 16, y: 0 };
        pose.fB = { x: -16, y: 0 };

    } else if (!p.grounded) {

        pose.hF = { x: 36, y: -126 };
        pose.hB = { x: 20, y: -120 };
        pose.fF = { x: 26, y: -20 };
        pose.fB = { x: -6, y: -10 };

    } else if (p.moving) {

        const ph = p.anim;
        pose.hip.y = -50 - Math.abs(Math.sin(ph)) * 3;
        pose.fF = { x: 8 + 24 * Math.sin(ph), y: -12 * Math.max(0, Math.cos(ph)) };
        pose.fB = { x: 8 - 24 * Math.sin(ph), y: -12 * Math.max(0, -Math.cos(ph)) };
        pose.hF.x += 4 * Math.sin(ph);
        pose.hB.x -= 4 * Math.sin(ph);
    } else {
        pose.hip = { x: -4, y: -48 + bob * 0.5 };
        pose.sh = { x: 0, y: -104 + bob };
        pose.head = { x: 2, y: -142 + bob };
        pose.hF = { x: 37, y: -120 + bob };
        pose.hB = { x: -8, y: -92 + bob };
        pose.fF = { x: 29, y: 0 };
        pose.fB = { x: -32, y: 0 };
    }

    return pose;
}

function strokeLine(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
}

// Menggambar stickman
function drawStickman(ctx, p, time) {

    const pose = computePose(p, time);

    // Bayangan
    const height = GROUND_Y - p.y;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0," + Math.max(0.1, 0.4 - height * 0.0012) + ")";
    ctx.beginPath();
    ctx.ellipse(p.x, GROUND_Y + 4, Math.max(16, 42 - height * 0.08), 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Jejak serangan (koordinat dunia)
    if (pose.strike) {
        p.trail.push({
            x: p.x + p.facing * S * pose.strike.x,
            y: p.y + S * pose.strike.y
        });
    }
    if (p.trail.length > 0 && (!pose.strike || p.trail.length > 7)) p.trail.shift();

    if (p.trail.length > 1) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = p.accent;
        for (let i = 1; i < p.trail.length; i++) {
            const t = i / p.trail.length;
            ctx.globalAlpha = t * 0.6;
            ctx.lineWidth = 3 + t * 14;
            ctx.beginPath();
            ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
            ctx.lineTo(p.trail[i].x, p.trail[i].y);
            ctx.stroke();
        }
        ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing * S, S);

    if (p.ko) {
        const t = Math.min(1, p.koTimer / 22);
        const ease = 1 - Math.pow(1 - t, 3);
        ctx.rotate(-Math.PI / 2 * ease);
        ctx.translate(0, -3);
    }

    const col = p.flash > 0 ? "#ffffff" : p.color;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.shadowColor = p.flash > 0 ? "#ffffff" : p.accent;
    ctx.shadowBlur = 14;

    const sh = { x: pose.sh.x, y: pose.sh.y + 4 };

    if (p.attack && p.attack.type === "special") {
        const attack = ATTACKS.special;
        const charging = p.attack.frame < attack.startup;
        const active = p.attack.frame >= attack.startup && p.attack.frame < attack.startup + attack.active;
        const pulse = 0.75 + 0.25 * Math.sin(time * 0.04);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = active ? 0.88 : 0.42 + pulse * 0.25;
        ctx.shadowColor = p.accent;
        ctx.shadowBlur = active ? 30 : 18;
        if (active) {
            const beam = ctx.createLinearGradient(54, -101, 276, -101);
            beam.addColorStop(0, "rgba(255,255,255,0.9)");
            beam.addColorStop(0.18, p.accent);
            beam.addColorStop(0.72, p.accent);
            beam.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = beam;
            ctx.beginPath();
            ctx.moveTo(52, -111);
            ctx.lineTo(263, -93);
            ctx.lineTo(286, -101);
            ctx.lineTo(263, -109);
            ctx.lineTo(52, -96);
            ctx.closePath();
            ctx.fill();
        }
        if (charging || active) {
            const orb = active ? 15 + pulse * 5 : 10 + pulse * 4;
            const glow = ctx.createRadialGradient(62, -102, 1, 62, -102, orb * 2.2);
            glow.addColorStop(0, "#ffffff");
            glow.addColorStop(0.25, p.accent);
            glow.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(62, -102, orb * 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Anggota badan belakang (sedikit redup)
    ctx.globalAlpha = 0.72;
    const armB = ik(sh.x, sh.y, pose.hB.x, pose.hB.y, 34, 34, 1);
    strokeLine(ctx, [sh, armB.k, armB.end]);
    const legB = ik(pose.hip.x, pose.hip.y, pose.fB.x, pose.fB.y, 36, 36, -1);
    strokeLine(ctx, [pose.hip, legB.k, legB.end]);
    ctx.globalAlpha = 1;

    // Badan + leher
    strokeLine(ctx, [pose.hip, sh]);
    strokeLine(ctx, [sh, { x: pose.head.x - 1, y: pose.head.y + 20 }]);

    // Kaki & tangan depan
    const legF = ik(pose.hip.x, pose.hip.y, pose.fF.x, pose.fF.y, 36, 36, -1);
    strokeLine(ctx, [pose.hip, legF.k, legF.end]);
    const armF = ik(sh.x, sh.y, pose.hF.x, pose.hF.y, 34, 34, 1);
    strokeLine(ctx, [sh, armF.k, armF.end]);

    // Kepala
    ctx.beginPath();
    ctx.arc(pose.head.x, pose.head.y, 21, 0, Math.PI * 2);
    ctx.stroke();

    // Ikat kepala + ekor kain
    ctx.shadowBlur = 0;
    ctx.strokeStyle = p.flash > 0 ? "#fff" : p.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pose.head.x - 20, pose.head.y - 6);
    ctx.lineTo(pose.head.x + 20, pose.head.y - 9);
    ctx.stroke();

    const wave = Math.sin(time * 0.012) * 5;
    const lag = p.moving ? 10 : 0;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pose.head.x - 19, pose.head.y - 6);
    ctx.quadraticCurveTo(pose.head.x - 32 - lag, pose.head.y - 6 + wave, pose.head.x - 44 - lag, pose.head.y + wave * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pose.head.x - 19, pose.head.y - 6);
    ctx.quadraticCurveTo(pose.head.x - 30 - lag, pose.head.y + 2 - wave, pose.head.x - 40 - lag, pose.head.y + 12 - wave * 1.4);
    ctx.stroke();

    // Mata
    ctx.fillStyle = "#10131c";
    if (p.ko || p.hitstun > 0) {
        ctx.strokeStyle = "#10131c";
        ctx.lineWidth = 2.5;
        const ex = pose.head.x + 9, ey = pose.head.y + 1;
        ctx.beginPath();
        ctx.moveTo(ex - 3.5, ey - 3.5); ctx.lineTo(ex + 3.5, ey + 3.5);
        ctx.moveTo(ex + 3.5, ey - 3.5); ctx.lineTo(ex - 3.5, ey + 3.5);
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(pose.head.x + 9, pose.head.y + 1, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}
