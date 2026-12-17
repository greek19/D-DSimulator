import { preset } from "../src/encounters.ts";
import assert from "node:assert/strict";
import { backendUrl, backendAnonKey } from "../src/backendConfig.ts";
import { createAccess, defaultSheet } from "../src/lobby.ts";
import { start } from "../src/game.ts";
import { thresholds } from "../src/progression.ts";
const endpoint = backendUrl + "/functions/v1/dd-table";
async function call(op, body, expected = 200) {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: backendAnonKey,
      Authorization: "Bearer " + backendAnonKey,
      "Content-Type": "application/json",
      Origin: "https://greek19.github.io",
    },
    body: JSON.stringify({ op, ...body }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await r.json().catch(() => null);
  assert.equal(r.status, expected, op + " " + (result?.error ?? ""));
  return result;
}
const a = createAccess(2, "remote"),
  h = { id: a.id, secret: a.secret },
  p = { id: a.id, seat: 0, token: a.invites[0] },
  q = { id: a.id, seat: 1, token: a.invites[1] };
const names = ["Smoke Ada", "Smoke Leo"];
const created = await call("create", { ...h, invites: a.invites, names });
assert.equal(created.seats.length, 2);
await call("player", { ...p, seat: 1 }, 403);
await call("host", { id: a.id, secret: p.token }, 403);
const s1 = {
  ...defaultSheet(names[0]),
  characterName: "Ada",
  className: "Warlock",
  species: "Elfo",
  inventory: "private A",
  ready: true,
};
const s2 = {
  ...defaultSheet(names[1]),
  characterName: "Leo",
  className: "Druido",
  inventory: "private B",
  ready: true,
  dice: "physical",
};
await Promise.all([
  call("save", { ...p, sheet: s1 }),
  call("save", { ...q, sheet: s2 }),
]);
const snap = await call("host", h);
assert.ok(snap.seats.every((s) => s.ready));
assert.ok(!JSON.stringify(snap).includes("private"));
assert.equal(await call("playerGame", p), null);
const session = start({
  title: "Smoke",
  goal: "Test",
  players: ["Ada", "Leo"],
  zones: [
    { name: "A", description: "First", parent: -1 },
    { name: "B", description: "Second", parent: 0 },
    { name: "C", description: "Third", parent: 1 },
  ],
});
session.duration = "multi-session";
session.rules = "5e";
const started = await call("startGame", {
  ...h,
  session,
  notes: "Private master test",
});
assert.match(started.session.memory, /^v1\./);
assert.ok(!JSON.stringify(started).includes("Private master test"));
assert.equal(started.revision, 0);
assert.ok(!("sheets" in started));
const player = await call("playerGame", p);
assert.equal(player.myTurn, true);
assert.ok(!JSON.stringify(player).includes("private B"));
assert.ok(!("campaign" in player));
await call("save", { ...p, sheet: s1 }, 409);
await call(
  "sendPlayer",
  {
    ...p,
    revision: 0,
    command: { type: "roll", sides: 20, ability: 0, physical: 20 },
  },
  400,
);
const rolled = await call("sendPlayer", {
  ...p,
  revision: 0,
  command: { type: "roll", sides: 20, ability: 0 },
});
assert.ok(rolled.lastRoll.value >= 1 && rolled.lastRoll.value <= 20);
assert.equal(rolled.lastRoll.total, rolled.lastRoll.value + 2);
await call("sendHost", { ...h, revision: 0, command: { type: "next" } }, 409);
const next = await call("sendHost", {
  ...h,
  revision: 1,
  command: { type: "next" },
});
assert.equal(next.revision, 2);
await call(
  "sendPlayer",
  { ...p, revision: 2, command: { type: "intent", text: "Wrong turn" } },
  400,
);
const physical = await call("sendPlayer", {
  ...q,
  revision: 2,
  command: { type: "roll", sides: 6, ability: null, physical: 4 },
});
assert.equal(physical.lastRoll.total, 4);
const paused = await call("sendHost", {
  ...h,
  revision: 3,
  command: { type: "pause" },
});
assert.equal(paused.paused, true);
await call(
  "sendPlayer",
  { ...q, revision: 4, command: { type: "intent", text: "Paused" } },
  400,
);
await call("sendHost", { ...h, revision: 4, command: { type: "resume" } });
const replacement = createAccess(1, "remote").invites[0];
await call("rotate", { ...h, seat: 0, replacement });
await call("playerGame", p, 403);
p.token = replacement;
const revived = await call("playerGame", p);
assert.equal(revived.revision, 5);
assert.ok(!JSON.stringify(revived).includes(started.session.memory));
await call("sendPlayer", {
  ...q,
  revision: 5,
  command: { type: "walk", cell: 32 },
});
await call("sendHost", {
  ...h,
  revision: 6,
  command: {
    type: "check",
    ability: 0,
    dc: 15,
    reason: "Traccia",
    narration: "Indizio",
    mode: "vantaggio",
  },
});
const trial = await call("sendPlayer", {
  ...q,
  revision: 7,
  command: { type: "roll", ability: 0, sides: 20, physical: 4, second: 13 },
});
assert.equal(trial.lastRoll.success, true);
await call("sendHost", {
  ...h,
  revision: 8,
  command: {
    type: "dmResolve",
    narration: "Premio",
    effect: { kind: "item", value: "Blu" },
    check: null,
  },
});
const saveRequest = {
  ...h,
  revision: 9,
  requestId: createAccess(1, "remote").secret,
  command: { type: "checkpoint" },
};
const [first, again] = await Promise.all([
  call("sendHost", saveRequest),
  call("sendHost", saveRequest),
]);
assert.deepEqual(again, first);
assert.equal(first.revision, 10);
assert.equal(first.session.chapter, 2);
assert.ok(!("lastRequest" in first));
assert.deepEqual(await call("sendHost", saveRequest), first);
await call("sendHost", { ...saveRequest, command: { type: "end" } }, 409);
await call("sendHost", { ...h, revision: 10, command: { type: "resume" } });
const continued = await call("playerGame", q);
assert.equal(continued.cell, 32);
assert.match(continued.sheet.inventory, /Blu/);
const command = { type: "award", amount: 6500, reason: "Il ponte" };
await call("sendPlayer", { ...p, revision: 11, command }, 400);
const advanced = await call("sendHost", { ...h, revision: 11, command });
assert.equal(advanced.session.xp, 6500);
assert.ok(!("pools" in advanced));
assert.deepEqual((await call("playerGame", p)).ranks, [0, 0, 2]);
const improved = await call("sendPlayer", {
  ...q,
  revision: 12,
  command: { type: "improve", pair: [2, 2] },
});
assert.deepEqual(improved.ranks, [4, 3, 2]);
assert.deepEqual(improved.sheet.boosts, [2, 2]);
assert.ok(!JSON.stringify(await call("hostGame", h)).includes("boosts"));
const changeGear = {
  type: "equipment",
  inventory: "Private equipment",
  pack: { dagger: 1, leather: 1, arrows: 12 },
  dice: "digital",
  gear: { weapon: "dagger", armor: "leather", shield: false },
};
await call(
  "sendPlayer",
  {
    ...p,
    revision: 13,
    command: { ...changeGear, gear: { ...changeGear.gear, armor: "plate" } },
  },
  400,
);
const equipped = await call("sendPlayer", {
  ...p,
  revision: 13,
  command: changeGear,
});
assert.equal(equipped.sheet.gear.armor, "leather");
assert.equal(equipped.sheet.pack.arrows, 12);
const hidden = JSON.stringify(await call("playerGame", q));
assert.ok(
  !hidden.includes("Private equipment") &&
    !hidden.includes("leather") &&
    !hidden.includes("arrows"),
);
const spell = await call("sendPlayer", {
  ...p,
  revision: 14,
  command: { type: "useSlot", rank: 3, name: "Incanto di prova" },
});
assert.deepEqual(spell.ranks, [0, 0, 1]);
await call("sendHost", { ...h, revision: 15, command: { type: "next" } });
const shape = await call("sendPlayer", {
  ...q,
  revision: 16,
  command: { type: "feature", amount: 1, detail: "Lupo" },
});
assert.equal(shape.sheet.abilityUses, 1);
await call(
  "sendPlayer",
  {
    ...q,
    revision: 17,
    command: { type: "feature", amount: 2, detail: "Lupo" },
  },
  400,
);
await call("sendHost", {
  ...h,
  revision: 17,
  command: { type: "rest", kind: "short" },
});
assert.equal((await call("playerGame", q)).sheet.abilityUses, 0);
assert.deepEqual((await call("playerGame", p)).ranks, [0, 0, 2]);
const encounter = {
  type: "startCombat",
  enemies: 1,
  collect: true,
  opponents: [
    { ...preset("Sentinella", 5, true), name: "La guardiana", hp: 73, dex: -5 },
  ],
};
await call(
  "sendHost",
  { ...h, revision: 18, command: { ...encounter, enemies: 2 } },
  400,
);
const waiting = await call("sendHost", {
  ...h,
  revision: 18,
  command: encounter,
});
assert.deepEqual(waiting.combat.waiting, [0, 1]);
await call(
  "sendPlayer",
  { ...q, revision: 19, command: { type: "initiative", physical: 20 } },
  400,
);
await call("sendPlayer", {
  ...p,
  revision: 19,
  command: { type: "initiative" },
});
const order = await call("sendPlayer", {
  ...q,
  revision: 20,
  command: { type: "initiative", physical: 20 },
});
assert.ok(!order.combat.waiting);
assert.equal(order.combat.fighters.find((f) => f.id === "e0").hp, 73);
assert.equal(
  order.combat.fighters.find((f) => f.seat === 1).initiativeRoll,
  20,
);
const who = order.combat.fighters[order.combat.index].seat;
assert.notEqual(who, null);
const active = who === 0 ? p : q;
await call(
  "sendPlayer",
  {
    ...active,
    revision: 21,
    command: { type: "attack", target: "e0", follow: "flurry" },
  },
  400,
);
const dodge = await call("sendPlayer", {
  ...active,
  revision: 21,
  command: { type: "dodge" },
});
assert.equal(dodge.combat.fighters.find((f) => f.seat === who).dodging, true);
const change = {
  type: "adjust",
  kind: "damage",
  targets: ["p0", "e0"],
  amount: 3,
  reason: "Marea",
};
await call("sendPlayer", { ...active, revision: 22, command: change }, 400);
const changed = await call("sendHost", { ...h, revision: 22, command: change });
assert.equal(changed.combat.index, dodge.combat.index);
assert.equal(changed.combat.fighters.find((f) => f.id === "e0").hp, 70);
assert.equal((await call("playerGame", p)).health[0], dodge.health[0] - 3);
await call("sendHost", { ...h, revision: 23, command: { type: "endCombat" } });
let rev = 24;
const applyHost = (command) =>
  call("sendHost", { ...h, revision: rev++, command });
const applyPlayer = (access, command) =>
  call("sendPlayer", { ...access, revision: rev++, command });
await applyHost({ type: "award", amount: 16500, reason: "Il passo" });
await applyHost({
  ...encounter,
  tactical: true,
  enemies: 2,
  opponents: ["Riva", "Monte"].map((name) => ({
    ...preset("Sentinella", 7, true),
    name,
    dex: -5,
    hp: 70,
  })),
});
await applyPlayer(p, { type: "initiative" });
const firstTurn = await applyPlayer(q, { type: "initiative", physical: 20 });
if (firstTurn.combat.fighters[firstTurn.combat.index].seat === 0)
  await applyPlayer(p, { type: "pass" });
await call(
  "sendPlayer",
  { ...q, revision: rev, command: { type: "march", cell: 13 } },
  400,
);
const moved = await applyPlayer(q, { type: "march", cell: 11 });
assert.equal(moved.combat.moved, 1);
assert.equal(
  (await call("hostGame", h)).combat.fighters.find((f) => f.seat === 1).cell,
  11,
);
const area = {
  type: "area",
  spell: "Tempesta di ghiaccio",
  rank: 4,
  targets: ["e0", "e1"],
  physical: [8, 8, 6, 6, 6, 6],
};
await call(
  "sendPlayer",
  { ...q, revision: rev, command: { ...area, targets: ["e0", "e0"] } },
  400,
);
const afterArea = await applyPlayer(q, area);
assert.equal(afterArea.ranks[3], 0);
assert.ok(
  afterArea.combat.fighters
    .filter((f) => f.seat === null)
    .every((f) => [30, 50].includes(f.hp)),
);
await applyHost({ type: "endCombat" });
const rested = await applyHost({ type: "rest", kind: "long" });
assert.ok(rested.session.worldMinutes >= 480);
await call(
  "sendHost",
  { ...h, revision: rev, command: { type: "rest", kind: "long" } },
  400,
);
const clock = await applyHost({
  type: "elapse",
  minutes: 960,
  reason: "Viaggio",
});
assert.equal(
  (await call("playerGame", p)).worldMinutes,
  clock.session.worldMinutes,
);
await applyHost(encounter);
await applyPlayer(p, { type: "initiative" });
const initiative = await applyPlayer(q, { type: "initiative", physical: 20 });
if (initiative.combat.fighters[initiative.combat.index].seat === 0)
  await applyPlayer(p, { type: "pass" });
await applyPlayer(q, { type: "useSlot", name: "Vento", rounds: 10, rank: 1 });
const impact = await applyHost({ ...change, targets: ["p1"], amount: 1 });
assert.equal(impact.combat.fighters.find((f) => f.seat === 1).focus.dc, 10);
const saved = await applyPlayer(q, { type: "focusSave", physical: 20 });
assert.equal(
  saved.combat.fighters.find((f) => f.seat === 1).focus.name,
  "Vento",
);
await applyPlayer(q, { type: "focusStop" });
await applyHost({ type: "endCombat" });
await applyHost({ type: "end" });
assert.equal((await call("playerGame", q)).ended, true);
console.log(
  "Remote smoke passed: create, isolation, concurrent saves, start, dice, revision, turn, pause, resume, XP, gear, resources, rest, opponents, initiative, dodge, host changes, area magic, end.",
);

async function prepareReliableTalent() {
  const access = createAccess(2, "remote");
  const host = { id: access.id, secret: access.secret };
  const rogue = { id: access.id, seat: 0, token: access.invites[0] };
  const companion = { id: access.id, seat: 1, token: access.invites[1] };
  await call("create", { ...host, invites: access.invites, names });
  await Promise.all([
    call("save", {
      ...rogue,
      sheet: { ...s1, className: "Ladro", species: "Umano", dice: "physical" },
    }),
    call("save", { ...companion, sheet: { ...s2, className: "Warlock" } }),
  ]);
  const game = await call("startGame", { ...host, session });
  const check = {
    type: "check",
    ability: 1,
    skill: "Furtività",
    reason: "Nascondersi",
    narration: "Ombre",
    mode: "svantaggio",
    dc: 20,
  };
  const roll = { type: "roll", sides: 20, ability: 1, physical: 9, second: 18 };
  const levelTen = await call("sendHost", {
    ...host,
    revision: game.revision,
    command: { type: "award", amount: thresholds[10] - 1, reason: "Il ponte" },
  });
  const pending = await call("sendHost", {
    ...host,
    revision: levelTen.revision,
    command: check,
  });
  const before = await call("sendPlayer", {
    ...rogue,
    revision: pending.revision,
    command: roll,
  });
  assert.equal(before.lastRoll.value, 9);
  assert.equal(before.lastRoll.success, false);
  const resolved = await call("sendHost", {
    ...host,
    revision: before.revision,
    command: {
      type: "dmResolve",
      narration: "La guardia si avvicina",
      effect: null,
      check: null,
    },
  });
  const levelEleven = await call("sendHost", {
    ...host,
    revision: resolved.revision,
    command: { type: "award", amount: 1, reason: "Il passo" },
  });
  const checkpoint = await call("sendHost", {
    ...host,
    revision: levelEleven.revision,
    command: { type: "checkpoint" },
  });
  assert.equal(checkpoint.paused, true);
  return { host, rogue, companion, checkpoint, check, roll };
}

async function verifyReliableTalent({
  host, rogue, companion, checkpoint, check, roll,
}) {
  const restored = await call("hostGame", host);
  assert.equal(restored.revision, checkpoint.revision);
  assert.equal(restored.session.xp, thresholds[10]);
  assert.equal(restored.session.chapter, checkpoint.session.chapter);
  assert.equal(restored.paused, true);
  const resumed = await call("sendHost", {
    ...host,
    revision: restored.revision,
    command: { type: "resume" },
  });
  const other = await call("playerGame", companion);
  assert.equal(other.revision, resumed.revision);
  assert.equal(other.myTurn, true);
  assert.equal(other.sheet.className, "Warlock");
  const next = await call("sendHost", {
    ...host,
    revision: resumed.revision,
    command: { type: "next" },
  });
  const player = await call("playerGame", rogue);
  assert.equal(player.revision, next.revision);
  assert.equal(player.myTurn, true);
  assert.equal(player.sheet.className, "Ladro");
  const pending = await call("sendHost", {
    ...host,
    revision: next.revision,
    command: check,
  });
  const after = await call("sendPlayer", {
    ...rogue,
    revision: pending.revision,
    command: roll,
  });
  assert.equal(after.lastRoll.rawValue, 9);
  assert.deepEqual(after.lastRoll.values, [9, 18]);
  assert.equal(after.lastRoll.value, 10);
  assert.equal(after.lastRoll.total, 20);
  assert.equal(after.lastRoll.success, true);
  const saved = await call("hostGame", host);
  assert.ok(
    saved.session.log.some((entry) => entry.includes("Talento affidabile (9 → 10)")),
  );
  await call("sendHost", {
    ...host,
    revision: saved.revision,
    command: { type: "end" },
  });
  console.log(
    "Reliable Talent smoke passed: level 10/11, checkpoint, resume, physical roll and log.",
  );
}

await verifyReliableTalent(await prepareReliableTalent());

const aiEndpoint = backendUrl + "/functions/v1/dd-campaign";
const aiHeaders = {
  apikey: backendAnonKey,
  Authorization: "Bearer " + backendAnonKey,
  "Content-Type": "application/json",
  Origin: "https://greek19.github.io",
};
const denied = await fetch(aiEndpoint, {
  method: "POST",
  headers: aiHeaders,
  body: "{}",
  signal: AbortSignal.timeout(20000),
});
assert.ok(
  [403, 503].includes(denied.status),
  "AI must fail closed without private access code: " + denied.status,
);
assert.equal(
  denied.headers.get("access-control-allow-origin"),
  "https://greek19.github.io",
);
console.log("AI endpoint rejects unconfigured or unauthorized requests.");
