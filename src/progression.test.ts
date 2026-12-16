import test from "node:test";
import assert from "node:assert/strict";
import { classes, defaultSheet, validateSheet, type Sheet } from "./lobby.ts";
import { start } from "./game.ts";
import { levelOf, thresholds, spellRanks } from "./progression.ts";
import { profile, checkBonus } from "./rules.ts";
import {
  createParty,
  hostCommand,
  hostView,
  playerView,
  playerCommand,
  type PartyState,
  type HostCommand,
  type PlayerCommand,
} from "./party.ts";

function game(name: Sheet["className"] = "Guerriero", five = true) {
  const sheet = {
    ...defaultSheet("A"),
    characterName: "Ada",
    ready: true,
    className: name,
    dice: "physical" as const,
  };
  const session = start({
    title: "Il pozzo",
    goal: "Salire",
    players: ["Ada"],
    zones: [-1, 0, 1].map((parent, i) => ({
      parent,
      name: "Via " + i,
      description: "Via",
    })),
  });
  return createParty(
    {
      ...session,
      duration: "multi-session",
      rules: five ? "5e" : "simplified",
    },
    [sheet],
  );
}
const host = (p: PartyState, a: HostCommand) =>
  hostCommand(p, p.revision, a, () => 0.5);
const play = (p: PartyState, a: PlayerCommand) =>
  playerCommand(p, 0, p.revision, a, () => 0.5);
const award = (p: PartyState, amount: number) =>
  host(p, { type: "award", amount, reason: "Il ponte" });
const fight = (p: PartyState) => host(p, { type: "startCombat", enemies: 1 });
test("all twelve classes from 1 to 20 with monotonic HP, proficiency, fixed progression", () => {
  assert.equal(classes.length, 12);
  for (const name of classes) {
    const sheet = game(name).sheets[0];
    assert.equal(validateSheet(sheet).className, name);
    let hp = 0;
    for (const [i, t] of thresholds.entries()) {
      assert.equal(levelOf(t), i + 1);
      if (t) assert.equal(levelOf(t - 1), i);
      const stats = profile(sheet, true, i + 1);
      assert.equal(stats.prof, 2 + Math.floor(i / 4));
      assert.ok(stats.hp > hp);
      hp = stats.hp;
    }
  }
  assert.deepEqual(spellRanks("Mago", 20), [4, 3, 3, 3, 3, 2, 2, 1, 1]);
  assert.deepEqual(spellRanks("Paladino", 20), [4, 3, 3, 3, 2]);
  assert.deepEqual(spellRanks("Warlock", 17), [0, 0, 0, 0, 4]);
  assert.deepEqual(spellRanks("Ranger", 1), []);
  assert.equal(
    checkBonus(game("Ladro").sheets[0], true, 1, { skill: "Furtività" }, 20),
    14,
  );
});
test("only host awards XP, max level and safe integers enforced, simple game unchanged", () => {
  const p = game();
  for (const amount of [0, -1, 0.2, Infinity, 355001])
    assert.throws(() => award(p, amount));
  assert.throws(() => award(game("Ladro", false), 300));
  assert.throws(() => award(fight(p), 300));
  assert.throws(() =>
    play(p, {
      type: "award",
      amount: 300,
      reason: "No",
    } as unknown as PlayerCommand),
  );
  assert.throws(() => award(award(p, 355000), 1));
  assert.equal(award(award(p, 299), 1).session.xp, 300);
});
test("level and personal improvements survive resumption, re-evaluate Constitution and preserve missing HP", () => {
  let p = host(game(), { type: "correct", seat: 0, hp: 3, reason: "Caduta" });
  const loss = p.maxHealth![0] - 3;
  p = award(p, 2700);
  const max = p.maxHealth![0];
  assert.equal(p.health![0], max - loss);
  p = play(p, { type: "improve", pair: [2, 2] });
  assert.equal(p.maxHealth![0], max + 4);
  assert.equal(p.health![0], max + 4 - loss);
  assert.throws(() => play(p, { type: "improve", pair: [1, 1] }));
  p = host(JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))), {
    type: "resume",
  });
  assert.equal(playerView(p, 0).xp, 2700);
  assert.deepEqual(playerView(p, 0).sheet.boosts, [2, 2]);
  assert.ok(!("pools" in hostView(p)));
  assert.ok(!JSON.stringify(hostView(p)).includes("boosts"));
});
test("character creation strips fake increases and 20 is the ordinary cap", () => {
  let p = award(game(), 355000);
  assert.ok(!validateSheet({ ...p.sheets[0], boosts: [0, 0] }).boosts);
  for (let i = 0; i < 2; i++) p = play(p, { type: "improve", pair: [0, 0] });
  assert.throws(() => play(p, { type: "improve", pair: [0, 0] }));
  assert.throws(() => play(p, { type: "improve", pair: [0, 12] }));
});
test("higher spell ranks, legacy spent slots, hit dice and long rests", () => {
  let p = game("Mago");
  p = award({ ...p, pools: undefined, slots: [1] }, 900);
  assert.deepEqual(playerView(p, 0).ranks, [3, 2]);
  p = fight(p);
  assert.throws(() =>
    play(p, { type: "cast", rank: 3, target: "e0", physical: [3, 3, 3, 3, 3] }),
  );
  p = play(p, { type: "cast", rank: 2, target: "e0", physical: [3, 3, 3, 3] });
  assert.equal(p.combat?.status, "victory");
  assert.deepEqual(playerView(p, 0).ranks, [3, 1]);
  p = host(p, { type: "endCombat" });
  p = host(p, { type: "correct", seat: 0, hp: 1, reason: "Caduta" });
  p = host(p, { type: "rest", kind: "short" });
  assert.equal(playerView(p, 0).diceLeft, 2);
  p = host(p, { type: "rest", kind: "long" });
  assert.deepEqual(playerView(p, 0).ranks, [4, 2]);
  assert.equal(playerView(p, 0).diceLeft, 3);
});
test("fighter extra attacks use a single turn, pact slots refresh on a short rest", () => {
  let p = fight(award(game(), 6500));
  p = play(p, { type: "attack", target: "e0", physical: [1] });
  assert.equal(p.combat?.extra, 1);
  p = play(p, { type: "attack", target: "e0", physical: [1] });
  assert.equal(p.combat!.fighters[p.combat!.index].seat, null);
  let w = fight(game("Warlock"));
  w = play(w, { type: "cast", target: "p0", physical: [] });
  assert.equal(w.combat?.fighters[0].temp, 5);
  assert.equal(playerView(w, 0).slots, 0);
  w = host(w, { type: "enemyAttack" });
  assert.equal(w.combat!.fighters[1].hp, 2);
  w = host(host(w, { type: "endCombat" }), { type: "rest", kind: "short" });
  assert.equal(playerView(w, 0).slots, 1);
});
