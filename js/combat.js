// Data serangan (satuan: frame pada 60 FPS)
const ATTACKS = {
    punch: {
        startup: 4, active: 3, recovery: 9,
        damage: 8, reach: 92,
        yLo: -175, yHi: -95,
        hitstun: 15, blockstun: 9,
        knock: 2.5, hitstop: 5
    },
    kick: {
        startup: 9, active: 4, recovery: 15,
        damage: 14, reach: 108,
        yLo: -120, yHi: -20,
        hitstun: 24, blockstun: 13,
        knock: 11, hitstop: 8,
        launch: -6
    },
    special: {
        startup: 14, active: 8, recovery: 28,
        damage: 24, reach: 340,
        yLo: -180, yHi: -35,
        hitstun: 32, blockstun: 18,
        knock: 14, hitstop: 11,
        launch: -8
    }
};

const BLOCK_DAMAGE = 0.12; // 12% damage saat block

function startAttack(p, type) {
    if (type === "special") {
        if (p.specialMeter < 100) return;
        p.specialMeter = 0;
        FX.text(p.x + p.facing * 60, p.y - 235, "SPECIAL!", p.accent, 24);
    }
    p.attack = { type: type, frame: 0, hit: false };
    p.trail = [];
    Sound.play(type === "punch" ? "whoosh" : "whoosh2");
}

function isActive(p) {
    if (!p.attack) return false;
    const a = ATTACKS[p.attack.type];
    return p.attack.frame >= a.startup && p.attack.frame < a.startup + a.active;
}

function getHitbox(p) {
    const a = ATTACKS[p.attack.type];
    const x1 = p.x + p.facing * 8;
    const x2 = p.x + p.facing * a.reach;
    return {
        l: Math.min(x1, x2), r: Math.max(x1, x2),
        t: p.y + a.yLo, b: p.y + a.yHi
    };
}

function getHurtbox(p) {
    return { l: p.x - BODY_HALF, r: p.x + BODY_HALF, t: p.y - HURT_H, b: p.y };
}

function overlap(a, b) {
    return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}

// Mengecek semua pukulan frame ini (hasil serentak -> bisa saling kena)
function resolveCombat(p1, p2) {

    const hits = [];

    [[p1, p2], [p2, p1]].forEach(([att, def]) => {
        if (att.ko || def.ko) return;
        if (!isActive(att) || att.attack.hit) return;

        if (overlap(getHitbox(att), getHurtbox(def))) {
            att.attack.hit = true;
            hits.push({ att: att, def: def, a: ATTACKS[att.attack.type], type: att.attack.type });
        }
    });

    hits.forEach(h => applyHit(h.att, h.def, h.a, h.type));
}

function applyHit(att, def, a, type) {

    const dir = att.facing;
    const front = att.x === def.x || Math.sign(att.x - def.x) === def.facing;
    const blocked = def.blocking && def.grounded && front;

    const cx = def.x - dir * (BODY_HALF - 6);
    const cy = att.y + (a.yLo + a.yHi) / 2;

    if (blocked) {

        const dmg = Math.max(1, Math.round(a.damage * BLOCK_DAMAGE));
        def.health = Math.max(0, def.health - dmg);
        def.ghostDelay = 20;
        def.blockstun = a.blockstun;
        def.vx = dir * a.knock * 0.8;

        att.x -= dir * 2;

        FX.spark(cx, cy, "#7fd4ff", 7, 6);
        FX.ring(cx, cy, "#7fd4ff", 8);
        FX.text(def.x, def.y - 215, "BLOCK", "#7fd4ff", 22);
        if (type !== "special") att.specialMeter = Math.min(100, att.specialMeter + (type === "kick" ? 22 : 14));
        FX.addShake(3);
        game.hitstop = Math.max(game.hitstop, 4);
        Sound.play("block");
        return;
    }

    // Combo
    if (def.hitstun > 0) att.combo++;
    else att.combo = 1;
    att.comboTimer = 90;

    const scale = Math.max(0.4, 1 - 0.15 * (att.combo - 1));
    const dmg = Math.max(1, Math.round(a.damage * scale));

    def.health = Math.max(0, def.health - dmg);
    def.ghostDelay = 25;
    def.hitstun = a.hitstun;
    def.blockstun = 0;
    def.attack = null;
    def.flash = 6;
    def.vx = dir * a.knock;
    if (type !== "special") {
        att.specialMeter = Math.min(100, att.specialMeter + (type === "kick" ? 25 : 16));
    }
    def.specialMeter = Math.min(100, def.specialMeter + 8);

    if (a.launch) {
        def.vy = a.launch;
        def.grounded = false;
    }

    // Tekanan di sudut arena: penyerang ikut terdorong mundur
    if (def.x <= ARENA_L + 1 || def.x >= ARENA_R - 1) {
        att.x -= dir * a.knock * 0.8;
    }

    const heavy = type !== "punch";
    const hitColor = type === "special" ? att.accent : (heavy ? "#ffb347" : "#fff6a8");

    FX.spark(cx, cy, hitColor, type === "special" ? 24 : (heavy ? 16 : 10), type === "special" ? 15 : (heavy ? 11 : 8));
    FX.ring(cx, cy, hitColor, type === "special" ? 24 : (heavy ? 14 : 8));
    FX.text(def.x + (Math.random() - 0.5) * 30, def.y - 215, "-" + dmg, hitColor, type === "special" ? 40 : (heavy ? 34 : 26));
    FX.addShake(type === "special" ? 14 : (heavy ? 9 : 5));
    game.hitstop = Math.max(game.hitstop, a.hitstop);
    Sound.play(heavy ? "kick" : "punch");
}
