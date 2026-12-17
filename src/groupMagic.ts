import {
  adjustHealth,
  advance,
  d20Result,
  type Combat,
  type Fighter,
} from "./combat.ts";
import { profile, throwDice } from "./rules.ts";
import type { Sheet } from "./lobby.ts";
import { feature } from "./features.ts";

export type GroupCommand =
  | {
      type: "area";
      spell: string;
      rank: number;
      targets: string[];
      physical?: number[];
    }
  | { type: "preserve"; shares: { id: string; hp: number }[] };
type Spell = {
  name: string;
  classes: string[];
  rank: number;
  count: number;
  die: number;
  heal?: boolean;
  ice?: boolean;
  shape: string;
};
const arcane = ["Mago", "Stregone"];
export const spells: Spell[] = [
  {
    name: "Mani brucianti",
    classes: arcane,
    rank: 1,
    count: 3,
    die: 6,
    shape: "Cono di 4,5 m · fuoco",
  },
  {
    name: "Palla di fuoco",
    classes: arcane,
    rank: 3,
    count: 8,
    die: 6,
    shape: "Raggio di 6 m · fuoco",
  },
  {
    name: "Fulmine",
    classes: arcane,
    rank: 3,
    count: 8,
    die: 6,
    shape: "Linea di 30 m per 1,5 m · fulmine",
  },
  {
    name: "Tempesta di ghiaccio",
    classes: [...arcane, "Druido"],
    rank: 4,
    count: 2,
    die: 8,
    ice: true,
    shape: "Raggio di 6 m · contundente e freddo",
  },
  {
    name: "Colpo infuocato",
    classes: ["Chierico"],
    rank: 5,
    count: 8,
    die: 6,
    shape: "Raggio di 3 m · fuoco e radioso",
  },
  {
    name: "Cura ferite di massa",
    classes: ["Chierico", "Bardo", "Druido"],
    rank: 5,
    count: 3,
    die: 8,
    heal: true,
    shape: "Raggio di 9 m · fino a 6 alleati",
  },
];
export function groupDice(spell: Spell, rank: number) {
  return [
    ...Array<number>(spell.count + rank - spell.rank).fill(spell.die),
    ...Array<number>(spell.ice ? 4 : 0).fill(6),
  ];
}
export function allowance(f: Fighter) {
  return f.dead || f.seat === null
    ? 0
    : Math.max(0, Math.floor(f.maxHp / 2) - f.hp);
}
export function candidates(c: Combat, heal: boolean) {
  return c.fighters.filter((f) =>
    heal
      ? f.seat !== null && !f.dead && f.hp < f.maxHp
      : f.seat === null && f.hp > 0,
  );
}
export function groupAction(
  c: Combat,
  s: Sheet,
  lv: number,
  a: GroupCommand,
  r: () => number,
) {
  const actor = c.fighters[c.index];
  if (
    !c.saves ||
    c.status !== "active" ||
    c.waiting ||
    c.extra ||
    !actor.hp ||
    actor.seat === null
  )
    throw Error("Azione non disponibile");
  const notes: string[] = [];
  let fighters = c.fighters;
  const change = (f: Fighter, hp: number, heal: boolean, save = "") => {
    if (hp > 0)
      fighters = adjustHealth(
        { ...c, fighters },
        { kind: heal ? "heal" : "damage", amount: hp, targets: [f.id] },
      );
    const after = fighters.find((x) => x.id === f.id)!;
    notes.push(f.name + save + " " + f.hp + "→" + after.hp + " PF");
  };
  if (a.type === "preserve") {
    const power = feature(s, lv);
    if (
      s.className !== "Chierico" ||
      !power ||
      (s.abilityUses ?? 0) >= power.max ||
      !Array.isArray(a.shares) ||
      !a.shares.length ||
      a.shares.length > 12
    )
      throw Error("Incanalare divinità non disponibile");
    const seen = new Set<string>();
    let total = 0;
    for (const item of a.shares) {
      const f = c.fighters.find((f) => f.id === item?.id);
      if (
        !f ||
        seen.has(f.id) ||
        !Number.isInteger(item.hp) ||
        item.hp < 1 ||
        item.hp > allowance(f)
      )
        throw Error("Controlla la ripartizione delle cure");
      seen.add(f.id);
      total += item.hp;
      if (total > 5 * lv) throw Error("Superi la riserva disponibile");
      change(f, item.hp, true);
    }
    return advance(
      c,
      fighters,
      actor.name + " · Preservare la vita · " + notes.join(" / "),
      [],
      [],
      false,
      false,
    );
  }
  const spell = spells.find((x) => x.name === a.spell);
  const stats = profile(s, true, lv);
  if (
    !spell ||
    !spell.classes.includes(s.className) ||
    !Number.isInteger(a.rank) ||
    a.rank < spell.rank ||
    !stats.ranks[a.rank - 1]
  )
    throw Error("Incantesimo o rango non valido");
  const valid = candidates(c, !!spell.heal);
  if (
    !Array.isArray(a.targets) ||
    !a.targets.length ||
    a.targets.length > 6 ||
    new Set(a.targets).size !== a.targets.length ||
    a.targets.some((id) => !valid.some((f) => f.id === id))
  )
    throw Error("Seleziona da uno a sei bersagli validi");
  const sides = groupDice(spell, a.rank);
  const values = throwDice(sides, a.physical, s.dice === "physical", r);
  const total = Math.max(
    0,
    values.reduce((sum, n) => sum + n, spell.heal ? stats.spellMod : 0),
  );
  const dc = 8 + stats.spellAttack;
  for (const f of valid.filter((f) => a.targets.includes(f.id))) {
    if (spell.heal) change(f, total, true);
    else {
      const [d] = throwDice([20], undefined, false, r);
      const bonus = f.saveDex ?? 1;
      const saved = d + bonus >= dc;
      change(
        f,
        saved ? Math.floor(total / 2) : total,
        false,
        " (" + d20Result(d, bonus) + (saved ? ", dimezza" : "") + ")",
      );
    }
  }
  const log =
    actor.name +
    " · " +
    spell.name +
    " " +
    a.rank +
    "° · " +
    values.join(" + ") +
    (spell.heal
      ? " " + (stats.spellMod >= 0 ? "+ " : "− ") + Math.abs(stats.spellMod)
      : "") +
    " = " +
    total +
    (spell.heal ? " PF" : " danni · DES CD " + dc) +
    " · " +
    notes.join(" / ");
  return advance(c, fighters, log, values, sides, false, false);
}
