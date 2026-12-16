import test from "node:test";
import assert from "node:assert/strict";
import { roll } from "./dice.ts";
test("estremi e penalità", () => {
  const values = [0, 0.99999];
  assert.deepEqual(
    roll(2, 20, -2, () => values.shift()),
    { rolls: [1, 20], modifier: -2, total: 19 },
  );
});
test("bonus", () => assert.equal(roll(3, 6, 2, () => 0.5).total, 14));
test("input non validi", () => {
  for (const args of [
    [0, 6],
    [1, 1],
    [1.5, 6],
    [2, 8, NaN],
    [1, 6, 0, () => 1],
  ])
    assert.throws(() => roll(...args), RangeError);
});
