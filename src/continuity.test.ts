import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultSheet,
  LocalLobby,
  createAccess,
  replaceInvite,
} from "./lobby.ts";
import {
  createParty,
  hostCommand,
  playerCommand,
  playerView,
  hostView,
  type PartyState,
} from "./party.ts";
import { apply, start, adjacent } from "./game.ts";
import { discovered, revealed, terrain, near } from "./atlas.ts";
import { profile, checkBonus } from "./rules.ts";
import { seal, unseal } from "../supabase/memory.ts";
import { parseDM, narrate } from "./dm.ts";
const sheets = [
  {
    ...defaultSheet("A"),
    characterName: "Ada",
    ready: true,
    className: "Mago" as const,
    dice: "physical" as const,
  },
  {
    ...defaultSheet("B"),
    characterName: "Bea",
    ready: true,
    className: "Chierico" as const,
  },
];
const campaign = {
  title: "Nord",
  goal: "Aprire il valico",
  players: ["Ada", "Bea"],
  zones: [-1, 0, 1, 1, 2].map((parent, i) => ({
    parent,
    name: "Monte " + i,
    description: "Valle",
  })),
};
const make = () =>
  createParty(
    { ...start(campaign), rules: "5e", duration: "multi-session" },
    sheets,
  );
const host = (p: PartyState, a: Parameters<typeof hostCommand>[2]) =>
  hostCommand(p, p.revision, a, () => 0.5);
const me = (p: PartyState, a: Parameters<typeof playerCommand>[3]) =>
  playerCommand(p, 0, p.revision, a, () => 0.5);
test("5e level one scores, skill, saving throw and simple mode", () => {
  assert.equal(profile(sheets[0], true).scores[3], 13);
  assert.equal(checkBonus(sheets[0], true, 3, { skill: "Arcano" }), 3);
  assert.equal(checkBonus(sheets[0], true, 4, { save: true }), 2);
  assert.equal(checkBonus(sheets[0], false, 3, { skill: "Arcano" }), 1);
  assert.throws(() => checkBonus(sheets[0], true, 0, { skill: "Arcano" }));
  assert.throws(() =>
    checkBonus(sheets[0], true, 3, { skill: "Arcano", save: true }),
  );
});
for (const mode of ["vantaggio", "svantaggio"] as const)
  test("two physical dice · " + mode, () => {
    const p = host(make(), {
      type: "check",
      ability: 3,
      skill: "Arcano",
      dc: 15,
      reason: "Traccia",
      narration: "Un segno",
      mode,
    });
    const a = { type: "roll" as const, sides: 20, ability: 3, physical: 7 };
    assert.throws(() => me(p, a));
    assert.throws(() => me(p, { ...a, second: 21 }));
    const n = me(p, { ...a, second: 12 });
    assert.equal(n.lastRoll!.success, mode === "vantaggio");
    assert.equal(n.lastRoll!.bonus, 3);
    assert.match(n.session.log[0], /7, 12/);
  });
test("fog, alternate link, local individual positions, boundary checks", () => {
  let s = make().session;
  assert.equal(terrain(s.campaign.zones[1]), "peak");
  assert.ok(!discovered(s, 2));
  assert.equal(near(8, 9), false);
  s = apply(s, { type: "link", id: 4 });
  assert.ok(adjacent(s, 4));
  assert.ok(discovered(s, 4));
  s = apply(s, { type: "move", id: 4 });
  assert.ok(adjacent(s, 0));
  assert.throws(() => apply(s, { type: "step", seat: 0, cell: 0 }));
  const n = apply(s, { type: "step", seat: 0, cell: 30 });
  assert.deepEqual(n.local![4].tokens, [30, 31]);
  assert.ok(revealed(n).length > revealed(s).length);
  assert.ok(!revealed(n).includes(0));
});
test("checkpoint preserves active combat, missions, inventory, positions, hp and story", () => {
  let p = me(make(), {
    type: "equipment",
    inventory: "Sigillo",
    dice: "digital",
  });
  p = me(p, { type: "walk", cell: 32 });
  p = host(p, { type: "quest", text: "Faro" });
  p = host(p, { type: "toggle", index: 1 });
  p = host(p, { type: "correct", seat: 0, hp: 3, reason: "Rettifica" });
  p = host(p, { type: "startCombat", enemies: 1 });
  const saved = host(p, { type: "checkpoint" });
  assert.throws(() => me(saved, { type: "walk", cell: 31 }));
  const q = host(JSON.parse(JSON.stringify(saved)), { type: "resume" });
  const view = playerView(q, 0);
  assert.equal(view.cell, 32);
  assert.equal(view.quests![1].done, true);
  assert.equal(view.sheet.inventory, "Sigillo");
  assert.equal(view.health![0], 3);
  assert.deepEqual(view.combat, p.combat);
  assert.equal(q.session.chapter, 2);
  assert.ok(!JSON.stringify(playerView(q, 1)).includes("Sigillo"));
  assert.ok(!JSON.stringify(hostView(q)).includes("Sigillo"));
});
test("physical critical attack and bounded damage", () => {
  const p = host(make(), { type: "startCombat", enemies: 1 });
  const a = { type: "attack" as const, target: "e0" };
  assert.throws(() => me(p, a));
  assert.throws(() => me(p, { ...a, physical: [20, 6] }));
  assert.equal(me(p, { ...a, physical: [20, 6, 6] }).combat!.status, "victory");
  assert.equal(me(p, { ...a, physical: [1] }).combat!.index, 1);
});
test("spells use slots, cannot cast at wrong target, long rest replenishes", () => {
  let p = make();
  for (let i = 0; i < 2; i++) {
    p = host(p, { type: "startCombat", enemies: 1 });
    assert.throws(() =>
      me(p, { type: "cast", target: "p0", physical: [4, 4, 4] }),
    );
    p = me(p, { type: "cast", target: "e0", physical: [4, 4, 4] });
    assert.equal(p.combat!.status, "victory");
    p = host(p, { type: "endCombat" });
  }
  p = host(p, { type: "startCombat", enemies: 1 });
  assert.throws(() =>
    me(p, { type: "cast", target: "e0", physical: [4, 4, 4] }),
  );
  p = host(p, { type: "endCombat" });
  p = host(p, { type: "rest", kind: "long" });
  assert.equal(playerView(p, 0).slots, 2);
});
test("healing revives a fallen ally, enemy cannot receive it", () => {
  let p = host(make(), { type: "correct", seat: 0, hp: 0, reason: "Caduta" });
  p = host(p, { type: "startCombat", enemies: 1 });
  assert.throws(() =>
    playerCommand(p, 1, p.revision, { type: "cast", target: "e0" }),
  );
  p = playerCommand(
    p,
    1,
    p.revision,
    { type: "cast", target: "p0" },
    () => 0.5,
  );
  assert.ok(p.health![0] > 0);
  assert.equal(p.slots![1], 1);
});
test("one AI event at a time, validated consequences only", () => {
  const p = me(make(), { type: "intent", text: "Voglio passare" });
  assert.throws(() => me(p, { type: "intent", text: "Di nuovo" }));
  const a = { type: "dmResolve" as const, narration: "Passaggio", check: null };
  assert.throws(() =>
    host(p, { ...a, effect: { kind: "travel", value: "3" } }),
  );
  assert.equal(
    host(p, { ...a, effect: { kind: "travel", value: "1" } }).session.current,
    1,
  );
  assert.equal(
    host(p, { ...a, effect: { kind: "item", value: "Luce" } }).sheets[0]
      .inventory,
    "Luce",
  );
  assert.equal(
    host(p, { ...a, effect: { kind: "encounter", value: "2" } }).combat!
      .fighters.length,
    4,
  );
  assert.throws(() =>
    parseDM({ ...a, effect: { kind: "encounter", value: "12" } }),
  );
  assert.throws(() =>
    parseDM({
      ...a,
      effect: { kind: "item", value: "A" },
      check: { ability: 0, dc: 10, reason: "A" },
    }),
  );
});
test("sealed memory binds to campaign, survives CAS and never enters player response", async () => {
  const notes = { plot: "Il segreto del nord", recap: "È caduta la neve" },
    key = "x".repeat(48);
  const token = await seal(notes, campaign.title, key);
  assert.ok(!token.includes(notes.plot));
  assert.deepEqual(await unseal(token, campaign.title, key), notes);
  await assert.rejects(unseal(token, "Altra", key));
  await assert.rejects(
    unseal(token.slice(0, 12) + "AAA" + token.slice(15), campaign.title, key),
  );
  const p = host(make(), {
    type: "publish",
    narration: "Nevica",
    memory: token,
    check: null,
  });
  assert.equal(hostView(p).session.memory, token);
  assert.ok(!JSON.stringify(playerView(p, 0)).includes(token));
  assert.throws(() =>
    hostCommand(p, 0, {
      type: "publish",
      narration: "Troppo tardi",
      check: null,
    }),
  );
  const reply = await narrate(
    {
      title: "T",
      goal: "g",
      zone: "z",
      description: "D",
      history: [],
      action: "guardo",
      assistance: "guided",
    },
    "fake",
    async (_, init) => {
      const body = JSON.parse(String(init!.body));
      assert.deepEqual(
        JSON.parse(body.messages[1].content).privateNotes,
        notes,
      );
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                narration: "Sole",
                recap: "Nuovo",
                effect: null,
                check: null,
              }),
            },
          },
        ],
      });
    },
    notes,
  );
  assert.equal(reply.recap, "Nuovo");
  assert.ok(!("recap" in parseDM(reply)));
});
test("rotate one seat, retain other, deny old invite", async () => {
  const map = new Map(),
    lobby = new LocalLobby({
      getItem: (k) => map.get(k),
      setItem: (k, v) => map.set(k, v),
    });
  const a = createAccess(2, "local"),
    b = replaceInvite(a, 0);
  await lobby.create(a, ["A", "B"]);
  await lobby.rotate(a, 0, b.invites[0]);
  const access = { id: a.id, mode: a.mode, seat: 0, token: a.invites[0] };
  await assert.rejects(lobby.player(access));
  assert.equal(
    (await lobby.player({ ...access, token: b.invites[0] })).playerName,
    "A",
  );
  assert.equal(
    (await lobby.player({ ...access, seat: 1, token: a.invites[1] }))
      .playerName,
    "B",
  );
});

import { timing, minutesLeft } from "./timing.ts";
import { setupLink, prefill } from "./invitation.ts";
import { parseInvite } from "./lobby.ts";
test("duration excludes pauses and resets only for a new chapter", () => {
  let c = timing(undefined, "start", 0);
  assert.equal(minutesLeft(c, 2, 900000), 105);
  c = timing(c, "pause", 900000);
  assert.equal(minutesLeft(c, 2, 1800000), 105);
  c = timing(c, "resume", 1800000);
  assert.equal(minutesLeft(c, 2, 2100000), 100);
  assert.equal(minutesLeft(c, 2, 90_000_000), 0);
  c = timing(c, "checkpoint", 2100000);
  assert.equal(minutesLeft(c, 2, 9e6), 120);
});
test("lobby defaults are hints and preserve the player’s saved choice", () => {
  const a = createAccess(2, "remote"),
    u = new URL(
      setupLink("https://example.test/", a, 0, {
        rules: "5e",
        dice: "physical",
      }),
    );
  assert.equal(parseInvite(u.hash)?.token, a.invites[0]);
  assert.ok(!u.toString().includes(a.secret));
  assert.equal(prefill(defaultSheet("Ada"), u.hash).dice, "physical");
  assert.equal(prefill(sheets[1], u.hash).dice, "digital");
});
