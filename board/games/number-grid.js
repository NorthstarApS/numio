import { pick, randInt } from "./rng.js";

const OPS = ["+", "-", "*", "/"];
const LEVELS = [1, 2, 3, 4, 5, 6];

function cleanNumber(value) {
  if (!Number.isFinite(value)) return value;
  const rounded = Math.round(value * 1e8) / 1e8;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function numbersEqual(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(cleanNumber(a) - cleanNumber(b)) < 1e-9;
}

function normalizeOp(op) {
  if (op === "+" || op === "add") return "+";
  if (op === "-" || op === "−" || op === "sub") return "-";
  if (op === "*" || op === "×" || op === "x" || op === "mul") return "*";
  if (op === "/" || op === "÷" || op === "div") return "/";
  return op;
}

function displayOp(op) {
  const normalized = normalizeOp(op);
  if (normalized === "-") return "−";
  if (normalized === "*") return "×";
  if (normalized === "/") return "÷";
  return "+";
}

function sizeForLevel(level) {
  if (level <= 2) return 3;
  if (level <= 5) return 4;
  return 5;
}

function opForLevel(level, rand) {
  if (level === 1) return "+";
  if (level === 2) return "-";
  if (level === 3) return "*";
  if (level === 4) return "/";
  return pick(rand, OPS);
}

function promptKeyFor(op) {
  const normalized = normalizeOp(op);
  if (normalized === "-") return "game.grid.prompt.sub";
  if (normalized === "*") return "game.grid.prompt.mul";
  if (normalized === "/") return "game.grid.prompt.div";
  return "game.grid.prompt.add";
}

export function applyOp(op, a, b) {
  const left = Number(a);
  const right = Number(b);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;
  const normalized = normalizeOp(op);
  if (normalized === "+") return cleanNumber(left + right);
  if (normalized === "-") return cleanNumber(left - right);
  if (normalized === "*") return cleanNumber(left * right);
  if (normalized === "/") {
    if (right === 0) return NaN;
    return cleanNumber(left / right);
  }
  return NaN;
}

export function formatGridNumber(value, locale = "da") {
  const n = cleanNumber(Number(value));
  if (!Number.isFinite(n)) return "";
  const negative = n < 0;
  const abs = Math.abs(n);
  let text = Number.isInteger(abs) ? String(abs) : String(abs);
  if (locale !== "en") text = text.replace(".", ",");
  return negative ? `−${text}` : text;
}

export function findSolutions(cells, op) {
  const list = Array.isArray(cells) ? cells : [];
  const normalized = normalizeOp(op);
  const solutions = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = 0; j < list.length; j += 1) {
      if (i === j) continue;
      for (let k = 0; k < list.length; k += 1) {
        if (k === i || k === j) continue;
        const a = list[i];
        const b = list[j];
        const c = list[k];
        if (normalized === "/" && Number(b.value) === 0) continue;
        if (numbersEqual(applyOp(normalized, a.value, b.value), Number(c.value))) {
          solutions.push({ aId: a.id, bId: b.id, cId: c.id, op: normalized });
        }
      }
    }
  }
  return solutions;
}

function shuffle(rand, items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function usedSet(values) {
  return new Set(values.map((value) => cleanNumber(value)));
}

function pickUnused(rand, pool, used) {
  const free = pool.filter((value) => !used.has(cleanNumber(value)));
  if (free.length) return pick(rand, free);
  return pick(rand, pool);
}

function integerPool(min, max) {
  const pool = [];
  for (let n = min; n <= max; n += 1) pool.push(n);
  return pool;
}

function generateIntegerEquation(op, rand, { allowZeroResult = false } = {}) {
  if (op === "+") {
    let a = randInt(rand, 2, 12);
    let b = randInt(rand, 2, 12);
    if (a === b && rand() < 0.7) b = a === 12 ? a - 1 : a + 1;
    return { a, b, c: a + b };
  }
  if (op === "-") {
    const b = randInt(rand, 2, 9);
    const c = allowZeroResult ? randInt(rand, 0, 12) : randInt(rand, 1, 12);
    return { a: b + c, b, c };
  }
  if (op === "*") {
    let a = randInt(rand, 2, 9);
    let b = randInt(rand, 2, 9);
    if (a === b && rand() < 0.6) b = a === 9 ? a - 1 : a + 1;
    return { a, b, c: a * b };
  }
  const b = randInt(rand, 2, 9);
  const c = randInt(rand, 2, 9);
  return { a: b * c, b, c };
}

function generateLevel6Equation(op, rand) {
  const decimal = rand() < 0.5;
  if (decimal) {
    if (op === "+") {
      const a = pick(rand, [0.5, 1.5, 2.5, 3.5]);
      const b = pick(rand, [1, 2, 3, 4, 1.5, 2.5]);
      return { a, b, c: cleanNumber(a + b) };
    }
    if (op === "-") {
      const b = pick(rand, [0.5, 1.5, 2.5]);
      const c = pick(rand, [1, 2, 3, 1.5, 2.5]);
      return { a: cleanNumber(b + c), b, c };
    }
    if (op === "*") {
      const a = pick(rand, [0.5, 1.5, 2.5]);
      const b = pick(rand, [2, 3, 4, 6]);
      return { a, b, c: cleanNumber(a * b) };
    }
    const b = pick(rand, [0.5, 1.5, 2.5]);
    const c = pick(rand, [2, 3, 4, 5]);
    return { a: cleanNumber(b * c), b, c };
  }
  if (op === "+") {
    const a = -randInt(rand, 2, 8);
    const b = randInt(rand, 3, 12);
    return { a, b, c: a + b };
  }
  if (op === "-") {
    const a = randInt(rand, 2, 8);
    const b = randInt(rand, a + 1, a + 8);
    return { a, b, c: a - b };
  }
  if (op === "*") {
    const a = -randInt(rand, 2, 6);
    const b = randInt(rand, 2, 6);
    return { a, b, c: a * b };
  }
  const b = pick(rand, [-5, -4, -3, -2, 2, 3, 4, 5]);
  const c = -randInt(rand, 2, 6);
  return { a: b * c, b, c };
}

function hasSpecialValue(values) {
  return values.some((value) => value < 0 || !Number.isInteger(value));
}

function distractorPool(level, op) {
  if (level === 1) return integerPool(1, 24);
  if (level === 2) return integerPool(0, 24);
  if (level === 3) return integerPool(1, 48);
  if (level === 4) return integerPool(1, 48);
  if (level === 5) {
    if (op === "*") return integerPool(1, 48);
    if (op === "/") return integerPool(1, 48);
    return integerPool(1, 36);
  }
  const pool = [...integerPool(-16, 36), 0.5, 1.5, 2.5, 3.5, 4.5];
  return op === "/" ? pool.filter((value) => value !== 0) : pool;
}

function fillValues(level, op, equation, rand) {
  const size = sizeForLevel(level);
  const total = size * size;
  const values = [equation.a, equation.b, equation.c];
  const used = usedSet(values);
  const pool = distractorPool(level, op);
  while (values.length < total) {
    let next = pickUnused(rand, pool, used);
    if (op === "/" && next === 0) next = pickUnused(rand, pool.filter((value) => value !== 0), used);
    if (level < 6 && used.has(cleanNumber(next))) {
      next = cleanNumber(next) + values.length + 3;
    }
    values.push(next);
    used.add(cleanNumber(next));
  }
  if (level === 6 && !hasSpecialValue(values)) {
    values[values.length - 1] = rand() < 0.5 ? -randInt(rand, 2, 9) : pick(rand, [0.5, 1.5, 2.5]);
  }
  return shuffle(rand, values);
}

function makeCells(values, locale) {
  return values.map((value, index) => ({
    id: `c${index}`,
    value: cleanNumber(value),
    label: formatGridNumber(value, locale),
  }));
}

function equationText(op, a, b, c, locale) {
  return `${formatGridNumber(a, locale)} ${displayOp(op)} ${formatGridNumber(b, locale)} = ${formatGridNumber(c, locale)}`;
}

function cellById(cells, id) {
  return cells.find((cell) => cell.id === id) || null;
}

function firstSolutionEquation(round, locale) {
  const cells = round.public?.cells || round.cells || [];
  const solutions = round.answer?.solutions || [];
  const sample = solutions[0];
  if (!sample) return "";
  const a = cellById(cells, sample.aId);
  const b = cellById(cells, sample.bId);
  const c = cellById(cells, sample.cId);
  if (!a || !b || !c) return "";
  return equationText(sample.op || round.op || round.public?.op, a.value, b.value, c.value, locale);
}

function buildRound({ level, seed, locale, rand }) {
  const size = sizeForLevel(level);
  const op = opForLevel(level, rand);
  const equation = level === 6 ? generateLevel6Equation(op, rand) : generateIntegerEquation(op, rand);
  if (op === "/" && (equation.b === 0 || !Number.isInteger(equation.c))) {
    return null;
  }
  const values = fillValues(level, op, equation, rand);
  if (op === "/" && values.some((value) => value === 0)) return null;
  const cells = makeCells(values, locale);
  const solutions = findSolutions(cells, op);
  if (!solutions.length) return null;
  if (op === "/") {
    const zeroDivisor = solutions.some((solution) => {
      const divisor = cellById(cells, solution.bId);
      return !divisor || Number(divisor.value) === 0;
    });
    if (zeroDivisor) return null;
  }
  const seeded = solutions[0];
  return {
    id: `grid-${seed}-${level}`,
    gameId: "number-grid",
    level,
    op,
    cells,
    answer: {
      aId: seeded.aId,
      bId: seeded.bId,
      cId: seeded.cId,
      solutions,
    },
    public: {
      size,
      cells: cells.map((cell) => ({ id: cell.id, value: cell.value, label: cell.label })),
      op,
      promptKey: promptKeyFor(op),
      level,
      mode: "find-one",
    },
  };
}

function fallbackRound({ level, seed, locale }) {
  const size = sizeForLevel(level);
  const op = level === 2 ? "-" : level === 3 ? "*" : level === 4 ? "/" : "+";
  const equation = level === 6
    ? { a: 1.5, b: 2, c: 3.5 }
    : op === "-"
      ? { a: 9, b: 4, c: 5 }
      : op === "*"
        ? { a: 3, b: 4, c: 12 }
        : op === "/"
          ? { a: 12, b: 3, c: 4 }
          : { a: 4, b: 5, c: 9 };
  const values = [equation.a, equation.b, equation.c];
  let next = 20;
  while (values.length < size * size) {
    if (!values.includes(next) && !(op === "/" && next === 0)) values.push(next);
    next += 1;
  }
  if (level === 6 && !hasSpecialValue(values)) values[values.length - 1] = -3;
  const cells = makeCells(values, locale);
  const solutions = findSolutions(cells, op);
  const seeded = solutions[0];
  return {
    id: `grid-${seed}-${level}`,
    gameId: "number-grid",
    level,
    op,
    cells,
    answer: {
      aId: seeded.aId,
      bId: seeded.bId,
      cId: seeded.cId,
      solutions,
    },
    public: {
      size,
      cells: cells.map((cell) => ({ id: cell.id, value: cell.value, label: cell.label })),
      op,
      promptKey: promptKeyFor(op),
      level,
      mode: "find-one",
    },
  };
}

export const numberGrid = {
  id: "number-grid",
  titleKey: "game.grid.title",
  summaryKey: "game.grid.summary",
  goalKey: "game.grid.goal",
  levels: LEVELS,
  interaction: "grid",
  grades: "4-7",
  topic: "arithmetic",
  modes: ["single", "versus", "classroom", "team", "cooperative"],
  art: "assets/number-grid-card.jpg",
  createRound({ level, seed, locale = "da", rand }) {
    const safeLevel = LEVELS.includes(level) ? level : 1;
    const rng = typeof rand === "function" ? rand : Math.random;
    for (let attempt = 0; attempt < 48; attempt += 1) {
      const round = buildRound({ level: safeLevel, seed, locale, rand: rng });
      if (round) return round;
    }
    return fallbackRound({ level: safeLevel, seed, locale });
  },
  evaluate(round, answer, locale = "da") {
    const cells = round?.public?.cells || round?.cells || [];
    const op = normalizeOp(round?.op || round?.public?.op);
    const solution = firstSolutionEquation(round, locale);
    const aId = answer?.aId;
    const bId = answer?.bId;
    const cId = answer?.cId;
    const a = cellById(cells, aId);
    const b = cellById(cells, bId);
    const c = cellById(cells, cId);
    if (!a || !b || !c || aId === bId || aId === cId || bId === cId) {
      return {
        correct: false,
        points: 0,
        feedbackKey: "game.grid.feedback.invalid",
        feedbackVars: {},
        solution,
      };
    }
    if (op === "/" && Number(b.value) === 0) {
      return {
        correct: false,
        points: 0,
        feedbackKey: "game.grid.feedback.wrong",
        feedbackVars: { equation: solution },
        solution,
      };
    }
    const left = applyOp(op, a.value, b.value);
    const swapped = (op === "+" || op === "*") ? applyOp(op, b.value, a.value) : NaN;
    const matched = numbersEqual(left, Number(c.value)) || numbersEqual(swapped, Number(c.value));
    const readable = equationText(op, a.value, b.value, c.value, locale);
    if (matched) {
      return {
        correct: true,
        points: 100,
        feedbackKey: "game.grid.feedback.correct",
        feedbackVars: { equation: readable },
        solution: readable,
      };
    }
    return {
      correct: false,
      points: 0,
      feedbackKey: "game.grid.feedback.wrong",
      feedbackVars: { equation: solution },
      solution,
    };
  },
};
