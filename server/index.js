"use strict";

const crypto = require("node:crypto");
const http = require("node:http");
const { WebSocket, WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT) || 3001;
const ROOM_CODE_LENGTH = 6;
const FRAME_INTERVAL = 1000 / 60;
const INPUT_ACTIONS = ["left", "right", "jump", "punch", "kick", "special", "block"];
const PRESS_ACTIONS = new Set(["jump", "punch", "kick", "special"]);
const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || "http://localhost:5500,http://127.0.0.1:5500,http://localhost:3000")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean)
);
const rooms = new Map();

function emptyInput() {
    return Object.fromEntries(INPUT_ACTIONS.map(action => [action, false]));
}

function send(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function sendError(socket, message) {
    send(socket, { type: "room:error", message: message });
}

function cleanName(value) {
    if (typeof value !== "string") return "Player";
    const name = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 16);
    return name || "Player";
}

function createRoomCode() {
    let code;
    do {
        code = crypto.randomBytes(4).toString("hex").slice(0, ROOM_CODE_LENGTH).toUpperCase();
    } while (rooms.has(code));
    return code;
}

function closeRoom(code, departedSocket) {
    const room = rooms.get(code);
    if (!room) return;
    rooms.delete(code);
    room.players.forEach(player => {
        if (player && player.socket !== departedSocket) {
            player.socket.roomCode = null;
            player.socket.playerIndex = null;
            send(player.socket, { type: "room:peer-left" });
        }
    });
}

function leaveRoom(socket) {
    if (!socket.roomCode) return;
    closeRoom(socket.roomCode, socket);
    socket.roomCode = null;
    socket.playerIndex = null;
}

function joinRoom(socket, code, name) {
    const normalizedCode = typeof code === "string" ? code.trim().toUpperCase() : "";
    if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {
        sendError(socket, "Kode room harus terdiri dari 6 huruf atau angka.");
        return;
    }

    const room = rooms.get(normalizedCode);
    if (!room || room.started) {
        sendError(socket, "Room tidak ditemukan atau pertandingan sudah dimulai.");
        return;
    }

    room.players[1] = { socket: socket, name: cleanName(name) };
    socket.roomCode = normalizedCode;
    socket.playerIndex = 1;
    send(socket, { type: "room:joined", code: normalizedCode, playerIndex: 1 });

    const names = room.players.map(player => player.name);
    room.started = true;
    room.players.forEach((player, playerIndex) => {
        send(player.socket, {
            type: "room:ready",
            code: normalizedCode,
            playerIndex: playerIndex,
            names: names
        });
    });
}

function createRoom(socket, name) {
    const code = createRoomCode();
    const room = {
        code: code,
        players: [{ socket: socket, name: cleanName(name) }, null],
        inputs: [emptyInput(), emptyInput()],
        pendingPresses: [new Set(), new Set()],
        playerPaused: [false, false],
        paused: false,
        tick: 0,
        started: false
    };
    rooms.set(code, room);
    socket.roomCode = code;
    socket.playerIndex = 0;
    send(socket, { type: "room:created", code: code, playerIndex: 0 });
}

function updateInput(socket, message) {
    const room = rooms.get(socket.roomCode);
    if (!room || !room.started || socket.playerIndex === null) return;

    const previous = room.inputs[socket.playerIndex];
    const next = emptyInput();
    INPUT_ACTIONS.forEach(action => {
        next[action] = message.input[action] === true;
        if (PRESS_ACTIONS.has(action) && next[action] && !previous[action]) {
            room.pendingPresses[socket.playerIndex].add(action);
        }
    });
    room.inputs[socket.playerIndex] = next;
}

function updatePause(socket, message) {
    const room = rooms.get(socket.roomCode);
    if (!room || !room.started || socket.playerIndex === null) return;
    room.playerPaused[socket.playerIndex] = message.paused === true;
    room.paused = room.playerPaused.some(Boolean);
    room.players.forEach(player => {
        if (player) send(player.socket, { type: "game:paused", paused: room.paused });
    });
}

const server = http.createServer((request, response) => {
    if (request.method === "GET" && request.url === "/health") {
        response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        response.end(JSON.stringify({ status: "ok", rooms: rooms.size }));
        return;
    }
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
});

const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 4096 });

server.on("upgrade", (request, socket, head) => {
    let pathname;
    try {
        pathname = new URL(request.url, "http://localhost").pathname;
    } catch (error) {
        socket.destroy();
        return;
    }

    const origin = request.headers.origin;
    if (pathname !== "/ws" || (origin && !allowedOrigins.has(origin))) {
        socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
    }

    webSocketServer.handleUpgrade(request, socket, head, client => {
        webSocketServer.emit("connection", client, request);
    });
});

webSocketServer.on("connection", socket => {
    socket.roomCode = null;
    socket.playerIndex = null;
    socket.messageWindow = Date.now();
    socket.messageCount = 0;

    socket.on("message", data => {
        const now = Date.now();
        if (now - socket.messageWindow >= 1000) {
            socket.messageWindow = now;
            socket.messageCount = 0;
        }
        if (++socket.messageCount > 120) {
            socket.close(1008, "Too many messages");
            return;
        }

        let message;
        try {
            message = JSON.parse(data.toString());
        } catch (error) {
            sendError(socket, "Format pesan tidak valid.");
            socket.close(1007, "Invalid message");
            return;
        }
        if (!message || typeof message.type !== "string") {
            sendError(socket, "Pesan tidak valid.");
            return;
        }

        if (message.type === "room:create") {
            if (socket.roomCode) leaveRoom(socket);
            createRoom(socket, message.name);
        } else if (message.type === "room:join") {
            if (socket.roomCode) leaveRoom(socket);
            joinRoom(socket, message.code, message.name);
        } else if (message.type === "game:input") {
            if (!message.input || typeof message.input !== "object") return;
            updateInput(socket, message);
        } else if (message.type === "game:pause") {
            updatePause(socket, message);
        } else if (message.type === "room:leave") {
            leaveRoom(socket);
            socket.close(1000, "Room left");
        } else {
            sendError(socket, "Perintah tidak dikenal.");
        }
    });

    socket.on("close", () => leaveRoom(socket));
    socket.on("error", () => leaveRoom(socket));
});

setInterval(() => {
    rooms.forEach(room => {
        if (!room.started || room.paused) return;

        room.tick++;
        const inputs = room.inputs.map((held, index) => {
            const pressed = Array.from(room.pendingPresses[index]);
            room.pendingPresses[index].clear();
            return { held: { ...held }, pressed: pressed };
        });
        const frame = {
            type: "game:frame",
            tick: room.tick,
            inputs: { p1: inputs[0], p2: inputs[1] }
        };
        room.players.forEach(player => {
            if (player) send(player.socket, frame);
        });
    });
}, FRAME_INTERVAL).unref();

server.listen(PORT, () => {
    console.log("Stickman Arena WebSocket server listening on port " + PORT);
});

function shutdown() {
    webSocketServer.clients.forEach(client => client.close(1001, "Server shutting down"));
    server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
