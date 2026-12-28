import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import QRCode from "qrcode";
import {
  addPlayer,
  advanceSession,
  createSession,
  expireSessions,
  makeCode,
  pauseSession,
  publicSession,
  repeatRound,
  removePlayer,
  revealRound,
  startSession,
  submitAnswer,
} from "../board/games/engine.js";

const ROOT = fileURLToPath(new URL("../board", import.meta.url));
const PORT = Number(process.env.PORT || 5180);
const HOST = process.env.HOST || "127.0.0.1";
const sessions = new Map();
const sockets = new Map();

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function broadcast(code) {
  const session = sessions.get(code);
  if (!session) return;
  const payload = JSON.stringify({ type: "state", session: publicSession(session) });
  for (const socket of sockets.get(code) || []) {
    if (socket.readyState === 1) socket.send(payload);
  }
}

function teacherOk(session, token) {
  return Boolean(session && token && session.teacherToken === token);
}

const server = createServer(async (req, res) => {
  try {
    expireSessions(sessions);
    const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
    if (req.method === "POST" && url.pathname === "/api/sessions") {
      const body = await readBody(req);
      let code = makeCode();
      while (sessions.has(code)) code = makeCode();
      const teacherToken = `t_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      const session = createSession({ code, teacherToken, settings: body.settings || {} });
      sessions.set(code, session);
      const joinUrl = `${url.origin}/game.html?join=${code}`;
      const qr = await QRCode.toString(joinUrl, { type: "svg", margin: 1, width: 240 });
      send(res, 200, JSON.stringify({ code, teacherToken, joinUrl, qr, session: publicSession(session) }));
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/api/sessions/")) {
      const code = url.pathname.split("/")[3]?.toUpperCase();
      const session = sessions.get(code);
      if (!session) {
        send(res, 404, JSON.stringify({ error: "missing" }));
        return;
      }
      send(res, 200, JSON.stringify({ session: publicSession(session) }));
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/teacher") {
      const body = await readBody(req);
      const session = sessions.get(String(body.code || "").toUpperCase());
      if (!teacherOk(session, body.teacherToken)) {
        send(res, 403, JSON.stringify({ error: "forbidden" }));
        return;
      }
      try {
        if (body.action === "start") startSession(session);
        else if (body.action === "pause") pauseSession(session, true);
        else if (body.action === "resume") pauseSession(session, false);
        else if (body.action === "reveal") revealRound(session);
        else if (body.action === "repeat") repeatRound(session);
        else if (body.action === "next") advanceSession(session);
        else if (body.action === "finish") {
          session.settings.rounds = session.roundIndex + 1;
          advanceSession(session);
        } else if (body.action === "remove") {
          removePlayer(session, body.playerId);
        } else {
          send(res, 400, JSON.stringify({ error: "unknown-action" }));
          return;
        }
      } catch (error) {
        send(res, 400, JSON.stringify({ error: String(error.message || error) }));
        return;
      }
      broadcast(session.code);
      send(res, 200, JSON.stringify({ session: publicSession(session) }));
      return;
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const relative = normalize(pathname).replace(/^[/\\]+/, "");
    if (relative.includes("..")) {
      send(res, 400, "bad path", "text/plain; charset=utf-8");
      return;
    }
    const file = join(ROOT, relative);
    if (!file.startsWith(ROOT)) {
      send(res, 400, "bad path", "text/plain; charset=utf-8");
      return;
    }
    const data = await readFile(file);
    send(res, 200, data, TYPES[extname(file)] || "application/octet-stream");
  } catch (error) {
    if (error && error.code === "ENOENT") send(res, 404, "not found", "text/plain; charset=utf-8");
    else send(res, 500, JSON.stringify({ error: "server" }));
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (socket) => {
  socket.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    const code = String(msg.code || "").toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      socket.send(JSON.stringify({ type: "error", error: "missing" }));
      return;
    }
    if (!sockets.has(code)) sockets.set(code, new Set());
    sockets.get(code).add(socket);
    socket.code = code;
    try {
      if (msg.type === "join") {
        const player = addPlayer(session, {
          id: msg.playerId || `p_${Math.random().toString(36).slice(2)}`,
          name: msg.name,
          reconnectToken: msg.reconnectToken || `r_${Math.random().toString(36).slice(2)}`,
        });
        socket.playerId = player.id;
        socket.send(JSON.stringify({ type: "joined", playerId: player.id, reconnectToken: player.reconnectToken, session: publicSession(session) }));
        broadcast(code);
      } else if (msg.type === "answer") {
        const result = submitAnswer(session, msg.playerId, msg.answer, msg.locale);
        socket.send(JSON.stringify({ type: "result", result }));
        broadcast(code);
      } else if (msg.type === "watch") {
        socket.send(JSON.stringify({ type: "state", session: publicSession(session) }));
      }
    } catch (error) {
      socket.send(JSON.stringify({ type: "error", error: String(error.message || error) }));
    }
  });
  socket.on("close", () => {
    const code = socket.code;
    if (!code) return;
    sockets.get(code)?.delete(socket);
    const session = sessions.get(code);
    const player = session?.players.find((item) => item.id === socket.playerId);
    if (player) player.connected = false;
    if (session) broadcast(code);
  });
});

setInterval(() => expireSessions(sessions), 60_000).unref();

server.listen(PORT, HOST, () => {
  console.log(`numio-game-mode http://${HOST}:${PORT}/`);
});
