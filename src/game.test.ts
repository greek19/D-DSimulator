import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, start, generateMap } from "./game.ts";
import { faces } from "./poly.ts";
const c = {
  title: "Test",
  goal: "Fine",
  players: ["A", "B"],
  zones: [-1, 0, 0, 2].map((parent, i) => ({
    name: String(i),
    parent,
    description: "",
  })),
};
test("mappa, collegamenti e rientro", () => {
  const s = start(c);
  assert.deepEqual(
    generateMap(c.zones).map((n) => [n.x, n.y]),
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 0],
    ],
  );
  assert.throws(() => apply(s, { type: "move", id: 3 }));
  const next = apply(s, { type: "move", id: 2 });
  assert.equal(apply(next, { type: "move", id: 0 }).current, 0);
  assert.equal(next.turn, 0);
  assert.equal(s.current, 0);
});
test("input incompleto e riferimenti ciclici", () => {
  assert.throws(() => start({ ...c, title: "" }));
  assert.throws(() => start({ ...c, players: ["A", "a"] }));
  assert.throws(() => generateMap([{ ...c.zones[0], parent: 0 }]));
});
test("turni, modificatori e fine", () => {
  const s = apply(start(c), { type: "next" });
  const a = { type: "roll" as const, sides: 20, n: 10, dc: 12, bonus: 2 };
  assert.match(apply(s, a).log[0], /B .*superata/);
  assert.match(apply(s, { ...a, n: 9 }).log[0], /fallita/);
  assert.throws(() => apply(s, { ...a, n: 21 }));
  assert.throws(() => apply(apply(s, { type: "end" }), a));
});
for (const n of [4, 6, 8, 10, 12, 20])
  test("facce d" + n, () => {
    const m = faces(n);
    assert.equal(m.length, n);
    for (const f of m) {
      assert.ok(f.normal.clone().applyQuaternion(f.target).z > 0.9999);
      for (const v of f.vertices)
        assert.ok(Math.abs(v.clone().sub(f.center).dot(f.normal)) < 0.0001);
    }
  });
