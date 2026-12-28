import { mulberry32, pick, randInt } from "./rng.js";

const PRIMES_UNDER_50 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
const COMPOSITES_UNDER_50 = [];
for (let n = 1; n < 50; n += 1) {
  if (!PRIMES_UNDER_50.includes(n)) COMPOSITES_UNDER_50.push(n);
}

const START_ENERGY = 3;
const ROCKET_ROW = 1;
const SPAWN_GAP_MS = 1450;
const LANE_COUNT = 3;

function clampLevel(level) {
  const n = Number(level) || 1;
  return Math.min(6, Math.max(1, Math.round(n)));
}

function durationFor(level, practice) {
  if (practice) return 24000;
  return 28000 + clampLevel(level) * 2500;
}

function speedFor(level) {
  return 0.22 + clampLevel(level) * 0.035;
}

function isPrime(n) {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

function makeExpression(rand) {
  const kind = pick(rand, ["add", "sub", "mul"]);
  if (kind === "mul") {
    const a = randInt(rand, 2, 9);
    const b = randInt(rand, 2, 9);
    return { expression: `${a} × ${b}`, target: a * b };
  }
  if (kind === "sub") {
    const a = randInt(rand, 8, 24);
    const b = randInt(rand, 2, a - 1);
    return { expression: `${a} − ${b}`, target: a - b };
  }
  const a = randInt(rand, 4, 18);
  const b = randInt(rand, 3, 16);
  return { expression: `${a} + ${b}`, target: a + b };
}

function buildRule(level, rand) {
  const lv = clampLevel(level);
  if (lv === 1) {
    const table = randInt(rand, 2, 5);
    return {
      type: "multiple",
      table,
      ruleKey: "game.rocket.rule.multiple",
      rule: `Collect multiples of ${table}`,
    };
  }
  if (lv === 2) {
    const table = randInt(rand, 6, 10);
    return {
      type: "multiple",
      table,
      ruleKey: "game.rocket.rule.multiple",
      rule: `Collect multiples of ${table}`,
    };
  }
  if (lv === 3) {
    const even = rand() < 0.5;
    return {
      type: "parity",
      even,
      ruleKey: even ? "game.rocket.rule.even" : "game.rocket.rule.odd",
      rule: even ? "Collect even numbers" : "Collect odd numbers",
    };
  }
  if (lv === 4) {
    return {
      type: "prime",
      max: 50,
      ruleKey: "game.rocket.rule.prime",
      rule: "Collect primes under 50",
    };
  }
  if (lv === 5) {
    const table = randInt(rand, 1, 12);
    return {
      type: "multiple",
      table,
      mixed: true,
      ruleKey: "game.rocket.rule.mixed",
      rule: `Collect multiples of ${table}`,
    };
  }
  const expr = makeExpression(rand);
  return {
    type: "target",
    target: expr.target,
    expression: expr.expression,
    ruleKey: "game.rocket.rule.target",
    rule: `Collect ${expr.expression}`,
  };
}

function correctPool(rule) {
  if (rule.type === "multiple") {
    const table = Math.max(1, Number(rule.table) || 1);
    const values = [];
    for (let k = 1; k <= 12; k += 1) values.push(table * k);
    return values;
  }
  if (rule.type === "parity") {
    const values = [];
    for (let n = 1; n <= 40; n += 1) {
      if (rule.even ? n % 2 === 0 : n % 2 === 1) values.push(n);
    }
    return values;
  }
  if (rule.type === "prime") return PRIMES_UNDER_50.slice();
  if (rule.type === "target") return [Number(rule.target)];
  return [2, 4, 6, 8];
}

function wrongPool(rule) {
  const correct = new Set(correctPool(rule));
  if (rule.type === "prime") return COMPOSITES_UNDER_50.filter((n) => n > 1);
  if (rule.type === "target") {
    const target = Number(rule.target);
    const values = [];
    for (let d = -8; d <= 8; d += 1) {
      const n = target + d;
      if (n > 0 && n !== target) values.push(n);
    }
    return values;
  }
  if (rule.type === "multiple" && Number(rule.table) === 1) {
    return [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5];
  }
  const values = [];
  const max = rule.type === "parity" ? 40 : Math.max(24, (Number(rule.table) || 5) * 12);
  for (let n = 1; n <= max; n += 1) {
    if (!correct.has(n)) values.push(n);
  }
  return values.length ? values : [1, 3, 5, 7];
}

export function isCorrectValue(rule, value) {
  const n = Number(value);
  if (!rule || !Number.isFinite(n)) return false;
  if (rule.type === "multiple") {
    const table = Number(rule.table);
    return Number.isInteger(n) && n > 0 && table > 0 && n % table === 0;
  }
  if (rule.type === "parity") {
    if (!Number.isInteger(n)) return false;
    return rule.even ? n % 2 === 0 : Math.abs(n % 2) === 1;
  }
  if (rule.type === "prime") {
    const max = Number(rule.max) || 50;
    return Number.isInteger(n) && n > 1 && n < max && isPrime(n);
  }
  if (rule.type === "target") return n === Number(rule.target);
  return false;
}

export function makeWave(rule, rand) {
  const roll = typeof rand === "function" ? rand : mulberry32(Number(rand) || 1);
  const goods = correctPool(rule);
  const bads = wrongPool(rule);
  const correctLane = Math.floor(roll() * LANE_COUNT);
  const objects = [];
  for (let lane = 0; lane < LANE_COUNT; lane += 1) {
    const wantCorrect = lane === correctLane || roll() < 0.28;
    const pool = wantCorrect ? goods : bads;
    const value = pick(roll, pool);
    objects.push({
      id: `w-${lane}-${Math.floor(roll() * 1e9)}`,
      lane,
      value,
      y: 0,
      speed: 0.26 + roll() * 0.1,
      resolved: false,
    });
  }
  return objects;
}

function waveRand(seed, waveIndex) {
  return mulberry32(((seed >>> 0) + (waveIndex + 1) * 9973) >>> 0);
}

function spawnWave(state) {
  const wave = makeWave(state.rule, waveRand(state.seed, state.waveIndex));
  const speed = speedFor(state.level);
  for (const item of wave) {
    state.objects.push({
      ...item,
      id: `${state.waveIndex}-${item.id}`,
      speed: speed + (item.speed - 0.26) * 0.35,
      y: -0.04,
    });
  }
  state.waveIndex += 1;
  state.lastWave = wave.map((item) => item.value);
}

function cloneRule(rule) {
  return rule ? { ...rule } : { type: "multiple", table: 2 };
}

function readPractice(round) {
  return Boolean(round?.practice || round?.public?.practice);
}

function readRule(round) {
  return cloneRule(round?.rule || round?.public?.rule);
}

function readSeed(round) {
  if (Number.isFinite(round?.seed)) return round.seed >>> 0;
  if (Number.isFinite(round?.public?.seed)) return round.public.seed >>> 0;
  const id = String(round?.id || "1");
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function finishIfNeeded(state) {
  const timedOut = state.elapsed >= state.durationMs;
  const drained = !state.practice && state.energy <= 0;
  if (timedOut || drained) {
    state.running = false;
    state.finished = true;
  }
}

function resolveObject(state, object) {
  if (object.resolved) return;
  object.resolved = true;
  if (object.lane !== state.lane) {
    if (isCorrectValue(state.rule, object.value)) state.combo = 0;
    return;
  }
  if (isCorrectValue(state.rule, object.value)) {
    state.score += 10 + state.combo;
    state.combo += 1;
    state.collect = true;
    state.collectMs = 220;
    state.hit = false;
    return;
  }
  if (!state.practice) state.energy -= 1;
  state.combo = 0;
  state.hit = true;
  state.hitMs = 280;
  state.collect = false;
}

function applyInput(state, input) {
  if (input == null || input === 0) return;
  if (typeof input === "number") {
    applyLane(state, input);
    return;
  }
  if (typeof input !== "object") return;
  if (input.dir) applyLane(state, input.dir);
  if (input.left) applyLane(state, -1);
  if (input.right) applyLane(state, 1);
  if (Number.isInteger(input.lane)) {
    state.lane = Math.max(0, Math.min(LANE_COUNT - 1, input.lane));
  }
}

function normalizeDt(dt) {
  const raw = Number(dt);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const ms = raw <= 1 ? raw * 1000 : raw;
  return Math.min(48, ms);
}

export function applyLane(state, dir) {
  if (!state || state.finished || state.running === false) return state;
  const step = dir < 0 ? -1 : dir > 0 ? 1 : 0;
  state.lane = Math.max(0, Math.min(LANE_COUNT - 1, (state.lane || 0) + step));
  return state;
}

export function createArcadeState(round = {}) {
  const practice = readPractice(round);
  const level = clampLevel(round.level || round.public?.level || 1);
  const state = {
    lane: 1,
    score: 0,
    combo: 0,
    energy: START_ENERGY,
    objects: [],
    elapsed: 0,
    running: true,
    finished: false,
    practice,
    collect: false,
    hit: false,
    collectMs: 0,
    hitMs: 0,
    rule: readRule(round),
    durationMs: Number(round.public?.durationMs || round.durationMs) || durationFor(level, practice),
    seed: readSeed(round),
    waveIndex: 0,
    spawnTimer: 0,
    level,
    lastWave: [],
  };
  spawnWave(state);
  return state;
}

export function stepArcade(state, dt, input) {
  if (!state) return state;
  state.collect = false;
  state.hit = false;
  if (!state.running || state.finished) return state;

  applyInput(state, input);
  const stepMs = normalizeDt(dt);
  state.elapsed += stepMs;
  state.spawnTimer += stepMs;
  if (state.collectMs > 0) state.collectMs = Math.max(0, state.collectMs - stepMs);
  if (state.hitMs > 0) state.hitMs = Math.max(0, state.hitMs - stepMs);

  const travel = stepMs / 1000;
  for (const object of state.objects) {
    if (object.resolved) continue;
    object.y += (object.speed || speedFor(state.level)) * travel;
    if (object.y >= ROCKET_ROW) resolveObject(state, object);
  }
  state.objects = state.objects.filter((object) => !object.resolved && object.y < ROCKET_ROW + 0.08);

  if (state.spawnTimer >= SPAWN_GAP_MS && state.elapsed < state.durationMs) {
    state.spawnTimer = 0;
    spawnWave(state);
  }

  finishIfNeeded(state);
  return state;
}

export const rocketRush = {
  id: "rocket-rush",
  titleKey: "game.rocket.title",
  summaryKey: "game.rocket.summary",
  goalKey: "game.rocket.goal",
  interaction: "arcade",
  levels: [1, 2, 3, 4, 5, 6],
  grades: "4-7",
  topic: "tables",
  modes: ["single", "versus", "classroom", "team"],
  art: "assets/rocket-rush-card.jpg",
  createRound({ level = 1, seed = 1, rand, practice = false } = {}) {
    const lv = clampLevel(level);
    const roll = typeof rand === "function" ? rand : mulberry32(Number(seed) || 1);
    const built = buildRule(lv, roll);
    const isPractice = Boolean(practice);
    const durationMs = durationFor(lv, isPractice);
    const rule = { type: built.type };
    if (built.table != null) rule.table = built.table;
    if (built.even != null) rule.even = built.even;
    if (built.max != null) rule.max = built.max;
    if (built.mixed) rule.mixed = true;
    if (built.target != null) rule.target = built.target;
    if (built.expression) rule.expression = built.expression;
    return {
      id: `rocket-${seed}-${lv}${isPractice ? "-practice" : ""}`,
      gameId: "rocket-rush",
      level: lv,
      seed: Number(seed) >>> 0,
      practice: isPractice,
      rule,
      public: {
        ruleKey: built.ruleKey,
        rule,
        ruleText: built.rule,
        lanes: 3,
        durationMs,
        practice: isPractice,
        level: lv,
        seed: Number(seed) >>> 0,
      },
    };
  },
  evaluate(round, answer) {
    const score = Number(answer?.score);
    const finished = Boolean(answer?.finished);
    const points = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0;
    return {
      correct: finished && points > 0,
      points,
      feedbackKey: finished ? "game.rocket.feedback.done" : "game.rocket.feedback.flying",
      feedbackVars: { score: String(points) },
      solution: round?.public?.ruleText || round?.public?.ruleKey || "",
    };
  },
};
