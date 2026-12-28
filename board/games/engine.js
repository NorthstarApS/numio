import { getGame } from "./registry.js";
import { mulberry32 } from "./rng.js";

export const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
export const CODE_TTL_MS = 2 * 60 * 60 * 1000;

export function makeCode(rand = Math.random) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i += 1) code += alphabet[Math.floor(rand() * alphabet.length)];
  return code;
}

export function defaultSettings(overrides = {}) {
  return {
    gameId: "curve-lab",
    level: 1,
    rounds: 5,
    secondsPerRound: 0,
    showLeaderboard: false,
    sound: false,
    mode: "single",
    progression: "manual",
    teams: false,
    cooperativeGoal: 400,
    locale: "da",
    mission: "",
    practice: false,
    ...overrides,
  };
}

export function createSession({ code, teacherToken, settings, now = Date.now() }) {
  const clean = defaultSettings(settings);
  getGame(clean.gameId);
  return {
    code,
    teacherToken,
    settings: clean,
    phase: "lobby",
    roundIndex: -1,
    rounds: [],
    players: [],
    teams: [],
    createdAt: now,
    updatedAt: now,
    endsAt: now + CODE_TTL_MS,
    paused: false,
    review: null,
    roundStartedAt: null,
  };
}

export function publicSession(session) {
  const round = session.rounds[session.roundIndex] || null;
  return {
    code: session.code,
    phase: session.phase,
    settings: session.settings,
    roundIndex: session.roundIndex,
    roundCount: session.settings.rounds,
    paused: session.paused,
    players: session.players.map((player) => ({
      id: player.id,
      name: player.name,
      teamId: player.teamId,
      score: player.score,
      connected: player.connected,
      answered: Boolean(round && player.answers[round.id]),
    })),
    teams: session.teams,
    round: round ? { id: round.id, gameId: round.gameId, level: round.level, public: round.public, prompt: round.prompt || null } : null,
    review: session.review,
    endsAt: session.endsAt,
    roundStartedAt: session.roundStartedAt,
  };
}

function nextRound(session) {
  const game = getGame(session.settings.gameId);
  const seed = (session.createdAt + session.roundIndex * 97 + 13) >>> 0;
  const rand = mulberry32(seed);
  return game.createRound({
    level: session.settings.level,
    seed,
    locale: session.settings.locale,
    rand,
    mission: session.settings.mission,
    practice: Boolean(session.settings.practice),
  });
}

export function removePlayer(session, playerId) {
  if (session.phase !== "lobby") throw new Error("lobby-closed");
  session.players = session.players.filter((player) => player.id !== playerId);
  session.updatedAt = Date.now();
}

export function addPlayer(session, { id, name, reconnectToken }) {
  const existing = session.players.find((player) => player.reconnectToken === reconnectToken);
  if (existing) {
    existing.connected = true;
    existing.name = name || existing.name;
    session.updatedAt = Date.now();
    return existing;
  }
  if (session.phase !== "lobby") throw new Error("lobby-closed");
  if (session.players.length >= 40) throw new Error("session-full");
  const player = {
    id,
    name: String(name || "").trim().slice(0, 18) || "Elev",
    reconnectToken,
    teamId: null,
    score: 0,
    connected: true,
    answers: {},
  };
  session.players.push(player);
  session.updatedAt = Date.now();
  return player;
}

export function assignTeams(session, mode = "auto") {
  if (!session.settings.teams && session.settings.mode !== "team") return;
  if (mode === "auto" || session.teams.length === 0) {
    session.teams = [
      { id: "A", name: "Hold A", score: 0 },
      { id: "B", name: "Hold B", score: 0 },
    ];
    session.players.forEach((player, index) => {
      player.teamId = index % 2 === 0 ? "A" : "B";
    });
  }
  recomputeTeamScores(session);
}

export function startSession(session) {
  if (session.players.length < 1 && session.settings.mode === "classroom") throw new Error("no-players");
  if (session.settings.mode === "team") assignTeams(session, "auto");
  session.phase = "playing";
  session.roundIndex = 0;
  session.rounds = [nextRound(session)];
  session.paused = false;
  session.review = null;
  session.roundStartedAt = Date.now();
  session.updatedAt = Date.now();
  return session;
}

export function submitAnswer(session, playerId, answer, locale) {
  if ((session.phase !== "playing" && session.phase !== "review") || session.paused) throw new Error("not-playing");
  const player = session.players.find((item) => item.id === playerId);
  if (!player) throw new Error("unknown-player");
  const round = session.rounds[session.roundIndex];
  if (!round) throw new Error("no-round");
  if (session.settings.secondsPerRound > 0 && session.roundStartedAt && Date.now() - session.roundStartedAt > session.settings.secondsPerRound * 1000) {
    throw new Error("time-up");
  }
  const previous = player.answers[round.id];
  if (previous?.correct) return previous;
  const game = getGame(session.settings.gameId);
  const result = game.evaluate(round, answer, locale || session.settings.locale);
  if (previous) player.score -= previous.points;
  player.answers[round.id] = result;
  player.score += result.points;
  recomputeTeamScores(session);
  session.updatedAt = Date.now();
  return result;
}

export function pauseSession(session, paused) {
  session.paused = Boolean(paused);
  session.phase = session.paused ? "paused" : "playing";
  session.updatedAt = Date.now();
}

export function revealRound(session) {
  const round = session.rounds[session.roundIndex];
  if (!round) return null;
  const game = getGame(session.settings.gameId);
  const sample = game.evaluate(round, round.answer ?? { value: round.answer }, session.settings.locale);
  session.review = {
    solution: sample.solution,
    roundId: round.id,
  };
  session.phase = "review";
  session.updatedAt = Date.now();
  return session.review;
}

export function advanceSession(session) {
  if (session.roundIndex + 1 >= session.settings.rounds) {
    session.phase = "finished";
    session.review = buildSummary(session);
    session.endsAt = Date.now() + SESSION_TTL_MS;
    session.updatedAt = Date.now();
    return session;
  }
  session.roundIndex += 1;
  session.rounds.push(nextRound(session));
  session.phase = "playing";
  session.paused = false;
  session.review = null;
  session.roundStartedAt = Date.now();
  for (const player of session.players) {
    /* answers stay keyed by round id */
  }
  session.updatedAt = Date.now();
  return session;
}

export function repeatRound(session) {
  const round = session.rounds[session.roundIndex];
  if (!round) return;
  for (const player of session.players) {
    const previous = player.answers[round.id];
    if (previous) player.score -= previous.points;
    delete player.answers[round.id];
  }
  recomputeTeamScores(session);
  session.phase = "playing";
  session.paused = false;
  session.review = null;
  session.roundStartedAt = Date.now();
  session.updatedAt = Date.now();
}

function recomputeTeamScores(session) {
  for (const team of session.teams) {
    team.score = session.players.filter((player) => player.teamId === team.id).reduce((sum, player) => sum + player.score, 0);
  }
}

function buildSummary(session) {
  const ranked = [...session.players].sort((a, b) => b.score - a.score).map((player) => ({
    name: player.name,
    score: player.score,
    teamId: player.teamId,
  }));
  const classScore = session.players.reduce((sum, player) => sum + player.score, 0);
  return {
    ranked: session.settings.showLeaderboard ? ranked : [],
    classScore,
    cooperativeMet: session.settings.mode === "cooperative" ? classScore >= session.settings.cooperativeGoal : null,
    teams: session.teams,
  };
}

export function expireSessions(store, now = Date.now()) {
  for (const [code, session] of store) {
    if (session.endsAt <= now) store.delete(code);
  }
}
