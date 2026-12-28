import assert from "node:assert/strict";
import { curveLab } from "../board/games/curve-lab.js";
import { numberSprint } from "../board/games/number-sprint.js";
import { mulberry32 } from "../board/games/rng.js";
import { hitsTarget } from "../board/games/parabola.js";
import { createPlot, defaultBox } from "../board/games/coords.js";

for (const level of [1, 2, 3, 4, 5, 6]) {
  const rand = mulberry32(1000 + level);
  const round = curveLab.createRound({ level, seed: level, locale: "da", rand, mission: "orbital" });
  assert.equal(round.checkpoints.every((point) => hitsTarget(round.answer, point)), true);
  assert.equal(round.public.choices.length, 4);
  assert.equal(round.public.choices.filter((choice) => curveLab.evaluate(round, choice, "da").correct).length, 1);
  const good = curveLab.evaluate(round, round.answer, "da");
  assert.equal(good.correct, true);
  const bad = curveLab.evaluate(round, { a: 9, h: 9, k: 9 }, "da");
  assert.equal(bad.correct, false);
  assert.ok(bad.feedbackKey.startsWith("game.curve.feedback."));
}

for (const mission of ["orbital", "hydro", "bridge", "cave"]) {
  const tasks = new Set();
  for (const level of [1, 2, 3, 4, 5, 6]) {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const round = curveLab.createRound({ level, seed, locale: "da", rand: mulberry32(seed + level * 17), mission });
      assert.equal(round.mission, mission);
      assert.ok(round.checkpoints.length >= 1);
      assert.equal(round.checkpoints.every((point) => hitsTarget(round.answer, point, 0.001)), true);
      assert.equal(round.public.choices.length, 4);
      const startY = round.public.start.a * (round.public.launch.x - round.public.start.h) ** 2 + round.public.start.k;
      assert.equal(round.public.launch.y, startY);
      if (mission === "hydro" || mission === "bridge") assert.ok(round.answer.a < 0);
      assert.ok(Math.abs(round.answer.a * 100 - Math.round(round.answer.a * 100)) < 1e-6);
      assert.equal(curveLab.evaluate(round, round.answer, "da").correct, true);
      assert.equal(curveLab.evaluate(round, { a: round.answer.a + 0.05, h: round.answer.h, k: round.answer.k }, "da").correct, false);
      tasks.add(round.task);
    }
  }
  assert.equal(tasks.size, 5);
}

const construct = curveLab.createRound({ level: 5, seed: 9, locale: "da", rand: mulberry32(9), mission: "bridge" });
assert.equal(construct.public.interaction, "construct");

const plot = createPlot(800, 450, defaultBox(), 42);
assert.equal(Math.round(plot.X(0) - plot.X(-1)), Math.round(plot.Y(0) - plot.Y(1)));
assert.ok(plot.Y(2) < plot.Y(0));

const wide = curveLab.createRound({ level: 1, seed: 1, locale: "da", rand: mulberry32(1) });
const wider = curveLab.evaluate(wide, { a: wide.answer.a / 2, h: 0, k: 0 }, "da");
assert.equal(wider.feedbackKey, "game.curve.feedback.wide");
const narrower = curveLab.evaluate(wide, { a: wide.answer.a * 2, h: 0, k: 0 }, "da");
assert.equal(narrower.feedbackKey, "game.curve.feedback.narrow");

const sprint = numberSprint.createRound({ level: 3, seed: 7, rand: mulberry32(7) });
assert.equal(numberSprint.evaluate(sprint, { value: sprint.answer }).correct, true);
assert.equal(numberSprint.evaluate(sprint, { value: sprint.answer + 1 }).correct, false);
console.log("games ok");
