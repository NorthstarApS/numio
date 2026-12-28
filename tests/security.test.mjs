import assert from "node:assert/strict";

const base = process.env.BASE || "http://127.0.0.1:5180";
const created = await fetch(`${base}/api/sessions`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ settings: { gameId: "curve-lab", level: 1, rounds: 1, mode: "classroom" } }),
}).then((res) => res.json());

assert.equal(created.session.round, null);
assert.equal(created.session.teacherToken, undefined);

const forbidden = await fetch(`${base}/api/teacher`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ code: created.code, teacherToken: "wrong", action: "start" }),
});
assert.equal(forbidden.status, 403);

const pub = await fetch(`${base}/api/sessions/${created.code}`).then((res) => res.json());
assert.equal(JSON.stringify(pub).includes(created.teacherToken), false);
assert.equal(JSON.stringify(pub).includes("reconnectToken"), false);
console.log("security ok");
