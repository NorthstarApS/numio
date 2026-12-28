import WebSocket from "ws";

const base = process.env.BASE || "http://127.0.0.1:5180";
const created = await fetch(`${base}/api/sessions`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ settings: { gameId: "number-sprint", level: 1, rounds: 1, mode: "classroom", locale: "da" } }),
}).then((res) => res.json());

function join(i) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(base.replace("http", "ws") + "/ws");
    const timer = setTimeout(() => reject(new Error("join timeout " + i)), 8000);
    ws.on("open", () => ws.send(JSON.stringify({ type: "join", code: created.code, name: "E" + i })));
    ws.on("message", (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === "joined") {
        clearTimeout(timer);
        resolve({ ws, playerId: msg.playerId });
      }
      if (msg.type === "error") {
        clearTimeout(timer);
        reject(new Error(msg.error));
      }
    });
    ws.on("error", reject);
  });
}

const players = [];
for (let i = 0; i < 30; i += 1) players.push(await join(i));
const started = await fetch(`${base}/api/teacher`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ code: created.code, teacherToken: created.teacherToken, action: "start" }),
}).then((res) => res.json());
if (started.session.players.length !== 30) throw new Error("expected 30 players");

const prompt = started.session.round.public.prompt;
const [a, op, b] = prompt.split(" ");
const answer = op === "+" ? Number(a) + Number(b) : null;
if (answer == null) throw new Error("unexpected prompt " + prompt);

await Promise.all(players.map(({ ws, playerId }) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("answer timeout")), 8000);
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.type === "result") {
      clearTimeout(timer);
      resolve(msg.result.correct);
    }
  });
  ws.send(JSON.stringify({ type: "answer", code: created.code, playerId, answer: { value: answer }, locale: "da" }));
})));

const after = await fetch(`${base}/api/sessions/${created.code}`).then((res) => res.json());
const answered = after.session.players.filter((player) => player.answered).length;
const scores = after.session.players.every((player) => player.score === 100);
console.log(JSON.stringify({ players: after.session.players.length, answered, scores }));
if (answered !== 30 || !scores) process.exit(1);
for (const player of players) player.ws.close();
