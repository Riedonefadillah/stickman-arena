// Lawan CPU sederhana. level 0 = mudah, 1 = sulit

function createAI(level) {
    return { level: level, timer: 0, inp: blankInput() };
}

function aiThink(p, foe) {

    const ai = p.ai;
    const inp = ai.inp;
    const hard = ai.level === 1;

    // Tombol "tekan sekali" hanya aktif 1 frame
    inp.punch = false;
    inp.kick = false;
    inp.special = false;
    inp.jump = false;

    if (--ai.timer > 0) return inp;

    inp.left = false;
    inp.right = false;
    inp.block = false;

    const dist = Math.abs(foe.x - p.x);
    const toward = foe.x >= p.x ? 1 : -1;

    function move(dir) {
        if (dir > 0) inp.right = true;
        else inp.left = true;
    }

    ai.timer = (hard ? 4 : 8) + Math.floor(Math.random() * 6);

    if (p.specialMeter >= 100 && dist < 310 && dist > 100 && Math.random() < (hard ? 0.22 : 0.08)) {
        inp.special = true;
        ai.timer = 12;
        return inp;
    }

    // Lawan sedang menyerang -> coba block
    if (foe.attack && dist < 160 && Math.random() < (hard ? 0.7 : 0.3)) {
        inp.block = true;
        ai.timer = 14;
        return inp;
    }

    // Lawan sedang kena -> lanjutkan combo
    if (foe.hitstun > 0 && dist < 125 && Math.random() < (hard ? 0.9 : 0.45)) {
        if (Math.random() < 0.5) inp.punch = true;
        else inp.kick = true;
        ai.timer = 10;
        return inp;
    }

    if (dist > 125) {
        move(toward);
        if (p.grounded && Math.random() < (hard ? 0.06 : 0.03)) inp.jump = true;
        ai.timer = 10;
        return inp;
    }

    const r = Math.random();

    if (r < 0.30) {
        inp.punch = true;
        ai.timer = hard ? 14 : 22;
    } else if (r < 0.50) {
        inp.kick = true;
        ai.timer = hard ? 20 : 28;
    } else if (r < 0.65) {
        move(-toward);
        ai.timer = 12;
    } else if (r < 0.80) {
        inp.block = true;
        ai.timer = 16;
    } else {
        move(toward);
        ai.timer = 6;
    }

    return inp;
}
