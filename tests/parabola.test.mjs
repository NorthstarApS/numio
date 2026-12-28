import assert from "node:assert/strict";
import { formatEquation, hitsTarget, parabolaY } from "../board/games/parabola.js";

assert.equal(parabolaY(2, 1, 0, 0), 4);
assert.equal(parabolaY(3, 1, 1, 2), 6);
assert.equal(parabolaY(0, -1, 0, 3), 3);
assert.equal(formatEquation({ a: 1, h: 0, k: 0 }, "da"), "y = x²");
assert.equal(formatEquation({ a: 1, h: 2, k: -1 }, "en"), "y = (x − 2)² − 1");
assert.equal(hitsTarget({ a: 1, h: 0, k: 0 }, { x: 2, y: 4 }), true);
assert.equal(hitsTarget({ a: 0.5, h: 0, k: 0 }, { x: 2, y: 4 }), false);
console.log("parabola ok");
