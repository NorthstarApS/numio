import { createSession, defaultSettings, startSession, submitAnswer, revealRound, advanceSession, addPlayer } from "./games/engine.js";
import { getGame } from "./games/registry.js";
import { gameT } from "./games/i18n.js";
import { curveLab, MISSIONS } from "./games/curve-lab.js";
import { mulberry32 } from "./games/rng.js";
import { drawCurveScene, idleCurveScene, playCurveFlight, playIntro, plotFor } from "./games/curve-scene.js";
import { numberGrid } from "./games/number-grid.js";
import { rocketRush, createArcadeState, stepArcade, applyLane } from "./games/rocket-rush.js";
import { drawRocketScene, startRocketLoop } from "./games/rocket-scene.js";

const app = document.getElementById("app");
const langSel = document.getElementById("lang");
let locale = localStorage.getItem("mathetavle-lang") || "da";
if (!["da", "de", "en"].includes(locale)) locale = "da";

const CATALOG = [
  ...MISSIONS.map((mission) => ({
    id: `curve-${mission}`,
    gameId: "curve-lab",
    mission,
    titleKey: `game.mission.${mission}.title`,
    summaryKey: `game.curve.mission.${mission}`,
    grades: "8-10",
    topic: "functions",
    modes: ["single", "versus", "classroom", "team", "cooperative"],
    art: mission === "orbital" ? "assets/curve-lab-card.jpg" : `assets/${mission}-card.jpg`,
    minutes: 8,
    kind: "mission",
  })),
  {
    id: "number-grid",
    gameId: "number-grid",
    mission: "",
    titleKey: "game.grid.title",
    summaryKey: "game.grid.summary",
    grades: "4-7",
    topic: "arithmetic",
    modes: ["single", "versus", "classroom", "team", "cooperative"],
    art: "assets/number-grid-card.jpg",
    minutes: 6,
    kind: "puzzle",
  },
  {
    id: "rocket-rush",
    gameId: "rocket-rush",
    mission: "",
    titleKey: "game.rocket.title",
    summaryKey: "game.rocket.summary",
    grades: "4-7",
    topic: "tables",
    modes: ["single", "versus", "classroom", "team"],
    art: "assets/rocket-rush-card.jpg",
    minutes: 4,
    kind: "arcade",
  },
];

const state = {
  view: "home",
  gameId: "curve-lab",
  mission: "orbital",
  catalogId: "curve-orbital",
  mode: "single",
  level: 1,
  rounds: 5,
  secondsPerRound: 0,
  showLeaderboard: false,
  sound: false,
  filterGrade: "all",
  filterTopic: "all",
  filterMode: "all",
  local: null,
  remote: null,
  role: "teacher",
  joinCode: new URLSearchParams(location.search).get("join") || "",
  nick: "",
  feedback: null,
  draft: { a: 0.1, h: 0, k: 0, value: "" },
  error: "",
  flight: null,
  flightDone: false,
  flightStop: null,
  introStop: null,
  ws: null,
  pausedLocal: false,
  activePlayer: "local-1",
  practice: false,
  gridPick: { aId: "", bId: "", cId: "" },
  rocket: null,
  rocketB: null,
  rocketStop: null,
  rocketKeys: { left: false, right: false, leftB: false, rightB: false },
};

function t(key, vars) { return gameT(locale, key, vars); }

function applyChrome() {
  document.documentElement.lang = locale;
  document.body.classList.toggle("play-mode", state.view === "play" || state.view === "remote-play" || state.view === "intro");
  document.title = t("game.arcade");
  langSel.value = locale;
  document.getElementById("fullBtn").textContent = t("game.fullscreen");
  document.getElementById("backLink").textContent = t("game.back");
  document.getElementById("soundBtn").textContent = state.sound ? t("game.sound") : `${t("game.sound")}: off`;
}

function beep(ok) {
  if (!state.sound) return;
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = ok ? 660 : 220;
  gain.gain.value = 0.04;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.12);
}

function stopLoops() {
  if (state.flightStop) state.flightStop();
  if (state.introStop) state.introStop();
  if (state.rocketStop) state.rocketStop();
  state.flightStop = null;
  state.introStop = null;
  state.rocketStop = null;
}

function mountCurve(canvas, round, params) {
  if (!canvas) return;
  if (state.flightStop) state.flightStop();
  if (state.flight?.params && !state.flightDone) {
    state.flightStop = playCurveFlight(canvas, round, state.flight.params, state.flight.correct, () => {
      if (!state.flightDone) {
        state.flightDone = true;
        render();
      }
    });
  } else if (state.flight?.params) {
    drawCurveScene(canvas, round, { params: state.flight.params, progress: 1, correct: state.flight.correct, preview: true, burst: true });
  } else {
    idleCurveScene(canvas, round, params || state.draft);
  }
}

function localSettings() {
  return defaultSettings({
    gameId: state.gameId,
    mission: state.mission,
    level: Number(state.level),
    rounds: state.gameId === "rocket-rush" ? 1 : Number(state.rounds),
    secondsPerRound: Number(state.secondsPerRound),
    showLeaderboard: state.showLeaderboard,
    sound: state.sound,
    mode: state.mode,
    locale,
    teams: state.mode === "team",
    practice: Boolean(state.practice),
  });
}

function gameTitle() {
  if (state.gameId === "curve-lab") return t(`game.mission.${state.mission || "orbital"}.title`);
  return t(getGame(state.gameId).titleKey);
}

function levelLabel(level) {
  if (state.gameId === "number-grid") return t(`game.grid.level.${level}`);
  if (state.gameId === "rocket-rush") return t(`game.rocket.level.${level}`);
  return t(`game.level.${level}`);
}

function rocketLabels() {
  return {
    score: t("game.rocket.score"),
    combo: t("game.rocket.combo"),
    energy: t("game.rocket.energy"),
    practice: t("game.rocket.practice"),
    over: t("game.rocket.over"),
  };
}

function rocketRuleText(round) {
  const rule = round.public?.rule || round.rule || {};
  const n = rule.table ?? rule.target ?? "";
  return t(round.public?.ruleKey || "game.rocket.rule.table", { n });
}

function startLocal() {
  const session = createSession({ code: "LOCAL", teacherToken: "local", settings: localSettings() });
  addPlayer(session, { id: "local-1", name: state.mode === "versus" ? "A" : "Tavle", reconnectToken: "local-1" });
  if (state.mode === "versus") addPlayer(session, { id: "local-2", name: "B", reconnectToken: "local-2" });
  startSession(session);
  state.local = session;
  state.view = "play";
  state.feedback = null;
  state.flight = null;
  state.flightDone = false;
  state.pausedLocal = false;
  state.activePlayer = "local-1";
  state.gridPick = { aId: "", bId: "", cId: "" };
  state.rocket = null;
  state.rocketB = null;
  resetDraft();
  render();
}

function resetDraft() {
  const round = state.local?.rounds[state.local.roundIndex] || state.remote?.session?.round;
  const start = round?.public?.start || { a: 0.1, h: 0, k: 0 };
  state.draft = { ...start, value: "" };
}

function visibleCatalog() {
  return CATALOG.filter((item) => {
    if (state.filterTopic !== "all" && item.topic !== state.filterTopic) return false;
    if (state.filterGrade !== "all" && item.grades !== state.filterGrade) return false;
    if (state.filterMode === "solo" && !item.modes.includes("single")) return false;
    if (state.filterMode === "duel" && !item.modes.includes("versus")) return false;
    if (state.filterMode === "team" && !item.modes.includes("team")) return false;
    if (state.filterMode === "class" && !item.modes.includes("classroom")) return false;
    return true;
  });
}

function renderHome() {
  const cards = visibleCatalog();
  app.innerHTML = `
    <section class="hero">
      <h1>${t("game.arcade")}</h1>
      <p>${t("game.catalog.lead")}</p>
    </section>
    <div class="filters" aria-label="${t("game.filter.grade")}">
      ${["all", "4-7", "8-10"].map((grade) => `<button class="quiet" data-grade="${grade}" aria-pressed="${state.filterGrade === grade}">${grade === "all" ? t("game.filter.all") : grade}</button>`).join("")}
      ${["all", "functions", "arithmetic", "tables"].map((topic) => `<button class="quiet" data-topic="${topic}" aria-pressed="${state.filterTopic === topic}">${topic === "all" ? t("game.filter.topic") : t("game.topic." + topic)}</button>`).join("")}
      ${["all", "solo", "duel", "team", "class"].map((mode) => `<button class="quiet" data-filter-mode="${mode}" aria-pressed="${state.filterMode === mode}">${mode === "all" ? t("game.filter.mode") : t("game.filter." + mode)}</button>`).join("")}
    </div>
    <section class="catalog">
      ${cards.map((item) => `
        <button class="game-card" data-card="${item.id}">
          ${item.art ? `<img src="${item.art}" alt="">` : `<div class="thumb"></div>`}
          <div class="body">
            <h2>${t(item.titleKey)}</h2>
            <p>${t(item.summaryKey)}</p>
            <div class="meta"><span>${item.grades}</span><span>${t("game.topic." + item.topic)}</span><span>${t("game.kind." + item.kind)}</span><span>${t("game.card.time", { n: item.minutes })}</span><span>${item.modes.map((mode) => t("game.mode." + mode)).join(" · ")}</span></div>
            <p class="start">${t("game.card.start")}</p>
          </div>
        </button>`).join("")}
    </section>
    <section class="panel" style="margin-top:16px">
      <div class="row">
        <input id="joinCode" value="${state.joinCode}" placeholder="${t("game.code")}" maxlength="5">
        <input id="nick" value="${state.nick}" placeholder="${t("game.nick")}" maxlength="18">
        <button class="quiet" id="joinBtn">${t("game.join")}</button>
      </div>
      <p>${t("game.privacy")}</p>
    </section>`;
  app.querySelectorAll("[data-grade]").forEach((btn) => btn.onclick = () => { state.filterGrade = btn.dataset.grade; render(); });
  app.querySelectorAll("[data-topic]").forEach((btn) => btn.onclick = () => { state.filterTopic = btn.dataset.topic; render(); });
  app.querySelectorAll("[data-filter-mode]").forEach((btn) => btn.onclick = () => { state.filterMode = btn.dataset.filterMode; render(); });
  app.querySelectorAll("[data-card]").forEach((btn) => btn.onclick = () => {
    const item = CATALOG.find((card) => card.id === btn.dataset.card);
    state.catalogId = item.id;
    state.gameId = item.gameId;
    state.mission = item.mission || "";
    state.view = "intro";
    render();
  });
  app.querySelector("#joinBtn").onclick = () => {
    state.joinCode = app.querySelector("#joinCode").value.trim().toUpperCase();
    state.nick = app.querySelector("#nick").value.trim();
    joinClassroom();
  };
}

function demoRound() {
  return curveLab.createRound({ level: Number(state.level), seed: 11, locale, rand: mulberry32(11), mission: state.mission || "orbital" });
}

function renderIntro() {
  const curve = state.gameId === "curve-lab";
  app.innerHTML = `
    <section class="play-layout">
      <div class="hud"><strong>${t("game.intro")}</strong><span>${gameTitle()}</span></div>
      ${curve || state.gameId === "rocket-rush" ? `<canvas id="intro" class="scene"></canvas>` : `<div class="panel"><div class="grid-board" id="introGrid"></div></div>`}
      <div class="controls panel">
        <p>${curve ? t(`game.curve.mission.${state.mission}`) : t(state.gameId === "number-grid" ? "game.grid.intro" : "game.rocket.intro")}</p>
        <p>${t(getGame(state.gameId).goalKey)}</p>
        <button class="btn" id="skipIntro">${t("game.skip")}</button>
      </div>
    </section>`;
  if (curve) {
    const canvas = document.getElementById("intro");
    const round = demoRound();
    state.introStop = playIntro(canvas, round, () => { state.view = "setup"; render(); });
  } else if (state.gameId === "rocket-rush") {
    const canvas = document.getElementById("intro");
    const round = rocketRush.createRound({ level: Number(state.level), seed: 11, rand: mulberry32(11) });
    const demo = createArcadeState(round);
    state.rocketStop = startRocketLoop(canvas, () => demo, (dt) => stepArcade(demo, dt, {}), { labels: rocketLabels() });
    setTimeout(() => { if (state.view === "intro") { stopLoops(); state.view = "setup"; render(); } }, 7000);
  } else {
    const round = numberGrid.createRound({ level: 1, seed: 11, locale, rand: mulberry32(11) });
    const board = document.getElementById("introGrid");
    board.style.gridTemplateColumns = `repeat(${round.public.size}, 72px)`;
    board.innerHTML = round.public.cells.map((cell) => `<button class="grid-cell" disabled>${cell.label}</button>`).join("");
  }
  app.querySelector("#skipIntro").onclick = () => { stopLoops(); state.view = "setup"; render(); };
}

function renderSetup() {
  app.innerHTML = `
    <section class="panel">
      <h1>${gameTitle()}</h1>
      <p>${t(getGame(state.gameId).goalKey)}</p>
      <div class="modes">
        ${["single", "versus", "classroom", "team", "cooperative"].map((mode) => `
          <button class="quiet" data-mode="${mode}" aria-pressed="${state.mode === mode}">${t("game.mode." + mode)}</button>`).join("")}
      </div>
      <div class="row" style="margin-top:12px">
        <label>${t("game.level")} <select id="level">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${Number(state.level) === n ? "selected" : ""}>${n} · ${levelLabel(n)}</option>`).join("")}</select></label>
        ${state.gameId === "rocket-rush" ? `<label><input id="practice" type="checkbox" ${state.practice ? "checked" : ""}> ${t("game.rocket.practice")}</label>` : `<label>${t("game.rounds")} <select id="rounds">${[5, 8, 10].map((n) => `<option ${Number(state.rounds) === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>`}
        ${state.gameId === "rocket-rush" ? "" : `<label>${t("game.time")} <select id="time"><option value="0">${t("game.time.off")}</option>${[20, 30, 45, 60].map((n) => `<option value="${n}" ${Number(state.secondsPerRound) === n ? "selected" : ""}>${n}s</option>`).join("")}</select></label>`}
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn" id="startLocal">${t("game.start")}</button>
        <button class="quiet" id="toCatalog">${t("game.arcade")}</button>
      </div>
    </section>`;
  app.querySelectorAll("[data-mode]").forEach((btn) => btn.onclick = () => { state.mode = btn.dataset.mode; render(); });
  app.querySelector("#level").onchange = (e) => { state.level = e.target.value; };
  app.querySelector("#rounds")?.addEventListener("change", (e) => { state.rounds = e.target.value; });
  app.querySelector("#time")?.addEventListener("change", (e) => { state.secondsPerRound = e.target.value; });
  app.querySelector("#practice")?.addEventListener("change", (e) => { state.practice = e.target.checked; });
  app.querySelector("#startLocal").onclick = () => {
    if (state.mode === "classroom" || state.mode === "team" || state.mode === "cooperative") hostClassroom();
    else startLocal();
  };
  app.querySelector("#toCatalog").onclick = () => { state.view = "home"; render(); };
}

function formatDraft() {
  const a = state.draft.a;
  const h = state.draft.h;
  const k = state.draft.k;
  const fa = String(a).replace(".", locale === "en" ? "." : ",");
  const body = h === 0 ? `${fa}x²` : `${fa}(x ${h > 0 ? "− " + h : "+ " + Math.abs(h)})²`;
  return k === 0 ? `y = ${body}` : `y = ${body} ${k > 0 ? "+" : "−"} ${Math.abs(k)}`;
}

function missionControls(round, locked) {
  const level = round.level || round.public.level;
  const interaction = round.public.interaction;
  const letters = ["A", "B", "C", "D"];
  const construct = interaction === "construct" || level >= 5;
  const decimal = locale === "en" ? "." : ",";
  const points = (round.public.checkpoints || []).map((point) => `(${point.x}; ${String(Math.round(point.y * 10) / 10).replace(".", decimal)})`).join(" · ");
  return `
    <p>${t(round.promptKey || round.public.promptKey || `game.curve.mission.${round.public.mission}`)}</p>
    <p>${t("game.task.points")}: ${points}</p>
    <p>${t("game.task.equation")}: ${formatDraft()}</p>
    ${interaction === "choose" ? `<div class="choices">${(round.public.choices || []).map((choice, index) => `
      <button class="choice" data-choice="${index}" aria-pressed="${state.draft.a === choice.a && state.draft.h === choice.h && state.draft.k === choice.k}" ${locked ? "disabled" : ""}>
        <span>${letters[index]}</span>${choice.label}
      </button>`).join("")}</div>` : `<div class="sliders">
      <label>${t("game.tune.a")} <input id="tuneA" type="range" min="-0.4" max="0.4" step="0.01" value="${state.draft.a}" ${locked ? "disabled" : ""}></label>
      ${level >= 3 || construct ? `<label>${t("game.tune.h")} <input id="tuneH" type="range" min="-3" max="3" step="1" value="${state.draft.h}" ${locked ? "disabled" : ""}></label>` : ""}
      ${level >= 2 || construct ? `<label>${t("game.tune.k")} <input id="tuneK" type="range" min="-3" max="3" step="1" value="${state.draft.k}" ${locked ? "disabled" : ""}></label>` : ""}
    </div>`}
    <div class="row launch-row">
      <button class="btn" id="launch" ${locked ? "disabled" : ""}>${t("game.launch")}</button>
    </div>`;
}

function bindMissionControls(round, canvas, submit) {
  const redraw = () => idleCurveScene(canvas, round, state.draft);
  app.querySelectorAll("[data-choice]").forEach((btn) => btn.onclick = () => {
    const choice = round.public.choices[Number(btn.dataset.choice)];
    state.draft = { a: choice.a, h: choice.h, k: choice.k, value: "" };
    render();
  });
  ["A", "H", "K"].forEach((key) => {
    const input = app.querySelector("#tune" + key);
    if (!input) return;
    input.oninput = () => {
      state.draft[key.toLowerCase()] = Number(input.value);
      redraw();
    };
  });
  if (canvas && round.public.interaction === "vertex") {
    canvas.onpointerdown = (event) => {
      const rect = canvas.getBoundingClientRect();
      const plot = plotFor(canvas, round, state.draft);
      const h = Math.round(plot.invX(event.clientX - rect.left));
      const k = Math.round(plot.invY(event.clientY - rect.top));
      state.draft.h = Math.max(-3, Math.min(3, h));
      state.draft.k = Math.max(-3, Math.min(3, k));
      render();
    };
  }
  const fire = () => submit({ a: state.draft.a, h: state.draft.h, k: state.draft.k });
  const launch = app.querySelector("#launch");
  const launchHud = app.querySelector("#launchHud");
  if (launch) launch.onclick = fire;
  if (launchHud) launchHud.onclick = fire;
}

function cellLabel(round, id) {
  return round.public.cells.find((cell) => cell.id === id)?.label || "?";
}

function opSymbol(op) {
  if (op === "-") return "−";
  if (op === "*") return "×";
  if (op === "/") return "÷";
  return "+";
}

function renderGridPlay() {
  const session = state.local;
  const round = session.rounds[session.roundIndex];
  if (session.phase === "finished") {
    app.innerHTML = `<section class="panel"><h1>${t("game.finish")}</h1><p>${gameTitle()}</p><p>${t("game.score")}: ${session.players.map((player) => `${player.name} ${player.score}`).join(" · ")}</p><button class="btn" id="again">${t("game.arcade")}</button></section>`;
    app.querySelector("#again").onclick = () => { state.view = "home"; render(); };
    return;
  }
  const solved = Boolean(state.feedback?.correct);
  const pick = state.gridPick;
  app.innerHTML = `
    <section class="play-layout">
      <div class="hud">
        <strong>${t("game.grid.title")}</strong>
        <span>${t("game.progress")} ${session.roundIndex + 1}/${session.settings.rounds}</span>
        <span>${t("game.score")}: ${session.players.map((player) => `${player.name} ${player.score}`).join(" · ")}</span>
        ${session.settings.mode === "versus" ? `<span>${t("game.turn")}: ${state.activePlayer === "local-2" ? "B" : "A"}</span>` : ""}
        <button class="quiet" id="pauseLocal">${state.pausedLocal ? t("game.resume") : t("game.pause")}</button>
        <button class="quiet" id="exitLocal">${t("game.exit")}</button>
      </div>
      <div class="panel" style="background-image:url('assets/number-grid-bg.jpg');background-size:cover">
        <div class="grid-board" style="grid-template-columns:repeat(${round.public.size}, minmax(64px, 88px))">
          ${round.public.cells.map((cell) => `<button class="grid-cell" data-cell="${cell.id}" aria-pressed="${[pick.aId, pick.bId, pick.cId].includes(cell.id)}" ${solved || state.pausedLocal ? "disabled" : ""}>${cell.label}</button>`).join("")}
        </div>
      </div>
      <div class="controls panel">
        <p>${t(round.public.promptKey)}</p>
        <div class="equation-slots">
          <span>${pick.aId ? cellLabel(round, pick.aId) : "?"}</span>
          <strong>${opSymbol(round.public.op)}</strong>
          <span>${pick.bId ? cellLabel(round, pick.bId) : "?"}</span>
          <strong>=</strong>
          <span>${pick.cId ? cellLabel(round, pick.cId) : "?"}</span>
        </div>
        ${state.feedback ? `<p class="feedback ${state.feedback.correct ? "ok" : "bad"}">${t(state.feedback.feedbackKey, state.feedback.feedbackVars)}</p>` : ""}
        <div class="row">
          ${!solved ? `<button class="btn" id="checkGrid">${t("game.grid.check")}</button><button class="quiet" id="clearGrid">${t("game.grid.clear")}</button>` : ""}
          ${state.feedback && !solved && session.settings.mode !== "versus" ? `<button class="quiet" id="reveal">${t("game.reveal")}</button>` : ""}
          ${solved && versusReady(session, round) ? `<button class="btn" id="next">${t("game.next")}</button>` : ""}
          ${state.feedback && session.settings.mode === "versus" && !versusReady(session, round) ? `<button class="btn" id="nextTurn">${t("game.nextTurn")}</button>` : ""}
        </div>
      </div>
    </section>`;
  app.querySelectorAll("[data-cell]").forEach((btn) => btn.onclick = () => {
    const id = btn.dataset.cell;
    if (pick.aId === id || pick.bId === id || pick.cId === id) {
      if (pick.cId === id) pick.cId = "";
      else if (pick.bId === id) pick.bId = "";
      else pick.aId = "";
    } else if (!pick.aId) pick.aId = id;
    else if (!pick.bId) pick.bId = id;
    else if (!pick.cId) pick.cId = id;
    render();
  });
  app.querySelector("#clearGrid")?.addEventListener("click", () => { state.gridPick = { aId: "", bId: "", cId: "" }; state.feedback = null; render(); });
  app.querySelector("#checkGrid")?.addEventListener("click", () => {
    try {
      const result = submitAnswer(session, state.activePlayer, { ...state.gridPick }, locale);
      state.feedback = result;
      beep(result.correct);
    } catch (error) {
      state.error = t("game.error");
    }
    render();
  });
  app.querySelector("#pauseLocal").onclick = () => { state.pausedLocal = !state.pausedLocal; render(); };
  app.querySelector("#exitLocal").onclick = () => { stopLoops(); state.view = "home"; state.local = null; render(); };
  app.querySelector("#reveal")?.addEventListener("click", () => {
    revealRound(session);
    const sample = round.answer.solutions[0];
    state.gridPick = { aId: sample.aId, bId: sample.bId, cId: sample.cId };
    state.feedback = { correct: true, feedbackKey: "game.grid.feedback.correct", feedbackVars: { equation: session.review.solution } };
    render();
  });
  app.querySelector("#next")?.addEventListener("click", () => {
    advanceSession(session);
    state.feedback = null;
    state.gridPick = { aId: "", bId: "", cId: "" };
    state.activePlayer = "local-1";
    render();
  });
  app.querySelector("#nextTurn")?.addEventListener("click", () => {
    state.activePlayer = "local-2";
    state.feedback = null;
    state.gridPick = { aId: "", bId: "", cId: "" };
    render();
  });
}

function ensureRocketStates() {
  const round = state.local.rounds[0];
  if (!state.rocket) state.rocket = createArcadeState(round);
  if (state.local.settings.mode === "versus" && !state.rocketB) state.rocketB = createArcadeState(round);
}

function finishRocketIfNeeded() {
  const session = state.local;
  if (!state.rocket?.finished) return;
  if (session.settings.mode === "versus" && state.rocketB && !state.rocketB.finished) return;
  if (session.players[0].answers[session.rounds[0].id]) return;
  submitAnswer(session, "local-1", { score: state.rocket.score, finished: true }, locale);
  if (session.settings.mode === "versus" && state.rocketB) submitAnswer(session, "local-2", { score: state.rocketB.score, finished: true }, locale);
  session.phase = "finished";
  session.review = { classScore: session.players.reduce((sum, player) => sum + player.score, 0) };
}

function renderRocketPlay() {
  const session = state.local;
  const round = session.rounds[0];
  if (session.phase === "finished") {
    stopLoops();
    app.innerHTML = `<section class="panel"><h1>${t("game.finish")}</h1><p>${gameTitle()}</p><p>${t("game.score")}: ${session.players.map((player) => `${player.name} ${player.score}`).join(" · ")}</p><button class="btn" id="again">${t("game.arcade")}</button></section>`;
    app.querySelector("#again").onclick = () => { state.view = "home"; render(); };
    return;
  }
  ensureRocketStates();
  const duel = session.settings.mode === "versus";
  app.innerHTML = `
    <section class="play-layout">
      <div class="hud">
        <strong>${t("game.rocket.title")}</strong>
        <span>${rocketRuleText(round)}</span>
        <span>${t("game.score")}: ${session.players.map((player) => `${player.name} ${player.score}`).join(" · ")}</span>
        <button class="quiet" id="pauseLocal">${state.pausedLocal ? t("game.resume") : t("game.pause")}</button>
        <button class="quiet" id="exitLocal">${t("game.exit")}</button>
      </div>
      <div class="rocket-stage ${duel ? "duel" : ""}">
        <canvas id="rocketA" class="scene"></canvas>
        ${duel ? `<canvas id="rocketB" class="scene"></canvas>` : ""}
      </div>
      <div class="controls panel">
        <p>${rocketRuleText(round)}</p>
        <div class="rocket-controls">
          <button class="btn" id="rocketLeft">${t("game.rocket.left")}</button>
          <button class="btn" id="rocketRight">${t("game.rocket.right")}</button>
          ${duel ? `<button class="quiet" id="rocketLeftB">A</button><button class="quiet" id="rocketRightB">D</button>` : ""}
        </div>
      </div>
    </section>`;
  const canvasA = document.getElementById("rocketA");
  const canvasB = document.getElementById("rocketB");
  stopLoops();
  state.rocketStop = startRocketLoop(canvasA, () => state.rocket, (dt) => {
    if (state.pausedLocal) return;
    const input = { left: state.rocketKeys.left, right: state.rocketKeys.right };
    stepArcade(state.rocket, dt, input);
    if (state.rocketB) stepArcade(state.rocketB, dt, { left: state.rocketKeys.leftB, right: state.rocketKeys.rightB });
    state.rocketKeys.left = false;
    state.rocketKeys.right = false;
    state.rocketKeys.leftB = false;
    state.rocketKeys.rightB = false;
    if (canvasB && state.rocketB) drawRocketScene(canvasB, state.rocketB, { labels: rocketLabels() });
    if (state.rocket.finished && (!state.rocketB || state.rocketB.finished)) {
      finishRocketIfNeeded();
      render();
    }
  }, { labels: rocketLabels() });
  const bindLane = (canvas, which) => {
    canvas.onpointerdown = (event) => {
      const rect = canvas.getBoundingClientRect();
      const lane = Math.max(0, Math.min(2, Math.floor(((event.clientX - rect.left) / rect.width) * 3)));
      const target = which === "B" ? state.rocketB : state.rocket;
      if (target) target.lane = lane;
    };
  };
  bindLane(canvasA, "A");
  if (canvasB) bindLane(canvasB, "B");
  app.querySelector("#rocketLeft").onclick = () => applyLane(state.rocket, -1);
  app.querySelector("#rocketRight").onclick = () => applyLane(state.rocket, 1);
  app.querySelector("#rocketLeftB")?.addEventListener("click", () => applyLane(state.rocketB, -1));
  app.querySelector("#rocketRightB")?.addEventListener("click", () => applyLane(state.rocketB, 1));
  app.querySelector("#pauseLocal").onclick = () => { state.pausedLocal = !state.pausedLocal; render(); };
  app.querySelector("#exitLocal").onclick = () => { stopLoops(); state.view = "home"; state.local = null; render(); };
}

function renderPlay() {
  const session = state.local;
  const round = session.rounds[session.roundIndex];
  const game = getGame(session.settings.gameId);
  if (game.interaction === "grid") { renderGridPlay(); return; }
  if (game.interaction === "arcade") { renderRocketPlay(); return; }
  if (session.phase === "finished") {
    const summary = session.review || {};
    app.innerHTML = `<section class="panel"><h1>${t("game.finish")}</h1>
      <p>${gameTitle()}</p>
      <p>${t("game.score")}: ${summary.classScore ?? session.players[0].score}</p>
      <p>${session.settings.rounds} ${t("game.progress").toLowerCase()}</p>
      <button class="btn" id="again">${t("game.arcade")}</button></section>`;
    app.querySelector("#again").onclick = () => { state.view = "home"; render(); };
    return;
  }
  const locked = Boolean(state.flight && !state.flightDone) || state.pausedLocal;
  const revealed = session.review?.roundId === round.id;
  const solved = Boolean((state.feedback?.correct || revealed) && state.flightDone);
  app.innerHTML = `
    <section class="play-layout">
      <div class="hud">
        <strong>${game.interaction === "mission" ? t(`game.mission.${round.public.mission}.title`) : t(game.titleKey)}</strong>
        <span>${t("game.progress")} ${session.roundIndex + 1}/${session.settings.rounds}</span>
        <span>${t("game.score")}: ${session.players.map((player) => `${player.name} ${player.score}`).join(" · ")}</span>
        ${session.settings.mode === "versus" ? `<span>${t("game.turn")}: ${state.activePlayer === "local-2" ? "B" : "A"}</span>` : ""}
        ${game.interaction === "mission" && !solved ? `<button class="btn" id="launchHud" ${locked ? "disabled" : ""}>${t("game.launch")}</button>` : ""}
        <button class="quiet" id="pauseLocal">${state.pausedLocal ? t("game.resume") : t("game.pause")}</button>
        <button class="quiet" id="exitLocal">${t("game.exit")}</button>
      </div>
      ${game.interaction === "mission" ? `<canvas id="curve" class="scene"></canvas>` : `<div class="panel"><strong>${round.public?.prompt || round.prompt}</strong></div>`}
      <div class="controls panel">
        ${state.feedback && (!state.flight || state.flightDone) ? `<p class="feedback ${state.feedback.correct ? "ok" : "bad"}">${t(state.feedback.feedbackKey, state.feedback.feedbackVars)}</p>` : ""}
        ${game.interaction === "mission" && !solved ? missionControls(round, locked) : ""}
        ${game.interaction !== "mission" ? `<div class="row"><input id="value" inputmode="decimal" value="${state.draft.value}"><button class="btn" id="submitNum">${t("game.submit")}</button></div>` : ""}
        ${state.error ? `<p class="feedback bad">${state.error}</p>` : ""}
        <div class="row">
          ${state.feedback && state.flightDone && !solved && versusReady(session, round) ? `<button class="quiet" id="reveal">${t("game.reveal")}</button>` : ""}
          ${solved && versusReady(session, round) ? `<button class="btn" id="next">${t("game.next")}</button>` : ""}
          ${state.feedback && state.flightDone && session.settings.mode === "versus" && !versusReady(session, round) ? `<button class="btn" id="nextTurn">${t("game.nextTurn")}</button>` : ""}
        </div>
      </div>
    </section>`;
  const canvas = document.getElementById("curve");
  if (canvas) mountCurve(canvas, round, state.draft);
  if (game.interaction === "mission" && !solved) {
    bindMissionControls(round, canvas, (answer) => {
      try {
        const result = submitAnswer(session, state.activePlayer, answer, locale);
        state.feedback = result;
        state.flight = { params: answer, correct: result.correct, roundId: round.id };
        state.flightDone = false;
        state.error = "";
        beep(result.correct);
      } catch (error) {
        state.flight = null;
        state.error = String(error.message) === "time-up" ? t("game.timeUp") : t("game.error");
      }
      render();
    });
  } else if (game.interaction !== "mission") {
    app.querySelector("#submitNum").onclick = () => {
      try {
        const result = submitAnswer(session, "local-1", { value: app.querySelector("#value").value }, locale);
        state.feedback = result;
        state.error = "";
        beep(result.correct);
      } catch (error) {
        state.error = String(error.message) === "time-up" ? t("game.timeUp") : t("game.error");
      }
      render();
    };
  }
  app.querySelector("#pauseLocal").onclick = () => { state.pausedLocal = !state.pausedLocal; render(); };
  app.querySelector("#exitLocal").onclick = () => { stopLoops(); state.view = "home"; state.local = null; render(); };
  app.querySelector("#reveal")?.addEventListener("click", () => {
    revealRound(session);
    if (game.interaction === "mission") {
      state.flight = { params: round.answer, correct: true, roundId: round.id };
      state.flightDone = false;
    }
    render();
  });
  app.querySelector("#next")?.addEventListener("click", () => {
    advanceSession(session);
    state.feedback = null;
    state.flight = null;
    state.flightDone = false;
    state.activePlayer = "local-1";
    resetDraft();
    render();
  });
  app.querySelector("#nextTurn")?.addEventListener("click", () => {
    state.activePlayer = "local-2";
    state.feedback = null;
    state.flight = null;
    state.flightDone = false;
    resetDraft();
    render();
  });
}

function versusReady(session, round) {
  if (session.settings.mode !== "versus") return true;
  return session.players.every((player) => player.answers[round.id]);
}

async function hostClassroom() {
  const settings = localSettings();
  settings.mode = state.mode === "single" || state.mode === "versus" ? "classroom" : state.mode;
  const res = await fetch("/api/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ settings }) });
  const data = await res.json();
  state.remote = data;
  state.role = "teacher";
  state.error = "";
  state.view = "lobby";
  sessionStorage.setItem("numio-game-teacher", JSON.stringify({ code: data.code, teacherToken: data.teacherToken, qr: data.qr, joinUrl: data.joinUrl }));
  connect(data.code, null);
  render();
}

function connect(code, join) {
  if (state.ws) state.ws.close();
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  state.ws = ws;
  ws.onopen = () => {
    if (join) ws.send(JSON.stringify({ type: "join", code, name: join.name, playerId: join.playerId, reconnectToken: join.reconnectToken }));
    else ws.send(JSON.stringify({ type: "watch", code }));
  };
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.session) {
      state.remote = { ...(state.remote || {}), session: msg.session, code };
      if (msg.playerId) {
        state.remote.playerId = msg.playerId;
        state.remote.reconnectToken = msg.reconnectToken;
        localStorage.setItem("numio-game-reconnect", JSON.stringify({ code, playerId: msg.playerId, reconnectToken: msg.reconnectToken, name: state.nick }));
      }
      state.error = "";
      if (msg.session.phase === "lobby") state.view = "lobby";
      else if (msg.session.phase === "finished") state.view = "done";
      else {
        if (state.view !== "remote-play" || state.flight?.roundId !== msg.session.round?.id) {
          resetDraft();
          if (state.flight?.roundId !== msg.session.round?.id) {
            state.flight = null;
            state.flightDone = false;
            state.feedback = null;
          }
        }
        state.view = "remote-play";
      }
      render();
    }
    if (msg.type === "result") {
      state.feedback = msg.result;
      if (msg.result.flight) {
        state.flight = { params: msg.result.flight, correct: msg.result.correct, roundId: state.remote?.session?.round?.id };
        state.flightDone = false;
      }
      beep(msg.result.correct);
      render();
    }
    if (msg.type === "error") {
      state.error = msg.error === "no-players" ? t("game.needPlayers") : msg.error === "time-up" ? t("game.timeUp") : t("game.error");
      render();
    }
  };
  ws.onclose = () => {
    const saved = JSON.parse(localStorage.getItem("numio-game-reconnect") || "null");
    if (saved && saved.code === code) setTimeout(() => connect(code, saved), 800);
  };
}

function joinClassroom() {
  state.role = "student";
  const saved = JSON.parse(localStorage.getItem("numio-game-reconnect") || "null");
  connect(state.joinCode, { name: state.nick || "Elev", playerId: saved?.code === state.joinCode ? saved.playerId : undefined, reconnectToken: saved?.code === state.joinCode ? saved.reconnectToken : undefined });
}

async function teacher(action, extra = {}) {
  const res = await fetch("/api/teacher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: state.remote.code, teacherToken: state.remote.teacherToken, action, ...extra }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    state.error = data.error === "no-players" ? t("game.needPlayers") : t("game.error");
    render();
    return;
  }
  state.error = "";
  if (data.session) state.remote = { ...state.remote, session: data.session };
}

function renderLobby() {
  const session = state.remote.session;
  app.innerHTML = `<section class="panel">
    <h1>${t("game.lobby")}</h1>
    <div class="code">${session.code}</div>
    ${state.remote.qr ? `<div class="qr">${state.remote.qr}</div>` : ""}
    <p>${t("game.privacy")}</p>
    <div class="players">${session.players.map((p) => `<span class="chip">${p.name}${p.connected ? "" : " …"}${state.role === "teacher" ? ` <button class="quiet" data-remove="${p.id}">${t("game.remove")}</button>` : ""}</span>`).join("")}</div>
    ${state.error ? `<p class="feedback bad">${state.error}</p>` : ""}
    ${state.role === "teacher" ? `<div class="row" style="margin-top:12px"><button class="btn" id="go">${t("game.start")}</button></div>` : `<p>${t("game.wait")}</p>`}
  </section>`;
  app.querySelector("#go")?.addEventListener("click", () => teacher("start"));
  app.querySelectorAll("[data-remove]").forEach((btn) => btn.onclick = () => teacher("remove", { playerId: btn.dataset.remove }));
}

function renderRemotePlay() {
  const session = state.remote.session;
  const round = session.round;
  const game = getGame(session.settings.gameId);
  if (!round) { renderLobby(); return; }
  const student = state.role === "student";
  app.innerHTML = `<section class="play-layout ${student ? "student" : ""}">
    <div class="hud"><strong>${game.interaction === "mission" ? t(`game.mission.${round.public.mission}.title`) : t(game.titleKey)}</strong><span>${session.roundIndex + 1}/${session.roundCount}</span><span>${session.paused ? t("game.pause") : ""}</span></div>
    ${game.interaction === "mission" ? `<canvas id="curve" class="scene"></canvas>` : game.interaction === "grid" ? `<div class="panel"><div class="grid-board" id="remoteGrid" style="grid-template-columns:repeat(${round.public.size}, minmax(56px, 80px))">${(round.public.cells || []).map((cell) => `<button class="grid-cell" data-cell="${cell.id}">${cell.label}</button>`).join("")}</div></div>` : `<p><strong>${round.public.prompt || rocketRuleText(round)}</strong></p>`}
    ${session.paused ? `<p class="feedback">${t("game.pause")}</p>` : ""}
    ${student && !session.paused && session.phase === "playing" && game.interaction === "mission" ? `<div class="panel">${missionControls({ public: round.public, level: round.level, promptKey: round.public.promptKey }, false)}</div>` : ""}
    ${student && !session.paused && session.phase === "playing" && game.interaction === "grid" ? `<div class="row"><button class="btn" id="checkGrid">${t("game.grid.check")}</button></div>` : ""}
    ${student && !session.paused && session.phase === "playing" && game.interaction !== "mission" && game.interaction !== "grid" && game.interaction !== "arcade" ? `<div class="row"><input id="value" inputmode="decimal"><button class="btn" id="submitNum">${t("game.submit")}</button></div>` : ""}
    ${!student ? `<p>${t("game.players")}: ${session.players.filter((p) => p.answered).length}/${session.players.length}</p>` : ""}
    ${state.feedback && (!state.flight || state.flightDone) ? `<p class="feedback ${state.feedback.correct ? "ok" : "bad"}">${t(state.feedback.feedbackKey, state.feedback.feedbackVars)}</p>` : ""}
    ${state.error ? `<p class="feedback bad">${state.error}</p>` : ""}
    ${state.role === "teacher" ? `<div class="row">
      <button class="quiet" id="pause">${session.paused ? t("game.resume") : t("game.pause")}</button>
      <button class="quiet" id="reveal">${t("game.reveal")}</button>
      <button class="quiet" id="repeat">${t("game.repeat")}</button>
      <button class="btn" id="next">${t("game.next")}</button>
    </div>` : ""}
  </section>`;
  const canvas = document.getElementById("curve");
  if (canvas) mountCurve(canvas, { public: round.public }, state.draft);
  if (student && game.interaction === "mission") {
    bindMissionControls({ public: round.public, level: round.level }, canvas, (answer) => {
      state.ws.send(JSON.stringify({ type: "answer", code: session.code, playerId: state.remote.playerId, answer, locale }));
    });
  }
  app.querySelector("#submitNum")?.addEventListener("click", () => state.ws.send(JSON.stringify({ type: "answer", code: session.code, playerId: state.remote.playerId, answer: { value: app.querySelector("#value").value }, locale })));
  if (student && game.interaction === "grid") {
    app.querySelectorAll("[data-cell]").forEach((btn) => btn.onclick = () => {
      const id = btn.dataset.cell;
      const pick = state.gridPick;
      if (!pick.aId) pick.aId = id;
      else if (!pick.bId && pick.aId !== id) pick.bId = id;
      else if (!pick.cId && pick.aId !== id && pick.bId !== id) pick.cId = id;
      btn.setAttribute("aria-pressed", "true");
    });
    app.querySelector("#checkGrid")?.addEventListener("click", () => state.ws.send(JSON.stringify({ type: "answer", code: session.code, playerId: state.remote.playerId, answer: { ...state.gridPick }, locale })));
  }
  app.querySelector("#pause")?.addEventListener("click", () => teacher(session.paused ? "resume" : "pause"));
  app.querySelector("#reveal")?.addEventListener("click", () => teacher("reveal"));
  app.querySelector("#repeat")?.addEventListener("click", () => teacher("repeat"));
  app.querySelector("#next")?.addEventListener("click", () => { state.feedback = null; teacher("next"); });
}

function renderDone() {
  const session = state.remote.session;
  app.innerHTML = `<section class="panel"><h1>${t("game.finish")}</h1>
    <p>${t("game.score")}: ${session.review?.classScore ?? 0}</p>
    <button class="btn" id="again">${t("game.arcade")}</button></section>`;
  app.querySelector("#again").onclick = () => { state.view = "home"; render(); };
}

function render() {
  applyChrome();
  if (state.view !== "intro" && state.introStop) {
    state.introStop();
    state.introStop = null;
  }
  if (state.view === "home") renderHome();
  else if (state.view === "intro") renderIntro();
  else if (state.view === "setup") renderSetup();
  else if (state.view === "play") renderPlay();
  else if (state.view === "lobby") renderLobby();
  else if (state.view === "remote-play") renderRemotePlay();
  else if (state.view === "done") renderDone();
}

langSel.onchange = () => { locale = langSel.value; localStorage.setItem("mathetavle-lang", locale); render(); };
document.getElementById("fullBtn").onclick = () => document.documentElement.requestFullscreen?.();
document.getElementById("soundBtn").onclick = () => { state.sound = !state.sound; render(); };
if (state.joinCode) state.view = "home";
const savedTeacher = JSON.parse(sessionStorage.getItem("numio-game-teacher") || "null");
const savedStudent = JSON.parse(localStorage.getItem("numio-game-reconnect") || "null");
if (!state.joinCode && savedTeacher?.code && savedTeacher?.teacherToken) {
  state.remote = savedTeacher;
  state.role = "teacher";
  state.view = "lobby";
  connect(savedTeacher.code, null);
} else if (state.joinCode && savedStudent?.code === state.joinCode) {
  state.nick = savedStudent.name || state.nick;
  joinClassroom();
}
render();
window.addEventListener("resize", () => {
  if (state.view === "play" || state.view === "remote-play" || state.view === "intro") render();
});
window.addEventListener("keydown", (event) => {
  if (state.view !== "play" || state.gameId !== "rocket-rush") return;
  if (event.key === "ArrowLeft") { event.preventDefault(); applyLane(state.rocket, -1); }
  if (event.key === "ArrowRight") { event.preventDefault(); applyLane(state.rocket, 1); }
  if (event.key === "a" || event.key === "A") applyLane(state.rocketB || state.rocket, -1);
  if (event.key === "d" || event.key === "D") applyLane(state.rocketB || state.rocket, 1);
});
