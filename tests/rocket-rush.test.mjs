import assert from "node:assert/strict";
import { mulberry32 } from "../board/games/rng.js";
import {
  rocketRush,
  isCorrectValue,
  makeWave,
  createArcadeState,
  stepArcade,
  applyLane,
} from "../board/games/rocket-rush.js";

function roundFor(level, seed, practice = false) {
  return rocketRush.createRound({ level, seed, rand: mulberry32(seed), practice });
}

function knownCorrect(rule) {
  if (rule.type === "multiple") return rule.table * 3;
  if (rule.type === "parity") return rule.even ? 8 : 9;
  if (rule.type === "prime") return 13;
  if (rule.type === "target") return rule.target;
  return 2;
}

function knownWrong(rule) {
  if (rule.type === "multiple") return rule.table === 1 ? 0.5 : rule.table * 3 + 1;
  if (rule.type === "parity") return rule.even ? 9 : 8;
  if (rule.type === "prime") return 9;
  if (rule.type === "target") return rule.target + 1;
  return 1;
}

function collide(state, value) {
  state.objects = [{
    id: "test-hit",
    lane: state.lane,
    value,
    y: 0.99,
    speed: 2,
    resolved: false,
  }];
  return stepArcade(state, 32, {});
}

assert.equal(rocketRush.id, "rocket-rush");
assert.equal(rocketRush.interaction, "arcade");
assert.deepEqual(rocketRush.levels, [1, 2, 3, 4, 5, 6]);
assert.equal(rocketRush.grades, "4-7");
assert.equal(rocketRush.topic, "tables");
assert.deepEqual(rocketRush.modes, ["single", "versus", "classroom", "team"]);
assert.equal(rocketRush.art, "assets/rocket-rush-card.jpg");

for (const level of [1, 2, 3, 4, 5, 6]) {
  const a = roundFor(level, 40 + level);
  const b = roundFor(level, 40 + level);
  assert.equal(a.public.lanes, 3);
  assert.ok(a.public.ruleKey);
  assert.ok(a.public.rule);
  assert.ok(a.public.durationMs > 0);
  assert.equal(a.public.practice, false);
  assert.deepEqual(a.public.rule, b.public.rule);
  assert.equal(a.public.ruleText, b.public.ruleText);

  const rule = a.public.rule;
  const good = knownCorrect(rule);
  const bad = knownWrong(rule);
  assert.equal(isCorrectValue(rule, good), true, `level ${level} should accept ${good}`);
  assert.equal(isCorrectValue(rule, bad), false, `level ${level} should reject ${bad}`);

  const wave = makeWave(rule, mulberry32(90 + level));
  assert.equal(wave.length, 3);
  assert.equal(wave.some((item) => isCorrectValue(rule, item.value)), true);
  for (const item of wave) {
    assert.equal(typeof item.value, "number");
    assert.equal(item.lane >= 0 && item.lane <= 2, true);
  }
}

const practiceRound = roundFor(2, 17, true);
assert.equal(practiceRound.public.practice, true);

const collectState = createArcadeState(roundFor(1, 21));
assert.equal(collectState.lane >= 0 && collectState.lane <= 2, true);
assert.equal(collectState.score, 0);
assert.equal(collectState.combo, 0);
assert.ok(Array.isArray(collectState.objects));
assert.equal(collectState.running, true);
assert.equal(collectState.finished, false);
assert.equal(collectState.practice, false);
const startCombo = collectState.combo;
collide(collectState, knownCorrect(collectState.rule));
assert.equal(collectState.score, 10 + startCombo);
assert.equal(collectState.combo, startCombo + 1);
assert.equal(collectState.collect, true);

const hitState = createArcadeState(roundFor(3, 22));
const energyBefore = hitState.energy;
collide(hitState, knownWrong(hitState.rule));
assert.equal(hitState.energy, energyBefore - 1);
assert.equal(hitState.combo, 0);
assert.equal(hitState.hit, true);

const practiceState = createArcadeState(roundFor(3, 22, true));
assert.equal(practiceState.practice, true);
const practiceEnergy = practiceState.energy;
collide(practiceState, knownWrong(practiceState.rule));
assert.equal(practiceState.energy, practiceEnergy);
assert.equal(practiceState.hit, true);

const versusRound = roundFor(5, 77);
const versusA = createArcadeState(versusRound);
const versusB = createArcadeState(versusRound);
assert.deepEqual(
  versusA.objects.map((item) => item.value),
  versusB.objects.map((item) => item.value),
);
assert.deepEqual(versusA.lastWave, versusB.lastWave);
assert.notEqual(versusA, versusB);

applyLane(versusA, -1);
assert.equal(versusA.lane, 0);
applyLane(versusA, -1);
assert.equal(versusA.lane, 0);
applyLane(versusA, 1);
assert.equal(versusA.lane, 1);

const finishByTime = createArcadeState(roundFor(1, 5));
finishByTime.durationMs = 80;
for (let i = 0; i < 12 && !finishByTime.finished; i += 1) stepArcade(finishByTime, 16, {});
assert.equal(finishByTime.finished, true);
assert.equal(finishByTime.running, false);

const finishByEnergy = createArcadeState(roundFor(4, 8));
while (!finishByEnergy.finished && finishByEnergy.energy > 0) {
  collide(finishByEnergy, knownWrong(finishByEnergy.rule));
}
assert.equal(finishByEnergy.energy, 0);
assert.equal(finishByEnergy.finished, true);

const practiceFinish = createArcadeState(roundFor(4, 8, true));
practiceFinish.durationMs = 60;
collide(practiceFinish, knownWrong(practiceFinish.rule));
assert.equal(practiceFinish.finished, false);
assert.equal(practiceFinish.energy, 3);
for (let i = 0; i < 12 && !practiceFinish.finished; i += 1) stepArcade(practiceFinish, 16, {});
assert.equal(practiceFinish.finished, true);

console.log("rocket-rush ok");
