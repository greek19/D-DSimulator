import test from "node:test";
import assert from "node:assert/strict";
import { defaultSheet, type Sheet } from "./lobby.ts";
import { start, worldTime, restWait } from "./game.ts";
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

const adjust = {
  type: "adjust" as const,
  kind: "damage" as const,
  targets: ["p0", "e0"],
  amount: 3,
  reason: "Caduta di massi",
};
const battle = () => host(make(), { type: "startCombat", enemies: 1 });
test("host adjudicates a group atomically across a checkpoint and caps healing", () => {
  const p = battle(),
    q = host(p, adjust);
  assert.equal(q.revision, p.revision + 1);
  assert.equal(q.health![0], p.health![0] - 3);
  assert.equal(q.combat?.index, p.combat?.index);
  assert.match(q.session.log[0], /Caduta di massi/);
  const n = host(JSON.parse(JSON.stringify(host(q, { type: "checkpoint" }))), {
    type: "resume",
  });
  assert.equal(
    playerView(n, 1).combat!.fighters.find((f) => f.id === "e0")?.hp,
    4,
  );
  const healed = host(n, { ...adjust, kind: "heal", amount: 99 });
  assert.deepEqual(healed.health, p.health);
  assert.equal(healed.combat!.fighters.find((f) => f.id === "e0")?.hp, 7);
});
test("host intervention rejects stale, unauthorized, waiting, duplicate and invalid commands", () => {
  const p = battle();
  assert.throws(() => host(make(), adjust));
  assert.throws(() => host(host(make(), startFight), adjust));
  assert.throws(() => play(p, 0, adjust as unknown as PlayerCommand));
  assert.throws(() => hostCommand(p, p.revision - 1, adjust));
  assert.throws(() => host(host(p, { type: "pause" }), adjust));
  for (const patch of [
    { targets: [] },
    { targets: ["p0", "p0"] },
    { targets: ["p0", "missing"] },
    { amount: -1 },
    { amount: 1000 },
    { amount: 0.3 },
    { reason: " " },
    { kind: "set" as const },
    { kind: "set" as const, amount: 8, targets: ["e0"] },
  ])
    assert.throws(() => host(p, { ...adjust, ...patch }));
});
test("adjudication at zero HP handles failures, death and explicit correction", () => {
  let p = host(battle(), {
    ...adjust,
    kind: "set",
    amount: 0,
    targets: ["p0"],
  });
  assert.equal(p.combat!.fighters[p.combat!.index].seat, 1);
  const hit = { ...adjust, targets: ["p0"], amount: 1 };
  for (let i = 1; i <= 3; i++) p = host(p, hit);
  assert.equal(p.dead![0], true);
  assert.throws(() => host(p, { ...hit, kind: "heal" }));
  const restored = host(p, { ...hit, kind: "set" });
  assert.equal(restored.dead![0], false);
  assert.equal(restored.health![0], 1);
  assert.equal(restored.combat!.fighters[0].dying, undefined);
});
test("an intervention preserves attacks and clears them if the active fighter falls", () => {
  let p = host(make("Guerriero"), {
    type: "award",
    amount: 6500,
    reason: "Traguardo",
  });
  p = host(p, { type: "startCombat", enemies: 1 });
  p = play(p, 0, { type: "attack", target: "e0", physical: [1] });
  const next = host(p, adjust);
  assert.equal(next.combat?.extra, 1);
  const fallen = host(next, {
    ...adjust,
    kind: "set",
    amount: 0,
    targets: ["p0"],
  });
  assert.equal(fallen.combat?.extra, undefined);
  assert.equal(fallen.combat!.fighters[fallen.combat!.index].seat, 1);
});
test("manual damage consumes temporary HP without triggering melee reflection", () => {
  const p = host(make("Warlock"), { type: "startCombat", enemies: 1 });
  const ward = play(p, 0, { type: "cast", target: "p0", physical: [] });
  const q = host(ward, { ...adjust, targets: ["p0"] });
  assert.equal(q.combat!.fighters[0].temp, 2);
  assert.equal(q.combat!.fighters.find((f) => f.id === "e0")!.hp, 7);
  assert.deepEqual(q.health, p.health);
});
test("resolving the last opponent recalculates victory, a correction can reopen combat", () => {
  const p = host(battle(), { ...adjust, targets: ["e0"], amount: 7 });
  assert.equal(p.combat?.status, "victory");
  assert.equal(
    host(p, { ...adjust, kind: "set", targets: ["e0"], amount: 1 }).combat
      ?.status,
    "active",
  );
});
import { spells, groupDice } from "./groupMagic.ts";
function magicBattle(name: Sheet["className"] = "Mago", xp = 6500) {
  const p = host(make(name), { type: "award", amount: xp, reason: "Il ponte" });
  return host(p, {
    type: "startCombat",
    enemies: 2,
    opponents: [0, 1].map((i) => ({
      ...preset("Predone", 5, true),
      hp: 100,
      name: "Sentinella " + i,
    })),
  });
}
const fire = {
  type: "area" as const,
  spell: "Palla di fuoco",
  rank: 3,
  targets: ["e0", "e1"],
  physical: [1, 1, 1, 1, 1, 1, 1, 2],
};
test("one damage roll and individual saves, rounded down, consuming one slot", () => {
  const p = magicBattle();
  const rolls = [0, 0.99];
  const q = playerCommand(p, 0, p.revision, fire, () => rolls.shift()!);
  assert.equal(rolls.length, 0);
  assert.deepEqual(
    q.combat?.fighters.filter((f) => f.seat === null).map((f) => f.hp),
    [91, 96],
  );
  assert.equal(q.slots![0], p.slots![0] - 1);
  assert.equal(q.combat?.index, 1);
  assert.match(q.session.log[0], /dimezza/);
});
test("rejects unauthorized spells, forged ranks and repeated, empty or friendly targets", () => {
  const p = magicBattle();
  for (const patch of [
    { rank: 2 },
    { rank: 4 },
    { spell: "Cura ferite di massa" },
    { targets: [] },
    { targets: ["e0", "e0"] },
    { targets: ["p1"] },
    { targets: ["e2"] },
    { physical: [1] },
  ])
    assert.throws(() => play(p, 0, { ...fire, ...patch }));
  assert.throws(() => play(magicBattle("Druido"), 0, fire));
});
test("upcasting ice storm increases d8s only", () => {
  const p = magicBattle("Druido", 48000);
  const a = {
    ...fire,
    rank: 5,
    spell: "Tempesta di ghiaccio",
    physical: [8, 8, 8, 6, 6, 6, 6],
  };
  assert.throws(() => play(p, 0, { ...a, physical: [8, 8, 8, 7, 6, 6, 6] }));
  assert.deepEqual(play(p, 0, a).combat?.last?.sides, [8, 8, 8, 6, 6, 6, 6]);
});
test("each spell can be resolved with a valid class, rank and dice", () => {
  for (const spell of spells) {
    let p = magicBattle(spell.classes[0] as Sheet["className"], 48000);
    if (spell.heal)
      p = host(p, { ...adjust, targets: ["p1"], amount: 1, kind: "set" });
    const sides = groupDice(spell, spell.rank);
    const q = play(p, 0, {
      type: "area",
      spell: spell.name,
      rank: spell.rank,
      targets: [spell.heal ? "p1" : "e0"],
      physical: sides,
    });
    assert.deepEqual(q.combat?.last?.sides, sides);
  }
});
test("mass cure revives a dying ally and caps the caster's healing", () => {
  let p = magicBattle("Bardo", 48000);
  p = host(p, { ...adjust, targets: ["p0"], amount: 1 });
  p = host(p, { ...adjust, targets: ["p1"], amount: 0, kind: "set" });
  const q = play(p, 0, {
    ...fire,
    spell: "Cura ferite di massa",
    rank: 5,
    targets: ["p0", "p1"],
    physical: [8, 8, 8],
  });
  assert.equal(q.health![0], q.maxHealth![0]);
  assert.ok(q.health![1] > 0);
  assert.equal(q.combat!.fighters[1].dying, undefined);
});
test("preserve life uses the shared channel resource, limits healing and rejects overdraw", () => {
  let p = magicBattle("Chierico");
  p = host(p, { ...adjust, targets: ["p0"], kind: "set", amount: 1 });
  p = host(p, { ...adjust, targets: ["p1"], kind: "set", amount: 0 });
  const a = {
    type: "preserve" as const,
    shares: [
      { id: "p0", hp: 10 },
      { id: "p1", hp: 15 },
    ],
  };
  for (const shares of [
    [],
    [{ id: "p0", hp: 25 }],
    [{ id: "e0", hp: 1 }],
    [a.shares[0], a.shares[0]],
    [{ id: "p0", hp: 11 }, a.shares[1]],
  ])
    assert.throws(() => play(p, 0, { ...a, shares }));
  const q = play(p, 0, a);
  assert.deepEqual(q.health, [11, 15]);
  assert.equal(q.sheets[0].abilityUses, 1);
  assert.equal(q.combat!.fighters[1].dying, undefined);
  assert.throws(() => play(magicBattle(), 0, a));
});

const longRest = { type: "rest", kind: "long" } as const;
const trip = { type: "elapse", minutes: 899, reason: "Viaggio" } as const;
test("long rest benefits are a day apart across checkpoints and midnight", () => {
  let p = make();
  assert.equal(worldTime(p.session.worldMinutes), "Giorno 1 · 08:00");
  p = host(p, longRest);
  assert.equal(restWait(p.session), 960);
  assert.throws(() => host(p, longRest));
  p = host(p, { type: "rest", kind: "short" });
  assert.equal(restWait(p.session), 900);
  p = host(p, trip);
  const paused = host(p, { type: "checkpoint" });
  assert.throws(() => host(paused, trip));
  p = host(JSON.parse(JSON.stringify(paused)), { type: "resume" });
  assert.equal(worldTime(playerView(p, 1).worldMinutes), "Giorno 2 · 07:59");
  assert.throws(() => host(p, longRest));
  p = host(p, { ...trip, minutes: 1 });
  p = host(p, longRest);
  assert.equal(worldTime(p.session.worldMinutes), "Giorno 2 · 16:00");
});
test("only host advances bounded, documented game time between scenes", () => {
  const p = make();
  for (const minutes of [0, -1, 1.3, 10081, NaN])
    assert.throws(() => host(p, { ...trip, minutes }));
  assert.throws(() => host(p, { ...trip, reason: " " }));
  assert.throws(() => play(p, 0, trip as unknown as PlayerCommand));
  assert.throws(() => host(host(p, startFight), trip));
  assert.equal(
    host(p, { ...trip, minutes: 10080 }).session.worldMinutes,
    10080,
  );
});
test("simplified games keep their rest policy", () => {
  const p = make();
  p.session.rules = "simplified";
  assert.throws(() => host(p, trip));
  assert.equal(
    host(host(p, longRest), longRest).session.worldMinutes,
    undefined,
  );
});

test("group damage queues concentration saves in initiative order across devices", () => {
  const room = make();
  const p = host(room, { type: "startCombat", enemies: 1 });
  const order = p.combat!.fighters.filter((f) => f.seat !== null);
  for (const f of order) f.focus = { name: "Vento", until: 10 };
  const q = host(p, {
    type: "adjust",
    kind: "damage",
    targets: ["p0", "p1"],
    amount: 1,
    reason: "Grandine",
  });
  const save = (i: number) => ({
    type: "focusSave" as const,
    ...(i === 0 ? { physical: 20 } : {}),
  });
  const [first, second] = order.map((f) => f.seat!);
  assert.throws(() => play(q, second, save(second)));
  const r = play(q, first, save(first), 0.99);
  assert.throws(() => host(r, { type: "endCombat" }));
  const n = play(r, second, save(second), 0.99);
  assert.equal(
    n.combat!.fighters.filter((f) => f.focus && !f.focus.dc).length,
    2,
  );
  assert.equal(n.combat?.index, p.combat?.index);
});
