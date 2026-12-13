// Efek suara sintetis (WebAudio) - tanpa file audio
const Sound = (function () {

    let ac = null;
    let muted = false;

    function init() {
        if (!ac) {
            try {
                ac = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {
                ac = null;
            }
        }
        if (ac && ac.state === "suspended") ac.resume();
    }

    function tone(freq, dur, type, vol, slide) {
        if (!ac || muted) return;
        const t = ac.currentTime;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type || "square";
        o.frequency.setValueAtTime(freq, t);
        if (slide) {
            o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
        }
        g.gain.setValueAtTime(vol || 0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t);
        o.stop(t + dur);
    }

    function noise(dur, vol, cutoff, type) {
        if (!ac || muted) return;
        const t = ac.currentTime;
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const f = ac.createBiquadFilter();
        f.type = type || "lowpass";
        f.frequency.value = cutoff || 1500;
        const g = ac.createGain();
        g.gain.setValueAtTime(vol || 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f);
        f.connect(g);
        g.connect(ac.destination);
        src.start(t);
    }

    const sounds = {
        whoosh:  () => noise(0.12, 0.07, 2500, "bandpass"),
        whoosh2: () => noise(0.18, 0.09, 1800, "bandpass"),
        punch:   () => { noise(0.1, 0.18, 1400); tone(140, 0.12, "square", 0.1, -80); },
        kick:    () => { noise(0.16, 0.25, 1000); tone(95, 0.2, "sawtooth", 0.14, -55); },
        block:   () => { tone(700, 0.08, "triangle", 0.1, -300); noise(0.05, 0.08, 4000, "highpass"); },
        jump:    () => tone(260, 0.14, "sine", 0.06, 260),
        land:    () => noise(0.07, 0.08, 500),
        ko:      () => { tone(220, 0.7, "sawtooth", 0.14, -180); noise(0.5, 0.2, 700); },
        tick:    () => tone(880, 0.07, "square", 0.05),
        fight:   () => { tone(440, 0.15, "square", 0.08); setTimeout(() => tone(660, 0.3, "square", 0.08), 120); },
        win:     () => {
            tone(523, 0.18, "square", 0.07);
            setTimeout(() => tone(659, 0.18, "square", 0.07), 160);
            setTimeout(() => tone(784, 0.4, "square", 0.07), 320);
        }
    };

    return {
        init: init,
        play: function (name) { if (sounds[name]) sounds[name](); },
        toggle: function () { muted = !muted; return muted; },
        isMuted: function () { return muted; }
    };
})();
