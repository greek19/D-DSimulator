import test from "node:test";
import assert from "node:assert/strict";
import { defaultSheet, type Sheet } from "./lobby.ts";
import { start } from "./game.ts";
import {
  hostCommand,
  playerCommand,
  playerView,
  createParty,
  type PartyState,
  type PlayerCommand,
  type HostCommand,
} from "./party.ts";
import {
  checkOpponent,
  fields,
  numbers,
  preset,
  presets,
  roster,
} from "./encounters.ts";

function make(name: Sheet["className"] = "Mago") {
  const players = ["Alba", "Bruno"];
  const sheets = players.map(
    (characterName, i): Sheet => ({
      ...defaultSheet(characterName),
      className: i ? "Guerriero" : name,
      characterName,
      ready: true,
      dice: i ? "digital" : "physical",
    }),
  );
  return createParty(
    {
      ...start({
        title: "Le rapide",
        goal: "Salvare il ponte",
        players,
        zones: [-1, 0, 1].map((parent, i) => ({
          parent,
          name: "Via " + i,
          description: "Via",
        })),
      }),
      rules: "5e",
      duration: "multi-session",
    },
    sheets,
  );
}
const host = (p: PartyState, a: HostCommand, r = 0.5) =>
  hostCommand(p, p.revision, a, () => r);
const play = (p: PartyState, seat: number, a: PlayerCommand, r = 0.5) =>
  playerCommand(p, seat, p.revision, a, () => r);
const startFight = {
  type: "startCombat" as const,
  enemies: 2,
  opponents: roster(2, 5, true),
  collect: true,
};

test("opponents are bounded, distinct and copied field by field", () => {
  for (const kind of presets)
    for (let lv = 1; lv <= 20; lv++) {
      const o = preset(kind, lv, true);
      assert.deepEqual(checkOpponent(o), o);
    }
  const o = preset("Campione", 8, true);
  for (const key of numbers) {
    const [, low, high] = fields[key];
    for (const v of [low - 1, high + 1, 1.3, NaN, null, "4"])
      assert.throws(() => checkOpponent({ ...o, [key]: v }));
  }
  for (const change of [
    { name: " " },
    { name: "A".repeat(41) },
    { name: "M\nN" },
    { damage: 15 },
  ])
    assert.throws(() => checkOpponent({ ...o, ...change }));
  assert.deepEqual(
    checkOpponent(Object.assign({ ...o }, { seat: 2, dead: true, id: "p0" })),
    o,
  );
  for (const opponents of [[o], [o, o], [o, { ...o, name: " aLbA " }]])
    assert.throws(() => host(make(), { ...startFight, opponents }));
});
test("physical and digital initiative respect seat, revision, pause and a reload", () => {
  const p = host(make(), startFight);
  assert.deepEqual(p.combat?.waiting, [0, 1]);
  assert.throws(() => play(p, 1, { type: "initiative" }));
  for (const physical of [undefined, 0, 2.4, 21])
    assert.throws(() => play(p, 0, { type: "initiative", physical }));
  assert.throws(() =>
    play(p, 0, { type: "attack", target: "e0", physical: [1] }),
  );
  assert.throws(() => play(p, 0, { type: "useSlot", rank: 1, name: "Sonno" }));
  assert.throws(() => host(p, { type: "enemyAttack" }));
  const first = play(p, 0, { type: "initiative", physical: 19 });
  assert.equal(first.combat?.index, 1);
  assert.throws(() => play(first, 0, { type: "initiative", physical: 20 }));
  assert.throws(() =>
    playerCommand(first, 1, p.revision, { type: "initiative" }),
  );
  const paused = host(first, { type: "checkpoint" });
  assert.throws(() => play(paused, 1, { type: "initiative" }));
  const q = host(JSON.parse(JSON.stringify(paused)), { type: "resume" });
  assert.throws(() => play(q, 1, { type: "initiative", physical: 20 }));
  const ready = play(q, 1, { type: "initiative" }, 0);
  const c = ready.combat!;
  assert.equal(c.waiting, undefined);
  assert.equal(c.fighters[c.index].name, "Alba");
  assert.equal(c.fighters[0].initiative, 21);
  assert.equal(c.fighters.at(-1)?.initiative, 3);
  assert.throws(() => play(ready, 0, { type: "initiative", physical: 5 }));
  assert.throws(() => host(ready, { type: "completeInitiative" }));
  assert.deepEqual(playerView(ready, 1).combat, c);
});
test("host can only roll the missing d20s, unconscious seats do not block initiative", () => {
  const p = host(make(), startFight);
  const first = play(p, 0, { type: "initiative", physical: 7 });
  const result = host(first, { type: "completeInitiative" }, 0.99);
  assert.equal(
    result.combat!.fighters.find((f) => f.seat === 0)?.initiativeRoll,
    7,
  );
  assert.equal(result.combat!.fighters[0].initiativeRoll, 20);
  const fallen = host(make(), {
    type: "correct",
    seat: 0,
    hp: 0,
    reason: "Ferita",
  });
  const c = host(fallen, startFight).combat!;
  assert.deepEqual(c.waiting, [1]);
  assert.equal(c.fighters[c.index].seat, 1);
});
test("enemy multiple attacks preserve turn and cannot target dead or allied creatures", () => {
  const o = {
    ...preset("Campione", 7, true),
    dex: 12,
    attack: 12,
    damage: 4,
    damageBonus: 0,
    dice: 2,
    attacks: 2,
  };
  const p = host(make(), { type: "startCombat", enemies: 1, opponents: [o] });
  for (const target of ["e0", "p9", ""])
    assert.throws(() => host(p, { type: "enemyAttack", target }));
  const n = host(p, { type: "enemyAttack", target: "p1" }, 0.1);
  assert.equal(n.health![1], p.health![1] - 2);
  assert.equal(n.combat!.extra, 1);
  assert.equal(n.combat!.fighters[n.combat!.index].id, "e0");
  const next = host(n, { type: "enemyAttack", target: "p0" }, 0);
  assert.equal(next.combat!.extra, undefined);
  assert.throws(() => host(next, { type: "enemyAttack" }));
});
test("the DM can ask for an encounter but cannot choose unvalidated stats", () => {
  const p = host(make(), { type: "award", amount: 6500, reason: "Guado" });
  const msg = {
    type: "publish" as const,
    narration: "I guardiani avanzano.",
    check: null,
  };
  const battle = host(p, { ...msg, effect: { kind: "encounter", value: "3" } });
  assert.deepEqual(
    battle
      .combat!.fighters.filter((f) => f.seat === null)
      .map((f) => f.maxHp)
      .sort((a, b) => a - b),
    [17, 23, 35],
  );
  assert.throws(() =>
    host(p, { ...msg, effect: { kind: "encounter", value: "999" } }),
  );
});
test("a custom dexterity save changes the outcome of sacred flame", () => {
  const result = (dex: number) => {
    let p = host(
      make("Chierico"),
      {
        type: "startCombat",
        enemies: 1,
        opponents: [{ ...preset("Predone", 1, true), dex }],
        collect: true,
      },
      0,
    );
    p = play(p, 0, { type: "initiative", physical: 20 });
    p = play(p, 1, { type: "initiative" }, 0);
    p = play(p, 0, { type: "cantrip", target: "e0", physical: [3] }, 0.3);
    return p.combat!.fighters.find((f) => f.seat === null)?.hp;
  };
  assert.equal(result(5), 7);
  assert.equal(result(0), 4);
});
test("combat log shows signed modifiers separately from physical dice and correct totals", () => {
  const p = host(make(), { type: "startCombat", enemies: 1 });
  const hit = play(p, 0, {
    type: "attack",
    target: "e0",
    physical: [20, 1, 2],
  });
  assert.match(hit.session.log[0], /d20 20 \+ 5 = 25 contro CA 12/);
  assert.match(hit.session.log[0], /6 danni \(1 \+ 2 \+ 3\)/);
  const o = {
    ...preset("Sentinella", 2, true),
    dex: 9,
    attack: -1,
    damageBonus: -2,
  };
  const room = host(make(), {
    type: "startCombat",
    enemies: 1,
    opponents: [o],
  });
  const next = host(room, { type: "enemyAttack" }, 0.8);
  assert.match(next.session.log[0], /d20 17 − 1 = 16/);
  assert.match(next.session.log[0], /5 danni \(7 − 2\)/);
});
