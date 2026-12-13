const onlineFrames = [];

const Online = {
    socket: null,
    playerIndex: null,
    lastFrame: 0,
    generation: 0,
    intentionalClose: false,
    onEvent: null,

    notify(type, data) {
        if (this.onEvent) this.onEvent(type, data || {});
    },

    connect(action, name, code) {
        this.leave();
        const generation = ++this.generation;
        this.intentionalClose = false;
        this.lastFrame = 0;
        onlineFrames.length = 0;

        const baseUrl = window.STICKMAN_ONLINE_SERVER.replace(/\/+$/, "");
        const socketUrl = baseUrl.replace(/^http/, "ws") + "/ws";
        try {
            this.socket = new WebSocket(socketUrl);
        } catch (error) {
            this.notify("error", { message: "Alamat server online tidak valid." });
            return;
        }

        const socket = this.socket;
        socket.addEventListener("open", () => {
            if (generation !== this.generation) return;
            this.send({
                type: action === "create" ? "room:create" : "room:join",
                name: name,
                code: code
            });
        });
        socket.addEventListener("message", event => {
            if (generation === this.generation) this.handleMessage(event.data);
        });
        socket.addEventListener("error", () => {
            if (generation === this.generation) this.notify("error", { message: "Tidak dapat terhubung ke server online." });
        });
        socket.addEventListener("close", () => {
            if (generation === this.generation && !this.intentionalClose) this.notify("closed");
        });
    },

    send(message) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(message));
        }
    },

    sendInput(input) {
        if (this.playerIndex === null) return;
        this.send({ type: "game:input", input: input });
    },

    setPaused(paused) {
        if (this.playerIndex !== null) this.send({ type: "game:pause", paused: paused });
    },

    handleMessage(raw) {
        let message;
        try {
            message = JSON.parse(raw);
        } catch (error) {
            this.notify("error", { message: "Pesan server tidak valid." });
            return;
        }

        switch (message.type) {
            case "room:created":
            case "room:joined":
                this.playerIndex = message.playerIndex;
                this.notify(message.type === "room:created" ? "created" : "joined", message);
                break;
            case "room:ready":
                this.playerIndex = message.playerIndex;
                onlineFrames.length = 0;
                this.lastFrame = 0;
                this.notify("ready", message);
                break;
            case "game:frame":
                if (!Number.isInteger(message.tick) || message.tick <= this.lastFrame) return;
                this.lastFrame = message.tick;
                onlineFrames.push(message);
                if (onlineFrames.length > 180) {
                    this.notify("error", { message: "Koneksi terlalu lambat. Coba buat room baru." });
                    this.leave();
                }
                break;
            case "room:error":
                this.notify("error", { message: message.message });
                this.leave();
                break;
            case "room:peer-left":
                this.notify("peer-left");
                break;
            case "game:paused":
                this.notify("paused", message);
                break;
            default:
                this.notify("error", { message: "Jenis pesan server tidak dikenal." });
        }
    },

    leave() {
        const socket = this.socket;
        this.generation++;
        this.intentionalClose = true;
        this.playerIndex = null;
        onlineFrames.length = 0;
        this.socket = null;
        this.lastFrame = 0;
        if (socket) {
            if (socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ type: "room:leave" }));
            }
            socket.close();
        }
    }
};
