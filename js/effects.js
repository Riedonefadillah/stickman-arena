// Partikel, screen shake, teks melayang

const FX = {

    parts: [],
    texts: [],
    shake: 0,
    flash: 0,

    spark(x, y, color, n, speed) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = speed * (0.4 + Math.random() * 0.8);
            const life = 14 + Math.random() * 12;
            this.parts.push({
                k: "spark", x: x, y: y,
                vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                life: life, max: life, color: color,
                size: 2 + Math.random() * 2.5
            });
        }
    },

    dust(x, y, n, dir) {
        for (let i = 0; i < n; i++) {
            const life = 22 + Math.random() * 16;
            this.parts.push({
                k: "dust", x: x + (Math.random() - 0.5) * 16, y: y,
                vx: (Math.random() - 0.5) * 2 + (dir || 0),
                vy: -0.4 - Math.random() * 1.2,
                life: life, max: life, color: "#aab4d4",
                size: 4 + Math.random() * 6
            });
        }
    },

    ring(x, y, color, r) {
        this.parts.push({
            k: "ring", x: x, y: y, vx: 0, vy: 0,
            life: 14, max: 14, color: color, size: r || 10
        });
    },

    text(x, y, str, color, size) {
        this.texts.push({
            x: x, y: y, str: str, color: color,
            size: size || 26, life: 50, max: 50
        });
    },

    addShake(v) {
        this.shake = Math.max(this.shake, v);
    },

    clear() {
        this.parts.length = 0;
        this.texts.length = 0;
        this.shake = 0;
        this.flash = 0;
    },

    update() {
        for (let i = this.parts.length - 1; i >= 0; i--) {
            const p = this.parts[i];
            p.life--;
            if (p.life <= 0) { this.parts.splice(i, 1); continue; }
            p.x += p.vx;
            p.y += p.vy;
            if (p.k === "spark") {
                p.vy += 0.35;
                p.vx *= 0.94;
            } else if (p.k === "dust") {
                p.vx *= 0.96;
                p.size += 0.15;
            } else if (p.k === "ring") {
                p.size += 4.5;
            }
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const t = this.texts[i];
            t.life--;
            t.y -= 0.9;
            if (t.life <= 0) this.texts.splice(i, 1);
        }

        this.shake *= 0.85;
        if (this.shake < 0.2) this.shake = 0;
        this.flash *= 0.9;
        if (this.flash < 0.02) this.flash = 0;
    },

    draw(ctx) {
        ctx.save();
        ctx.lineCap = "round";

        for (const p of this.parts) {
            const a = Math.max(0, p.life / p.max);
            ctx.globalAlpha = a;

            if (p.k === "spark") {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6);
                ctx.stroke();
            } else if (p.k === "dust") {
                ctx.fillStyle = p.color;
                ctx.globalAlpha = a * 0.35;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.k === "ring") {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 4 * a + 1;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        ctx.globalAlpha = 1;
        ctx.textAlign = "center";

        for (const t of this.texts) {
            const a = Math.min(1, t.life / 20);
            ctx.globalAlpha = a;
            ctx.font = "900 " + t.size + "px 'Arial Black', Impact, sans-serif";
            ctx.lineWidth = 5;
            ctx.strokeStyle = "rgba(0,0,0,0.7)";
            ctx.strokeText(t.str, t.x, t.y);
            ctx.fillStyle = t.color;
            ctx.fillText(t.str, t.x, t.y);
        }

        ctx.restore();
    }
};
