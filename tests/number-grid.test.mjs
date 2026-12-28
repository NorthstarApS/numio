import assert from "node:assert/strict";
import { mulberry32 } from "../board/games/rng.js";
import {
  applyOp,
  findSolutions,
  formatGridNumber,
  numberGrid,
} from "../board/games/number-grid.js";

assert.equal(applyOp("+", 4, 5), 9);
assert.equal(applyOp("-", 9, 4), 5);
assert.equal(applyOp("*", 3, 4), 12);
assert.equal(applyOp("/", 12, 3), 4);
assert.equal(Number.isNaN(applyOp("/", 8, 0)), true);
assert.equal(formatGridNumber(1.5, "da"), "1,5");
assert.equal(formatGridNumber(1.5, "de"), "1,5");
assert.equal(formatGridNumber(1.5, "en"), "1.5");
assert.equal(formatGridNumber(-3, "da"), "−3");

assert.equal(numberGrid.id, "number-grid");
assert.equal(numberGrid.interaction, "grid");
assert.deepEqual(numberGrid.levels, [1, 2, 3, 4, 5, 6]);
assert.equal(numberGrid.grades, "4-7");
assert.equal(numberGrid.topic, "arithmetic");
assert.equal(numberGrid.art, "assets/number-grid-card.jpg");

function cellMap(cells) {
  return new Map(cells.map((cell) => [cell.id, cell]));
}

function wrongTriple(cells, solutions) {
  const good = new Set(solutions.map((item) => `${item.aId}|${item.bId}|${item.cId}`));
  for (const a of cells) {
    for (const b of cells) {
      for (const c of cells) {
        if (a.id === b.id || a.id === c.id || b.id === c.id) continue;
        if (!good.has(`${a.id}|${b.id}|${c.id}`)) {
          return { aId: a.id, bId: b.id, cId: c.id };
        }
      }
    }
  }
  return null;
}

for (const level of [1, 2, 3, 4, 5, 6]) {
  for (let seed = 1; seed <= 40; seed += 1) {
    const locale = seed % 3 === 0 ? "en" : seed % 3 === 1 ? "da" : "de";
    const round = numberGrid.createRound({
      level,
      seed,
      locale,
      rand: mulberry32(seed),
    });
    const cells = round.public.cells;
    const op = round.public.op;
    const solutions = findSolutions(cells, op);

    assert.equal(round.public.level, level);
    assert.equal(round.public.mode, "find-one");
    assert.equal(round.public.size * round.public.size, cells.length);
    assert.ok(round.public.promptKey);
    assert.ok(solutions.length >= 1, `level ${level} seed ${seed} has no solution`);
    assert.equal("solutions" in round.public, false);
    assert.equal(JSON.stringify(round.public).includes("solutions"), false);
    assert.equal(round.public.answer, undefined);

    if (level === 1) {
      assert.equal(round.public.size, 3);
      assert.equal(op, "+");
      assert.equal(cells.every((cell) => Number.isInteger(cell.value) && cell.value > 0), true);
    }
    if (level === 2) {
      assert.equal(round.public.size, 3);
      assert.equal(op, "-");
    }
    if (level === 3) {
      assert.equal(round.public.size, 4);
      assert.equal(op, "*");
    }
    if (level === 4) {
      assert.equal(round.public.size, 4);
      assert.equal(op, "/");
    }
    if (level === 5) {
      assert.equal(round.public.size, 4);
      assert.equal(["+", "-", "*", "/"].includes(op), true);
    }
    if (level === 6) {
      assert.equal(round.public.size, 5);
      assert.equal(["+", "-", "*", "/"].includes(op), true);
      assert.equal(cells.some((cell) => cell.value < 0 || !Number.isInteger(cell.value)), true);
    }

    for (const cell of cells) {
      const expected = formatGridNumber(cell.value, locale);
      assert.equal(cell.label, expected);
      if (locale === "en") assert.equal(cell.label.includes(","), false);
      if ((locale === "da" || locale === "de") && String(cell.value).includes(".")) {
        assert.equal(cell.label.includes(","), true);
      }
    }

    for (const solution of solutions) {
      const result = numberGrid.evaluate(round, {
        aId: solution.aId,
        bId: solution.bId,
        cId: solution.cId,
      }, locale);
      assert.equal(result.correct, true, `level ${level} seed ${seed} rejected a valid triple`);
      assert.equal(result.feedbackKey, "game.grid.feedback.correct");
      assert.equal(typeof result.solution, "string");
      assert.ok(result.solution.length > 0);
    }

    const claimed = round.answer?.solutions || solutions;
    if (op === "/") {
      const byId = cellMap(cells);
      for (const solution of claimed) {
        const divisor = byId.get(solution.bId);
        assert.ok(divisor);
        assert.notEqual(divisor.value, 0);
        const quotient = applyOp("/", byId.get(solution.aId).value, divisor.value);
        const resultCell = byId.get(solution.cId);
        assert.equal(quotient, resultCell.value);
        if (level === 4) assert.equal(Number.isInteger(quotient), true);
      }
    }

    const wrong = wrongTriple(cells, solutions);
    assert.ok(wrong, `level ${level} seed ${seed} has no wrong triple`);
    const rejected = numberGrid.evaluate(round, wrong, locale);
    assert.equal(rejected.correct, false);
    assert.equal(rejected.feedbackKey, "game.grid.feedback.wrong");

    const invalid = numberGrid.evaluate(round, { aId: cells[0].id, bId: cells[0].id, cId: cells[1].id }, locale);
    assert.equal(invalid.correct, false);
    assert.equal(invalid.feedbackKey, "game.grid.feedback.invalid");
  }
}

console.log("number-grid ok");
