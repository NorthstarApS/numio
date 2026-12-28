import { formatCoeff, formatEquation, hitsTarget, parabolaY } from "./parabola.js";
import { pick } from "./rng.js";

export const MISSIONS = ["orbital", "hydro", "bridge", "cave"];

const TASKS = {
  orbital: ["gates", "dock", "repair", "scan", "relay"],
  hydro: ["fill", "arc", "aim", "overflow", "tower"],
  bridge: ["span", "crown", "fit", "pier", "keystone"],
  cave: ["crystals", "passage", "exit", "shaft", "vault"],
};

function signedA(mission, a) {
  if (mission === "hydro" || mission === "bridge") return -Math.abs(a);
  return a;
}

const VIEW_Y = {
  orbital: { min: -3.2, max: 3.2 },
  hydro: { min: -3.2, max: 2.8 },
  bridge: { min: -2.8, max: 2.6 },
  cave: { min: -2.4, max: 2.8 },
};

function levelParams(level, rand, mission) {
  if (mission === "bridge") {
    if (level === 1) return { a: pick(rand, [-0.08, -0.06, -0.05]), h: 0, k: 0 };
    if (level === 2) return { a: pick(rand, [-0.08, -0.06, -0.05]), h: 0, k: pick(rand, [0, 1]) };
    if (level === 3) return { a: pick(rand, [-0.08, -0.06]), h: pick(rand, [-1, 1]), k: pick(rand, [0, 1]) };
    return { a: pick(rand, [-0.08, -0.06]), h: pick(rand, [-1, 1]), k: pick(rand, [0, 1]) };
  }
  if (mission === "hydro") {
    if (level === 1) return { a: pick(rand, [-0.16, -0.14, -0.12, -0.1]), h: 0, k: 0 };
    if (level === 2) return { a: pick(rand, [-0.14, -0.12, -0.1]), h: 0, k: pick(rand, [-1, 1]) };
    if (level === 3) return { a: -0.1, h: pick(rand, [-1, 1]), k: 0 };
    return { a: pick(rand, [-0.12, -0.1]), h: pick(rand, [-1, 1]), k: pick(rand, [-1, 0, 1]) };
  }
  if (level === 1) {
    return { a: pick(rand, [-0.2, -0.15, -0.1, 0.1, 0.15, 0.2]), h: 0, k: 0 };
  }
  if (level === 2) {
    const a = signedA(mission, pick(rand, [0.1, 0.15, 0.2]));
    const k = pick(rand, [-1, 1]);
    return { a, h: 0, k };
  }
  if (level === 3) {
    const h = pick(rand, [-1, 1]);
    return { a: signedA(mission, 0.15), h, k: 0 };
  }
  const a = signedA(mission, pick(rand, [0.1, 0.15, 0.2]));
  const h = pick(rand, [-1, 1]);
  const k = pick(rand, [-1, 1]);
  return { a, h, k };
}

function checkpointsInView(mission, checkpoints) {
  const view = VIEW_Y[mission] || VIEW_Y.orbital;
  return checkpoints.every((point) => point.y >= view.min && point.y <= view.max);
}

function pointOn(params, x, id) {
  return { id, x, y: parabolaY(x, params.a, params.h, params.k) };
}

function checkpointsFor(mission, params, task) {
  if (mission === "hydro") {
    const basin = pointOn(params, 4, "basin");
    const arc = pointOn(params, params.h, "arc");
    const mid = pointOn(params, 2, "mid");
    const tower = pointOn(params, -2, "tower");
    if (task === "fill") return [mid, basin];
    if (task === "arc") return [arc, basin];
    if (task === "overflow") return [arc, mid, basin];
    if (task === "tower") return [tower, basin];
    return [pointOn(params, 0, "aim"), basin];
  }
  if (mission === "bridge") {
    const left = pointOn(params, -4, "left");
    const right = pointOn(params, 4, "right");
    const crown = { id: "crown", x: params.h, y: params.k };
    if (task === "span") return [left, right];
    if (task === "crown") return [crown, right];
    if (task === "pier") return [left, crown];
    if (task === "keystone") return [crown, pointOn(params, 4, "arch")];
    return [left, crown, right];
  }
  if (mission === "cave") {
    const a = pointOn(params, -1, "crystal-a");
    const b = pointOn(params, 2, "crystal-b");
    const c = pointOn(params, 0.5, "crystal-c");
    const shaft = pointOn(params, 1, "shaft");
    const exit = pointOn(params, 4, "exit");
    if (task === "crystals") return [a, b];
    if (task === "exit") return [b, exit];
    if (task === "shaft") return [a, shaft];
    if (task === "vault") return [a, c, b];
    return [a, b, exit];
  }
  const gateA = pointOn(params, -2, "gate-a");
  const gateB = pointOn(params, 1.5, "gate-b");
  const gateC = pointOn(params, 0, "gate-c");
  const satellite = pointOn(params, 4, "satellite");
  const beacon = pointOn(params, 2.5, "beacon");
  if (task === "gates") return [gateA, gateB];
  if (task === "dock") return [gateB, satellite];
  if (task === "scan") return [gateA, gateC, gateB];
  if (task === "relay") return [gateB, beacon, satellite];
  return [gateA, gateB, satellite];
}

function sameParams(a, b) {
  return a.a === b.a && a.h === b.h && a.k === b.k;
}

function hitsAll(params, checkpoints, tolerance = 0.12) {
  return checkpoints.every((point) => hitsTarget(params, point, tolerance));
}

function choicesFor(params, checkpoints, level, rand, locale, mission) {
  const items = [{ a: params.a, h: params.h, k: params.k, label: formatEquation(params, locale) }];
  let guard = 0;
  while (items.length < 4 && guard < 90) {
    guard += 1;
    const other = levelParams(level, rand, mission);
    if (sameParams(other, params) || hitsAll(other, checkpoints)) continue;
    if (items.some((item) => item.label === formatEquation(other, locale))) continue;
    items.push({ a: other.a, h: other.h, k: other.k, label: formatEquation(other, locale) });
  }
  const fallback = [
    { a: params.a + 0.05, h: params.h, k: params.k },
    { a: params.a - 0.05, h: params.h, k: params.k },
    { a: -params.a, h: params.h, k: params.k },
    { a: params.a, h: params.h, k: params.k + 1 },
    { a: params.a, h: params.h + 1, k: params.k },
  ];
  for (const other of fallback) {
    if (items.length >= 4) break;
    if (other.a === 0 || sameParams(other, params) || hitsAll(other, checkpoints)) continue;
    if (items.some((item) => item.label === formatEquation(other, locale))) continue;
    items.push({ ...other, label: formatEquation(other, locale) });
  }
  return items.sort(() => rand() - 0.5);
}

function startParams(level, mission) {
  const a = mission === "hydro" || mission === "bridge" ? -0.1 : 0.1;
  if (mission === "bridge") return { a: -0.1, h: 0, k: level >= 2 ? 1 : 0 };
  if (level === 2) return { a: signedA(mission, 0.2), h: 0, k: 0 };
  if (level === 3) return { a: signedA(mission, 0.2), h: 0, k: 0 };
  return { a, h: 0, k: 0 };
}

function interactionFor(level, seed) {
  if (level >= 5) return "construct";
  if (level >= 4) return seed % 2 === 0 ? "vertex" : "tune";
  if (level === 3) return "vertex";
  return seed % 2 === 0 ? "choose" : "tune";
}

export const curveLab = {
  id: "curve-lab",
  titleKey: "game.curve.title",
  summaryKey: "game.curve.summary",
  goalKey: "game.curve.goal",
  levels: [1, 2, 3, 4, 5, 6],
  interaction: "mission",
  grades: "8-10",
  topic: "functions",
  modes: ["single", "versus", "classroom", "team", "cooperative"],
  createRound({ level, seed, locale, rand, mission }) {
    const mathLevel = Math.min(4, level);
    const chosen = MISSIONS.includes(mission) ? mission : MISSIONS[Math.abs(seed) % MISSIONS.length];
    const task = TASKS[chosen][Math.abs(seed) % TASKS[chosen].length];
    let params = levelParams(mathLevel, rand, chosen);
    let checkpoints = checkpointsFor(chosen, params, task);
    for (let attempt = 0; attempt < 24 && !checkpointsInView(chosen, checkpoints); attempt += 1) {
      params = levelParams(mathLevel, rand, chosen);
      checkpoints = checkpointsFor(chosen, params, task);
    }
    if (!checkpointsInView(chosen, checkpoints)) {
      params = chosen === "bridge" ? { a: -0.06, h: 0, k: 0 } : chosen === "hydro" ? { a: -0.1, h: 0, k: 0 } : { a: 0.15, h: 0, k: 0 };
      checkpoints = checkpointsFor(chosen, params, task);
    }
    const launchX = chosen === "bridge" ? -4 : -5;
    const start = startParams(level, chosen);
    const choices = choicesFor(params, checkpoints, mathLevel, rand, locale, chosen);
    const interaction = interactionFor(level, seed);
    return {
      id: `curve-${seed}-${level}-${chosen}-${task}`,
      gameId: "curve-lab",
      level,
      mission: chosen,
      task,
      scenario: chosen,
      target: checkpoints[checkpoints.length - 1],
      checkpoints,
      answer: params,
      choices,
      promptKey: `game.task.${chosen}.${task}`,
      public: {
        mission: chosen,
        task,
        scenario: chosen,
        target: checkpoints[checkpoints.length - 1],
        checkpoints,
        level,
        interaction,
        launch: { x: launchX, y: parabolaY(launchX, start.a, start.h, start.k) },
        start,
        choices: choices.map((choice) => ({ label: choice.label, a: choice.a, h: choice.h, k: choice.k })),
        showVertex: level >= 3 && level < 6,
        promptKey: `game.task.${chosen}.${task}`,
      },
    };
  },
  evaluate(round, answer, locale = "da") {
    const params = {
      a: Number(answer?.a),
      h: Number(answer?.h),
      k: Number(answer?.k),
    };
    if (![params.a, params.h, params.k].every(Number.isFinite) || params.a === 0) {
      return { correct: false, points: 0, feedbackKey: "game.curve.feedback.invalid", feedbackVars: {}, solution: formatEquation(round.answer, locale) };
    }
    const missed = round.checkpoints.find((point) => !hitsTarget(params, point, 0.12));
    const exact = sameParams(params, round.answer);
    if (!missed && exact) {
      return {
        correct: true,
        points: 100,
        feedbackKey: "game.curve.feedback.exact",
        feedbackVars: { equation: formatEquation(round.answer, locale) },
        solution: formatEquation(round.answer, locale),
        flight: params,
      };
    }
    if (!missed) {
      return {
        correct: false,
        points: 0,
        feedbackKey: "game.curve.feedback.miss",
        feedbackVars: {
          y: formatCoeff(Math.round(parabolaY(round.checkpoints[0].x, params.a, params.h, params.k) * 10) / 10, locale),
          x: formatCoeff(round.checkpoints[0].x, locale),
        },
        flight: params,
        missed: round.checkpoints[0],
      };
    }
    const y = parabolaY(missed.x, params.a, params.h, params.k);
    let feedbackKey = "game.curve.feedback.miss";
    const mathLevel = Math.min(4, round.level);
    if (mathLevel === 1 && Math.sign(params.a) !== Math.sign(round.answer.a)) feedbackKey = "game.curve.feedback.sign";
    else if (mathLevel === 1 && Math.abs(params.a) < Math.abs(round.answer.a)) feedbackKey = "game.curve.feedback.wide";
    else if (mathLevel === 1) feedbackKey = "game.curve.feedback.narrow";
    else if (mathLevel === 2 && params.k < round.answer.k) feedbackKey = "game.curve.feedback.low";
    else if (mathLevel === 2) feedbackKey = "game.curve.feedback.high";
    else if (mathLevel === 3 && params.h < round.answer.h) feedbackKey = "game.curve.feedback.left";
    else if (mathLevel === 3) feedbackKey = "game.curve.feedback.right";
    else if (y < missed.y) feedbackKey = "game.curve.feedback.below";
    else feedbackKey = "game.curve.feedback.above";
    return {
      correct: false,
      points: 0,
      feedbackKey,
      feedbackVars: {
        y: formatCoeff(Math.round(y * 10) / 10, locale),
        x: formatCoeff(missed.x, locale),
      },
      flight: params,
      missed,
    };
  },
};
