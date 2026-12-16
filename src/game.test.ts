import test from "node:test";
import assert from "node:assert/strict";
import { generate, step, choices, won } from "./game.ts";
for (const race of [false, true])
  for (let path = 0; path < 8; path++) {
    test("Percorso " + path + " sfida " + race, () => {
      for (const d of [1, 20]) {
        const s = generate(race, 2);
        assert.equal(new Set(s.nodes.map((o) => o.name)).size, 7);
        for (let i = 0; i < 4; i++) step(s, choices(s)[(path >> i) & 1], d);
        assert.equal(won(s), !race || d === 20);
        assert.deepEqual(
          s.history.map((t) => t.player),
          [1, 2, 1, 2],
        );
        assert.deepEqual(choices(s), []);
        assert.throws(() => step(s, 6, 1));
      }
    });
  }
test("CD inclusiva e validazione", () => {
  const s = generate(true, 1);
  for (const d of [0, 21, 1.5]) assert.throws(() => step(s, 0, d));
  assert.throws(() => step(s, 6, 20));
  step(s, 1, 11);
  assert.equal(s.score, 2);
});
