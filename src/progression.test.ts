import { carried, checkPack, weight, basicGear } from "./gear.ts";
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

function down() {
  let p = host(game(), { type: "correct", seat: 0, hp: 1, reason: "Prova" });
  p = play(fight(p), { type: "attack", target: "e0", physical: [1] });
  return host(p, { type: "enemyAttack" });
}
test("a lone fallen character keeps saving, a natural 20 restores the same turn", () => {
  const p = down();
  assert.equal(p.health![0], 0);
  assert.equal(p.combat?.status, "active");
  assert.throws(() => host(p, { type: "endCombat" }));
  assert.throws(() => play(p, { type: "attack", target: "e0", physical: [1] }));
  assert.throws(() => play(p, { type: "deathSave", physical: [0] }));
  const q = play(p, { type: "deathSave", physical: [20] });
  assert.equal(q.health![0], 1);
  assert.equal(q.combat?.index, p.combat?.index);
  assert.equal(q.combat?.fighters[0].dying, undefined);
  assert.throws(() => play(q, { type: "deathSave", physical: [10] }));
});
test("failed saves survive checkpoint, natural one counts twice and rest cannot resurrect", () => {
  let p = play(down(), { type: "deathSave", physical: [1] });
  assert.equal(p.combat?.fighters[0].dying?.failures, 2);
  p = host(JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))), {
    type: "resume",
  });
  p = play(p, { type: "deathSave", physical: [9] });
  assert.equal(p.combat?.status, "defeat");
  p = host(host(p, { type: "endCombat" }), { type: "rest", kind: "long" });
  assert.equal(p.health![0], 0);
  assert.equal(playerView(p, 0).dead?.[0], true);
  assert.throws(() => play(p, { type: "intent", text: "Ciao" }));
  p = host(p, { type: "correct", seat: 0, hp: 1, reason: "Ritorno" });
  assert.equal(p.dead?.[0], false);
});
test("three successes stabilize without restoring hit points", () => {
  let p = down();
  for (const d of [10, 11, 15])
    p = play(p, { type: "deathSave", physical: [d] });
  assert.equal(p.combat?.status, "defeat");
  assert.equal(p.health![0], 0);
  assert.equal(p.combat!.fighters[0].dying, undefined);
  assert.ok(!p.dead?.[0]);
});
test("medicine stabilizes an ally, not an enemy, and healing clears death saves", () => {
  const p = down(),
    ally = {
      ...p.sheets[0],
      characterName: "Ivo",
      className: "Chierico" as const,
    };
  const add = {
    ...p.combat!.fighters[0],
    hp: 5,
    dying: undefined,
    seat: 1,
    id: "p1",
    name: "Ivo",
  };
  const party = {
    ...p,
    sheets: [...p.sheets, ally],
    pools: [[], [2]],
    combat: { ...p.combat!, fighters: [...p.combat!.fighters, add], index: 2 },
  };
  const help = (a: PlayerCommand) => playerCommand(party, 1, p.revision, a);
  assert.throws(() =>
    help({ type: "stabilize", target: "e0", physical: [20] }),
  );
  const q = help({ type: "stabilize", target: "p0", physical: [18] });
  assert.equal(q.combat?.fighters[0].dying, undefined);
  assert.equal(q.health![0], 0);
  const revived = help({ type: "cast", rank: 1, target: "p0", physical: [6] });
  assert.equal(revived.combat?.fighters[0].dying, undefined);
  assert.ok(revived.health![0] > 0);
});
test("massive damage bypasses saves, simplified mode still uses KO", () => {
  for (const simple of [true, false]) {
    let p = host(game("Mago", !simple), {
      type: "correct",
      seat: 0,
      hp: 1,
      reason: "Prova",
    });
    p = play(fight(p), { type: "attack", target: "e0", physical: [1] });
    p = hostCommand(p, p.revision, { type: "enemyAttack" }, () => 0.99);
    assert.equal(p.combat?.status, "defeat");
    assert.equal(p.dead?.[0], !simple);
  }
});
test("5e cantrips scale, crit only on attack rolls and never spend a slot", () => {
  for (const [xp, scale] of [
    [1, 1],
    [6500, 2],
    [85000, 3],
    [225000, 4],
  ]) {
    const p = fight(award(game("Mago"), xp));
    const cmd = {
      type: "cantrip" as const,
      target: "e0",
      physical: [20, ...Array(scale * 2).fill(1)],
    };
    const q = play(p, cmd);
    assert.deepEqual(q.pools, p.pools);
    assert.equal(q.combat?.last?.sides.length, 1 + 2 * scale);
    assert.throws(() => play(p, { ...cmd, physical: [20, 1] }));
    assert.equal(play(p, { ...cmd, physical: [1] }).combat!.fighters[1].hp, 7);
  }
});
test("spell saves use server randomness and bard disadvantage applies once", () => {
  const p = fight(game("Bardo"));
  const action = { type: "cantrip" as const, target: "e0", physical: [2] };
  const q = playerCommand(p, 0, p.revision, action, () => 0);
  assert.equal(q.combat!.fighters[1].hp, 5);
  assert.equal(q.combat!.fighters[1].distracted, true);
  const enemy = host(q, { type: "enemyAttack" });
  assert.deepEqual(enemy.combat?.last?.sides.slice(0, 2), [20, 20]);
  assert.equal(enemy.combat!.fighters[1].distracted, false);
  const resisted = playerCommand(p, 0, p.revision, action, () => 0.99);
  assert.equal(resisted.combat!.fighters[1].hp, 7);
  assert.throws(() => play(p, { ...action, physical: [1, 1] }));
});
test("cantrips cannot bypass rules, class or initiative checks", () => {
  const cmd = { type: "cantrip" as const, target: "e0", physical: [1] };
  assert.throws(() => play(fight(game("Guerriero")), cmd));
  assert.throws(() => play(fight(game("Mago", false)), cmd));
  assert.throws(() => play(fight(game("Mago")), { ...cmd, target: "p0" }));
  const p = play(fight(game("Mago")), cmd);
  assert.throws(() => play(p, cmd));
});
test("5e loadout changes armor, attack dice and stealth while keeping the inventory private", () => {
  const p = play(game(), {
    type: "equipment",
    pack: { greatsword: 1, plate: 1 },
    gear: { weapon: "greatsword", armor: "plate", shield: false },
    inventory: "Privato",
    dice: "physical",
  });
  const f = fight(p),
    actor = f.combat!.fighters[0];
  assert.equal(actor.ac, 18);
  assert.equal(actor.dice, 2);
  assert.throws(() =>
    play(f, { type: "attack", target: "e0", physical: [20, 1, 1] }),
  );
  const q = play(f, {
    type: "attack",
    target: "e0",
    physical: [20, 1, 1, 1, 1],
  });
  assert.equal(q.combat?.status, "victory");
  const check = {
    type: "check" as const,
    skill: "Furtività",
    ability: 1,
    dc: 10,
    narration: "Ombre",
    reason: "Nascondersi",
  };
  assert.equal(host(p, check).pendingCheck?.mode, "svantaggio");
  assert.equal(
    host(p, { ...check, mode: "vantaggio" }).pendingCheck?.mode,
    "normale",
  );
  assert.ok(!JSON.stringify(hostView(p)).includes("Privato"));
  const restored = host(
    JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))),
    { type: "resume" },
  );
  assert.equal(playerView(restored, 0).sheet.gear?.armor, "plate");
});
test("no illegal equipment, forged armor, oversized dice or mid-battle changes", () => {
  const gear = {
    type: "equipment" as const,
    inventory: "",
    dice: "digital" as const,
    pack: { longsword: 1, plate: 1, shield: 1 },
    gear: { weapon: "longsword", armor: "plate", shield: true },
  };
  const p = play(game(), gear);
  assert.equal(fight(p).combat!.fighters[0].ac, 20);
  for (const room of [game("Mago"), game("Guerriero", false), fight(p)])
    assert.throws(() => play(room, gear));
  for (const patch of [
    { weapon: "greataxe" },
    { weapon: "invalid" },
    { armor: "invalid" },
    { shield: 123 },
  ])
    assert.throws(() =>
      play(p, {
        ...gear,
        gear: { ...gear.gear, ...patch } as typeof gear.gear,
      }),
    );
});
test("second wind is a bonus, keeps an extra attack and recharges only on rest", () => {
  let p = fight(
    host(award(game(), 6500), {
      type: "correct",
      seat: 0,
      hp: 3,
      reason: "Ferita",
    }),
  );
  p = play(p, { type: "attack", target: "e0", physical: [1] });
  const wind = { type: "feature" as const, physical: [4] };
  assert.throws(() => play(p, { ...wind, physical: [11] }));
  p = play(p, wind);
  assert.equal(p.health![0], 12);
  assert.equal(p.combat!.extra, 1);
  assert.equal(p.combat!.fighters[p.combat!.index].seat, 0);
  assert.throws(() => play(p, wind));
  p = host(JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))), {
    type: "resume",
  });
  assert.throws(() => play(p, wind));
  p = host(host(p, { type: "endCombat" }), { type: "rest", kind: "short" });
  assert.equal(playerView(p, 0).sheet.abilityUses, 0);
  assert.ok(!JSON.stringify(hostView(p)).includes("abilityUses"));
  assert.ok(play(p, wind).health![0] > p.health![0]);
});
test("lay on hands validates points and action economy, short rest preserves spending", () => {
  let p = host(game("Paladino"), {
    type: "correct",
    seat: 0,
    hp: 1,
    reason: "Ferita",
  });
  const lay = { type: "feature" as const, amount: 4, target: 0 };
  for (const amount of [-1, 0, 1.2, 6])
    assert.throws(() => play(p, { ...lay, amount }));
  assert.throws(() => play(p, { ...lay, target: 10 }));
  p = play(fight(p), lay);
  assert.equal(p.health![0], 5);
  assert.equal(p.combat!.fighters[p.combat!.index].seat, null);
  p = host(host(p, { type: "endCombat" }), { type: "rest", kind: "short" });
  assert.equal(p.sheets[0].abilityUses, 4);
  assert.throws(() => play(p, { ...lay, amount: 2 }));
  assert.equal(
    host(p, { type: "rest", kind: "long" }).sheets[0].abilityUses,
    0,
  );
});
test("barbarian rage halves enemy damage and adds strength damage", () => {
  let p = play(fight(game("Barbaro")), { type: "feature" });
  assert.throws(() => play(p, { type: "feature" }));
  const hp = p.health![0];
  p = play(p, { type: "attack", physical: [15, 1], target: "e0" });
  assert.equal(p.combat!.fighters[1].hp, 1);
  p = host(p, { type: "enemyAttack" });
  assert.equal(p.health![0], hp - 2);
  assert.equal(p.combat!.fighters[0].rage?.damage, 2);
});
test("rogue sneak dice double on a critical hit and require a compatible weapon", () => {
  const p = award(game("Ladro"), 6500);
  const attack = {
    type: "attack" as const,
    sneak: true,
    target: "e0",
    physical: [20, 1, 1, 1, 1, 1, 1, 1, 1],
  };
  assert.throws(() => play(fight(p), attack));
  const q = fight(
    play(p, {
      type: "equipment",
      inventory: "",
      dice: "physical",
      pack: { rapier: 1, leather: 1 },
      gear: { weapon: "rapier", armor: "leather", shield: false },
    }),
  );
  assert.throws(() => play(q, { ...attack, physical: [20, 8, 8] }));
  assert.deepEqual(
    play(q, attack).combat?.last?.sides,
    [20, 8, 8, 6, 6, 6, 6, 6, 6],
  );
});
test("arcane recovery restores only spent slots within the allowed combined rank once", () => {
  let p = award(game("Mago"), 6500);
  const use = { type: "useSlot" as const, name: "Volo", rank: 3 };
  assert.throws(() => play(p, { ...use, rank: 4 }));
  p = play(p, use);
  assert.deepEqual(p.pools![0], [4, 3, 1]);
  assert.throws(() => play(p, { type: "feature", ranks: [3] }));
  p = host(p, { type: "rest", kind: "short" });
  for (const ranks of [[], [1], [2, 2], [4], [3, 3]])
    assert.throws(() => play(p, { type: "feature", ranks }));
  p = play(p, { type: "feature", ranks: [3] });
  assert.deepEqual(p.pools![0], [4, 3, 2]);
  p = host(play(p, use), { type: "rest", kind: "short" });
  assert.throws(() => play(p, { type: "feature", ranks: [3] }));
  p = play(fight(p), use);
  assert.equal(p.combat!.fighters[p.combat!.index].seat, null);
  assert.equal(playerView(p, 0).ranks![2], 0);
});
test("manual resources, access checks and rest schedules for non-automated class effects", () => {
  const a = { type: "feature" as const, amount: 1, detail: "Prova" };
  for (const c of [
    "Bardo",
    "Monaco",
    "Druido",
    "Stregone",
    "Chierico",
  ] as const) {
    let p = award(game(c), 6500);
    assert.throws(() => play(p, { ...a, amount: 50 }));
    assert.throws(() => play(p, { ...a, detail: "" }));
    assert.throws(() => play(host(p, { type: "pause" }), a));
    p = play(p, a);
    assert.equal(p.sheets[0].abilityUses, 1);
    p = host(p, { type: "rest", kind: "short" });
    assert.equal(p.sheets[0].abilityUses, c === "Stregone" ? 1 : 0);
    assert.equal(
      host(p, { type: "rest", kind: "long" }).sheets[0].abilityUses,
      0,
    );
  }
  assert.throws(() => play(game("Monaco"), a));
  assert.throws(() => play(game("Bardo", false), a));
});
test("an unarmored monk keeps Wisdom AC with bows and does not apply martial arts to elven weapons", () => {
  const monk: Sheet = {
    ...game("Monaco").sheets[0],
    species: "Elfo",
    scores: [8, 15, 13, 12, 14, 10],
  };
  for (const [weapon, sides, bonus] of [
    ["shortbow", 6, 3],
    ["longbow", 8, 3],
    ["longsword", 8, -1],
    ["shortsword", 10, 3],
    ["staff", 10, 3],
  ] as const) {
    const stats = profile(
      {
        ...monk,
        gear: { weapon, shield: false, armor: "none" },
      },
      true,
      17,
    );
    assert.equal(stats.ac, 15, weapon);
    assert.equal(stats.gear?.sides, sides, weapon);
    assert.equal(stats.gear?.bonus, bonus, weapon);
  }
});
test("monk unarmed damage follows martial arts, with the same physical dice in combat", () => {
  const equip = {
    type: "equipment" as const,
    inventory: "",
    dice: "physical" as const,
    gear: { weapon: "unarmed", armor: "none", shield: false },
  };
  const room = play(game("Monaco"), equip);
  for (const [level, sides] of [
    [1, 4],
    [4, 4],
    [5, 6],
    [10, 6],
    [11, 8],
    [16, 8],
    [17, 10],
    [20, 10],
  ]) {
    const p = fight(level === 1 ? room : award(room, thresholds[level - 1]));
    assert.equal(p.combat!.fighters[0].damage, sides);
    const action = {
      type: "attack" as const,
      target: "e0",
      physical: [20, sides, sides],
    };
    assert.throws(() =>
      play(p, { ...action, physical: [20, sides, sides + 1] }),
    );
    assert.deepEqual(play(p, action).combat?.last?.sides, [20, sides, sides]);
  }
  assert.throws(() => play(game("Guerriero"), equip));
});

const miss = { type: "attack" as const, target: "e0", physical: [1] };
test("a monk can add one unarmed d4 but not another action or chain", () => {
  const monk = fight(game("Monaco"));
  const p = play(monk, { ...miss, follow: "martial" });
  assert.equal(p.combat?.extra, 1);
  assert.equal(p.combat?.follow, "martial");
  assert.equal(p.sheets[0].abilityUses, undefined);
  assert.throws(() => play(monk, { ...miss, follow: "flurry" }));
  assert.throws(() => play(p, { ...miss, follow: "martial" }));
  assert.throws(() => play(p, { type: "dodge" }));
  assert.throws(() => play(p, { ...miss, physical: [20, 5, 5] }));
  const q = play(p, { ...miss, physical: [20, 1, 1] });
  assert.deepEqual(q.combat?.last?.sides, [20, 4, 4]);
  assert.equal(q.combat?.follow, undefined);
  assert.equal(q.combat?.fighters[q.combat!.index].id, "e0");
});
test("flurry costs one ki only with a continuing encounter, persists and refreshes on short rest", () => {
  const monk = fight(award(game("Monaco"), 300));
  const move = { ...miss, follow: "flurry" as const };
  const victory = play(monk, { ...move, physical: [20, 6, 6] });
  assert.equal(victory.combat?.status, "victory");
  assert.equal(victory.sheets[0].abilityUses, undefined);
  const p = play(monk, move);
  assert.equal(p.combat?.extra, 2);
  assert.equal(p.sheets[0].abilityUses, 1);
  const resumed = host(
    JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))),
    { type: "resume" },
  );
  const n = play(resumed, miss);
  assert.equal(n.combat?.extra, 1);
  assert.equal(n.combat?.follow, "flurry");
  assert.throws(() => play(n, move));
  assert.equal(play(n, { type: "pass" }).combat?.extra, undefined);
  const q = play(n, miss);
  assert.equal(q.sheets[0].abilityUses, 1);
  const end = host(q, { type: "endCombat" });
  const rested = host(end, { type: "rest", kind: "short" });
  assert.equal(rested.sheets[0].abilityUses, 0);
  const exhausted = play(award(game("Monaco"), 300), {
    type: "feature",
    amount: 2,
    detail: "Tecnica",
  });
  assert.throws(() => play(fight(exhausted), move));
});
test("fighter action surge grants a full extra attack action once per turn, separate from second wind", () => {
  const move = { ...miss, follow: "surge" as const };
  assert.throws(() => play(fight(game()), move));
  assert.throws(() => play(fight(award(game("Barbaro"), 300)), move));
  const fighter = fight(award(game(), 6500));
  assert.throws(() => play(fighter, move));
  const p = play(play(fighter, miss), move);
  assert.equal(p.combat?.extra, 2);
  assert.equal(p.sheets[0].surges, 1);
  assert.equal(p.sheets[0].abilityUses, undefined);
  const n = play(p, miss);
  assert.throws(() => play(n, move));
  const next = host(play(n, miss), { type: "enemyAttack" });
  assert.throws(() => play(play(next, miss), move));
  const close = host(next, { type: "endCombat" });
  const rested = host(close, { type: "rest", kind: "short" });
  assert.equal(rested.sheets[0].surges, 0);
  assert.equal(play(play(fight(rested), miss), move).combat?.extra, 2);
});
test("level 17 fighter has two surges per rest but cannot chain on the same turn", () => {
  const move = { ...miss, follow: "surge" as const };
  const spend = (p: PartyState) => play(play(play(p, miss), miss), move);
  const p = spend(fight(award(game(), 225000)));
  assert.equal(p.combat?.extra, 3);
  assert.throws(() => spend(p));
  const q = spend(host(play(p, { type: "pass" }), { type: "enemyAttack" }));
  assert.equal(q.sheets[0].surges, 2);
  assert.throws(() =>
    spend(host(play(q, { type: "pass" }), { type: "enemyAttack" })),
  );
});
test("divine smite doubles all dice on a critical and only spends a slot on a hit", () => {
  const p = fight(award(game("Paladino"), 300));
  const move = { ...miss, smite: 1 };
  const q = play(p, move);
  assert.equal(q.slots?.[0], p.slots?.[0]);
  assert.throws(() => play(p, { ...move, physical: [20, 1, 1, 1, 1] }));
  const hit = play(p, { ...move, physical: [20, 1, 1, 1, 1, 1, 1] });
  assert.equal(hit.slots![0], p.slots![0] - 1);
  assert.deepEqual(hit.combat?.last?.sides, [20, 6, 6, 8, 8, 8, 8]);
  assert.match(hit.session.log[0], /Punizione divina/);
  const strong = play(fight(award(game("Paladino"), 225000)), {
    ...move,
    smite: 5,
    physical: [18, 1, 1, 1, 1, 1, 1],
  });
  assert.deepEqual(strong.combat?.last?.sides, [20, 6, 8, 8, 8, 8, 8]);
});
test("ranged, invalid, exhausted or wrong-class smites cannot spend slots", () => {
  const pal = award(game("Paladino"), 300);
  const move = { ...miss, smite: 1 };
  const ranged = play(pal, {
    type: "equipment",
    inventory: "",
    dice: "physical",
    pack: { shortbow: 1, arrows: 2 },
    gear: { weapon: "shortbow", armor: "none", shield: false },
  });
  for (const p of [
    game("Paladino"),
    game("Mago"),
    ranged,
    game("Paladino", false),
  ])
    assert.throws(() => play(fight(p), move));
  for (const smite of [0, -1, 1.3, 2, Infinity])
    assert.throws(() => play(fight(pal), { ...move, smite }));
  const spend = { type: "useSlot" as const, rank: 1, name: "Benedizione" };
  assert.throws(() => play(fight(play(play(pal, spend), spend)), move));
});
test("dodge forces the lower enemy attack through the round, passing does not", () => {
  const p = fight(game());
  const dodge = play(p, { type: "dodge" });
  assert.throws(() => play(dodge, { type: "dodge" }));
  const rolls = [0.99, 0];
  const q = hostCommand(
    dodge,
    dodge.revision,
    { type: "enemyAttack" },
    () => rolls.shift()!,
  );
  assert.equal(q.health![0], p.health![0]);
  assert.deepEqual(q.combat!.last!.values, [20, 1]);
  assert.equal(q.combat!.fighters[0].dodging, false);
  const n = host(play(q, { type: "pass" }), { type: "enemyAttack" });
  assert.equal(n.combat?.last?.sides.filter((d) => d === 20).length, 1);
  assert.throws(() => play(game(), { type: "pass" }));
});

const bow = {
  type: "equipment" as const,
  inventory: "Nota privata",
  dice: "physical" as const,
  gear: { weapon: "longbow", armor: "none", shield: false },
  pack: { longbow: 1, arrows: 2 },
};
test("pack totals have exact arrow boundaries and reject malformed supplies", () => {
  assert.equal(weight({ arrows: 20, shortbow: 1, rope: 1 }), 13);
  assert.deepEqual(checkPack({ rope: 15 }, basicGear, 10), { rope: 15 });
  assert.throws(() => checkPack({ rope: 15, arrows: 1 }, basicGear, 10));
  for (const pack of [
    { arrows: -1 },
    { arrows: 1.2 },
    { arrows: 1000 },
    { arrows: NaN },
    { other: 1 },
    { constructor: 1 },
    JSON.parse('{"__proto__":1}'),
    [],
    null,
    { arrows: "1" },
  ])
    assert.throws(() => play(game(), { ...bow, gear: basicGear, pack }));
});
test("pack enforces ownership, class, weight, privacy and scene locks", () => {
  const p = play(game(), bow);
  assert.throws(() => play(game(), { ...bow, pack: { arrows: 1 } }));
  assert.throws(() => play(game("Mago"), bow));
  assert.throws(() => play(p, { ...bow, pack: { longbow: 1, rope: 90 } }));
  assert.throws(() => play(p, { ...bow, gear: undefined, pack: {} }));
  assert.throws(() => play(fight(p), bow));
  assert.throws(() =>
    play(game("Guerriero", false), { ...bow, gear: undefined }),
  );
  assert.ok(!JSON.stringify(hostView(p)).includes("longbow"));
  assert.deepEqual(playerView(p, 0).sheet.pack, bow.pack);
});
test("a missed arrow, action surge and a critical spend exactly one each across reconnects", () => {
  const p = fight(play(award(game(), 300), bow));
  assert.throws(() => play(p, { ...miss, physical: [20, 1] }));
  assert.throws(() => play(p, { ...miss, target: "p0" }));
  const shot = play(p, { ...miss, follow: "surge" });
  assert.equal(shot.sheets[0].surges, 1);
  assert.equal(shot.sheets[0].pack?.arrows, 1);
  assert.equal(p.sheets[0].pack?.arrows, 2);
  const resumed = host(
    JSON.parse(JSON.stringify(host(shot, { type: "checkpoint" }))),
    { type: "resume" },
  );
  assert.throws(() => playerCommand(resumed, 0, p.revision, miss));
  assert.equal(resumed.sheets[0].pack?.arrows, 1);
  const end = play(resumed, { ...miss, physical: [20, 2, 2] });
  assert.equal(end.sheets[0].pack?.arrows, 0);
  assert.equal(carried(end.sheets[0]).arrows, 0);
});
test("an empty quiver blocks extra attacks but permits ending the turn", () => {
  const p = fight(
    play(award(game(), 6500), { ...bow, pack: { longbow: 1, arrows: 1 } }),
  );
  const q = play(p, miss);
  assert.throws(() => play(q, miss), /Frecce esaurite/);
  const n = host(play(q, { type: "pass" }), { type: "endCombat" });
  const rested = host(n, { type: "rest", kind: "long" });
  assert.throws(() => play(fight(rested), miss), /Frecce esaurite/);
  assert.equal(play(rested, bow).sheets[0].pack?.arrows, 2);
});
test("legacy bow gets one quiver and digital attacks persist its consumption", () => {
  const p = game();
  p.sheets[0].gear = bow.gear;
  p.sheets[0].dice = "digital";
  assert.deepEqual(carried(p.sheets[0]), { longbow: 1, arrows: 20 });
  const q = play(fight(p), { type: "attack", target: "e0" });
  assert.equal(carried(q.sheets[0]).arrows, 19);
  assert.equal(carried(JSON.parse(JSON.stringify(q.sheets[0]))).arrows, 19);
});

const arena = (p = game()) =>
  host(p, { type: "startCombat", enemies: 1, tactical: true });
const go = (cell: number) => ({ type: "march" as const, cell });
test("tactical paths exclude occupied cells, cover, wraparound and steps beyond remaining speed", () => {
  const p = arena();
  assert.equal(p.combat!.fighters[0].cell, 28);
  for (const cell of [-1, 63, 29.3, 28, 31, 34, 35])
    assert.throws(() => play(p, go(cell)));
  assert.throws(() => play(p, miss), /portata/);
  const q = play(p, go(33));
  assert.equal(q.combat?.moved, 5);
  assert.throws(() => play(q, go(29)));
  assert.throws(() => playerCommand(q, 0, p.revision, go(32)));
  const z = host(JSON.parse(JSON.stringify(host(q, { type: "checkpoint" }))), {
    type: "resume",
  });
  assert.equal(z.combat?.moved, 5);
  const next = play(z, miss);
  assert.equal(next.combat?.moved, undefined);
  assert.throws(() => play(next, go(32)));
  assert.equal(host(next, { type: "enemyAttack" }).combat?.index, 0);
});
test("movement is shared by extra attacks, corrections and action surge", () => {
  const p = play(arena(award(game(), 6500)), go(33));
  const q = play(p, miss);
  assert.equal(q.combat?.moved, 5);
  const r = host(q, {
    type: "adjust",
    kind: "damage",
    amount: 1,
    targets: ["e0"],
    reason: "Fuoco",
  });
  assert.equal(r.combat?.moved, 5);
  const n = play(r, { ...miss, follow: "surge" });
  assert.equal(n.combat?.moved, 5);
  assert.equal(play(n, go(24)).combat?.moved, 6);
  assert.throws(() => play(play(n, go(24)), go(33)));
});
test("bow shots apply cover and close range disadvantage, with one arrow spent", () => {
  const p = arena(play(game(), bow));
  const [archer, enemy] = p.combat!.fighters;
  const face = enemy.ac - archer.attack;
  const q = play(p, { ...miss, physical: [face] });
  assert.equal(q.combat?.fighters[1].hp, enemy.hp);
  assert.match(q.combat!.log[0], /copertura/);
  const close = play(p, go(33));
  assert.throws(() => play(close, miss));
  const n = play(close, { ...miss, physical: [20, 1] });
  assert.equal(n.sheets[0].pack?.arrows, 1);
  assert.deepEqual(n.combat?.last?.values, [20, 1]);
  assert.equal(n.combat?.fighters[1].hp, enemy.hp);
});
test("enemy pursues without attacking across the board, then closes and strikes", () => {
  const p = play(arena(), go(27));
  p.combat!.fighters[1].cell = 35; // Opposite edges, eight squares apart.
  const q = host(play(p, { type: "pass" }), { type: "enemyAttack" });
  assert.equal(q.combat?.index, 0);
  assert.notEqual(q.combat?.fighters[1].cell, 34);
  assert.equal(q.combat?.last?.values.length, 0);
  const n = host(play(q, { type: "pass" }), { type: "enemyAttack" });
  assert.ok(n.combat!.last!.values.length > 0);
});
test("tactics are opt-in, await initiative, and use short species speed", () => {
  assert.throws(() => arena(game("Guerriero", false)));
  assert.throws(() => play(fight(game()), go(29)));
  const p = game();
  p.sheets[0].species = "Nano";
  const waiting = host(p, {
    type: "startCombat",
    enemies: 1,
    tactical: true,
    collect: true,
  });
  assert.throws(() => play(waiting, go(29)));
  const n = play(waiting, { type: "initiative", physical: 20 });
  assert.equal(n.combat!.fighters[0].speed, 5);
  assert.throws(() => play(play(n, go(33)), go(32)));
});

const blur = {
  type: "useSlot" as const,
  blur: true,
  rank: 2,
  name: "Sfocatura",
};
const castFocus = {
  type: "useSlot" as const,
  rank: 1,
  name: "Luce",
  rounds: 10,
};
const damageCaster = (p: PartyState, amount = 1) =>
  host(p, {
    type: "adjust",
    kind: "damage",
    targets: ["p0"],
    amount,
    reason: "Prova",
  });
const focusOf = (p: PartyState) =>
  p.combat?.fighters.find((f) => f.seat === 0)?.focus;
test("blur consumes a slot, forces disadvantage, and expires at caster turn", () => {
  const p = play(fight(award(game("Mago"), 900)), blur);
  assert.equal(focusOf(p)?.until, 11);
  assert.equal(p.pools![0][1], 1);
  const q = hostCommand(p, p.revision, { type: "enemyAttack" }, () => 0);
  assert.deepEqual(q.combat?.last?.values, [1, 1]);
  assert.throws(() => play(fight(award(game("Druido"), 900)), blur));
  assert.throws(() => play(fight(game("Mago")), { ...blur, rank: 1 }));
  const n = play(fight(game("Mago")), { ...castFocus, rounds: 1 });
  assert.equal(
    focusOf(hostCommand(n, n.revision, { type: "enemyAttack" }, () => 0)),
    undefined,
  );
});
test("physical concentration blocks enemy actions and survives checkpoint until resolved", () => {
  const p = damageCaster(play(fight(game("Mago")), castFocus));
  assert.equal(focusOf(p)?.dc, 10);
  assert.throws(() => host(p, { type: "enemyAttack" }));
  assert.throws(() => host(p, { type: "endCombat" }));
  assert.throws(() => play(p, { type: "focusSave", physical: 21 }));
  const q = host(JSON.parse(JSON.stringify(host(p, { type: "checkpoint" }))), {
    type: "resume",
  });
  const n = play(q, { type: "focusSave", physical: 20 });
  assert.equal(n.combat?.index, p.combat?.index);
  assert.equal(focusOf(n)?.name, "Luce");
  assert.equal(focusOf(n)?.dc, undefined);
  assert.throws(() => play(n, { type: "focusSave", physical: 20 }));
  assert.equal(focusOf(play(n, { type: "focusStop" })), undefined);
  assert.equal(focusOf(play(p, { type: "focusSave", physical: 1 })), undefined);
  assert.equal(focusOf(damageCaster(n, 99)), undefined);
});
test("concentration checks use damage, ignore HP corrections and reject spoofed digital rolls", () => {
  const room = award(game("Stregone"), 225000);
  room.sheets[0].dice = "digital";
  const p = play(fight(room), blur);
  const fixed = host(p, {
    type: "adjust",
    kind: "set",
    targets: ["p0"],
    amount: 50,
    reason: "Rettifica",
  });
  assert.equal(focusOf(fixed)?.dc, undefined);
  const q = damageCaster(fixed, 31);
  assert.equal(focusOf(q)?.dc, 15);
  assert.throws(() => play(q, { type: "focusSave", physical: 20 }));
  assert.equal(
    focusOf(playerCommand(q, 0, q.revision, { type: "focusSave" }, () => 0.99))
      ?.blur,
    true,
  );
});
test("concentration duration and replacement are controlled by the engine", () => {
  const p = game("Mago");
  assert.throws(() => play(p, castFocus));
  for (const rounds of [-1, 0, 1.1, 14401, NaN])
    assert.throws(() => play(fight(p), { ...castFocus, rounds }));
  const q = play(fight(p), castFocus);
  const again = hostCommand(q, q.revision, { type: "enemyAttack" }, () => 0);
  const n = play(again, { ...castFocus, name: "Vento", rounds: 4 });
  assert.equal(focusOf(n)?.name, "Vento");
  assert.equal(focusOf(n)?.until, 6);
});

test("bard halves proficiency on untrained checks and initiative only", () => {
  const room = game("Bardo"),
    s = room.sheets[0];
  const base = checkBonus(s, true, 0);
  assert.equal(checkBonus(s, true, 0, {}, 2), base + 1);
  assert.equal(checkBonus(s, true, 0, {}, 9), base + 2);
  assert.equal(checkBonus(s, true, 0, { save: true }, 9), base);
  assert.equal(
    checkBonus(s, true, 1, { save: true }, 9),
    checkBonus(s, true, 1) + 4,
  );
  assert.equal(
    checkBonus(s, true, 5, { skill: "Intrattenere" }, 9),
    checkBonus(s, true, 5) + 4,
  );
  assert.equal(checkBonus(s, false, 0, {}, 9), checkBonus(s, false, 0));
  const lv = award(room, 48000);
  assert.equal(
    fight(lv).combat!.fighters[0].initiative,
    fight(room).combat!.fighters[0].initiative + 2,
  );
  const manual = play(
    host(lv, { type: "startCombat", enemies: 1, collect: true }),
    { type: "initiative", physical: 11 },
  );
  assert.equal(
    manual.combat!.fighters[0].initiative,
    fight(lv).combat!.fighters[0].initiative,
  );
});
test("rogue uses reliable talent after disadvantage without altering the die or saves", () => {
  const check = {
    type: "check" as const,
    ability: 1,
    mode: "svantaggio" as const,
    dc: 20,
    narration: "Ombre",
    reason: "Passo leggero",
  };
  const roll = {
    type: "roll" as const,
    ability: 1,
    sides: 20,
    physical: 2,
    second: 19,
  };
  const room = award(game("Ladro"), 85000);
  const p = play(host(room, { ...check, skill: "Furtività" }), roll);
  assert.deepEqual(p.lastRoll?.values, [2, 19]);
  assert.equal(p.lastRoll?.value, 2);
  assert.equal(p.lastRoll?.effective, 10);
  assert.equal(p.lastRoll?.total, 20);
  assert.equal(p.dmWork?.outcome, true);
  assert.match(p.session.log[0], /Dote affidabile/);
  for (const other of [check, { ...check, save: true }])
    assert.equal(play(host(room, other), roll).lastRoll?.effective, undefined);
  assert.equal(
    play(
      host(award(game("Ladro"), 64000), { ...check, skill: "Furtività" }),
      roll,
    ).lastRoll?.effective,
    undefined,
  );
});
test("monk and barbarian speed advances on the tactical grid", () => {
  for (const [lv, n] of [
    [1, 6],
    [2, 8],
    [6, 9],
    [10, 10],
    [14, 11],
    [18, 12],
  ]) {
    const p = game("Monaco");
    assert.equal(
      arena(lv > 1 ? award(p, thresholds[lv - 1]) : p).combat!.fighters[0]
        .speed,
      n,
    );
  }
  assert.equal(
    arena(award(game("Barbaro"), 6500)).combat!.fighters[0].speed,
    8,
  );
});
test("diamond soul includes Constitution and death saves without overriding natural dice", () => {
  const room = award(game("Monaco"), 140000);
  const s = room.sheets[0];
  assert.equal(
    checkBonus(s, true, 2, { save: true }, 14),
    checkBonus(s, true, 2, {}, 14) + 5,
  );
  assert.equal(
    checkBonus(s, true, 2, { save: true }, 13),
    checkBonus(s, true, 2, {}, 13),
  );
  const p = host(fight(room), {
    type: "adjust",
    kind: "set",
    targets: ["p0"],
    amount: 0,
    reason: "Choc",
  });
  assert.equal(
    play(p, { type: "deathSave", physical: [5] }).combat!.fighters[0].dying
      ?.successes,
    1,
  );
  assert.equal(
    play(p, { type: "deathSave", physical: [1] }).combat!.fighters[0].dying
      ?.failures,
    2,
  );
  assert.equal(play(p, { type: "deathSave", physical: [20] }).health![0], 1);
});
