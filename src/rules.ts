import { loadout } from "./gear.ts";
import type { Sheet } from "./lobby.ts";
import {
  proficiency,
  spellRanks,
  improvements,
  attacks,
} from "./progression.ts";
import { roll } from "./dice.ts";

export const skillStat: Record<string, number> = {
  Atletica: 0,
  Acrobazia: 1,
  Furtività: 1,
  "Rapidità di mano": 1,
  Arcano: 3,
  Indagare: 3,
  Natura: 3,
  Religione: 3,
  Storia: 3,
  Addestrare: 4,
  Intuizione: 4,
  Medicina: 4,
  Percezione: 4,
  Sopravvivenza: 4,
  Inganno: 5,
  Intimidire: 5,
  Intrattenere: 5,
  Persuasione: 5,
};
export const skills = Object.keys(skillStat);
export const modes = ["normale", "vantaggio", "svantaggio"] as const;
export type Mode = (typeof modes)[number];
export type CheckOptions = { mode?: Mode; skill?: string; save?: boolean };
const classes = {
  Barbaro: { hd: 12, saves: [0, 2], trained: ["Atletica", "Sopravvivenza"] },
  Druido: { hd: 8, saves: [3, 4], trained: ["Natura", "Medicina"] },
  Monaco: { hd: 8, saves: [0, 1], trained: ["Acrobazia", "Furtività"] },
  Paladino: { hd: 10, saves: [4, 5], trained: ["Persuasione", "Intuizione"] },
  Stregone: { hd: 6, saves: [2, 5], trained: ["Arcano", "Persuasione"] },
  Warlock: { hd: 8, saves: [4, 5], trained: ["Arcano", "Inganno"] },
  Guerriero: { hd: 10, saves: [0, 2], trained: ["Atletica", "Percezione"] },
  Mago: { hd: 6, saves: [3, 4], trained: ["Arcano", "Indagare"] },
  Ladro: {
    hd: 8,
    saves: [1, 3],
    trained: ["Furtività", "Acrobazia", "Rapidità di mano", "Inganno"],
  },
  Bardo: {
    hd: 8,
    saves: [1, 5],
    trained: ["Intrattenere", "Persuasione", "Intuizione"],
  },
  Ranger: {
    hd: 10,
    saves: [0, 1],
    trained: ["Natura", "Percezione", "Sopravvivenza"],
  },
  Chierico: { hd: 8, saves: [4, 5], trained: ["Medicina", "Religione"] },
};
const background = {
  Viandante: ["Atletica", "Sopravvivenza"],
  Artigiano: ["Intuizione", "Persuasione"],
  Studioso: ["Arcano", "Storia"],
  Soldato: ["Atletica", "Intimidire"],
  Criminale: ["Inganno", "Furtività"],
  Accolito: ["Intuizione", "Religione"],
};
// Character presets. Subraces: high elf, hill dwarf, lightfoot halfling, rock gnome.
const bonuses = {
  Umano: [1, 1, 1, 1, 1, 1],
  Elfo: [0, 2, 0, 1, 0, 0],
  Nano: [0, 0, 2, 0, 1, 0],
  Halfling: [0, 2, 0, 0, 0, 1],
  Gnome: [0, 0, 1, 2, 0, 0],
  Dragonide: [2, 0, 0, 0, 0, 1],
};
export const mod = (n: number) => Math.floor((n - 10) / 2);
type Trick = { name: string; sides: number; save?: "DES" | "SAG" };
const tricks: Partial<Record<Sheet["className"], Trick>> = {
  Mago: { name: "Dardo di fuoco", sides: 10 },
  Stregone: { name: "Dardo di fuoco", sides: 10 },
  Chierico: { name: "Fiamma sacra", sides: 8, save: "DES" },
  Bardo: { name: "Beffa crudele", sides: 4, save: "SAG" },
  Druido: { name: "Produrre fiamma", sides: 8 },
  Warlock: { name: "Tocco gelido", sides: 8 },
};
export function profile(s: Sheet, five: boolean, level = 1) {
  if (!five) level = 1;
  const prof = proficiency(level);
  const c = classes[s.className],
    scores = s.scores.map(
      (n, i) =>
        n +
        (five
          ? bonuses[s.species][i] +
            (s.boosts?.filter((k) => k === i).length ?? 0)
          : 0),
    );
  const trained = new Set([
    ...c.trained,
    ...background[s.background],
    ...(s.species === "Elfo" ? ["Percezione"] : []),
  ]);
  const count = c.trained.length + 2 + Number(s.species === "Elfo");
  for (const name of skills) if (trained.size < count) trained.add(name);
  const name = s.className;
  const ranks = spellRanks(name, level);
  const spell = !ranks.length
    ? null
    : name === "Warlock"
      ? "Armatura di Agathys"
      : ["Mago", "Stregone"].includes(name)
        ? "Dardo incantato"
        : "Cura ferite";
  const stat =
    name === "Mago"
      ? 3
      : ["Chierico", "Druido", "Ranger"].includes(name)
        ? 4
        : 5;
  const con = mod(scores[2]),
    dex = mod(scores[1]);
  const gear = five ? loadout(s, scores, level) : undefined;
  return {
    level,
    prof,
    ac: gear?.ac ?? 10 + dex,
    gear,
    ranks,
    attacks: five ? attacks(name, level) : 1,
    improvements: five
      ? improvements(name, level) - (s.boosts?.length ?? 0) / 2
      : 0,
    scores,
    hd: c.hd,
    hp:
      Math.max(1, c.hd + con) +
      (level - 1) * Math.max(1, c.hd / 2 + 1 + con) +
      level * Number(five && s.species === "Nano"),
    saves: name === "Monaco" && level >= 14 ? [0, 1, 2, 3, 4, 5] : c.saves,
    trained: [...trained],
    spell,
    cantrip: five ? tricks[name] : undefined,
    cantripDice:
      1 + Number(level >= 5) + Number(level >= 11) + Number(level >= 17),
    spellAttack: prof + mod(scores[stat]),
    spellMod: mod(scores[stat]),
    slots: ranks.reduce((a, b) => a + b, 0),
  };
}
export function reliable(
  s: Sheet,
  five: boolean,
  level: number,
  options?: CheckOptions,
) {
  return (
    five &&
    level >= 11 &&
    s.className === "Ladro" &&
    !!options?.skill &&
    !options.save &&
    profile(s, true, level).trained.includes(options.skill)
  );
}
export function versatility(s: Sheet, five: boolean, level: number) {
  return five && s.className === "Bardo" && level >= 2
    ? Math.floor(proficiency(level) / 2)
    : 0;
}
export function checkBonus(
  s: Sheet,
  five: boolean,
  ability: number,
  options: CheckOptions = {},
  level = 1,
) {
  const { mode = "normale", skill, save } = options;
  if (
    !modes.includes(mode) ||
    !Number.isInteger(ability) ||
    ability < 0 ||
    ability > 5 ||
    (skill !== undefined &&
      (!skills.includes(skill) || skillStat[skill] !== ability)) ||
    (save !== undefined && typeof save !== "boolean") ||
    (save && skill)
  )
    throw Error("Prova non valida");
  const p = profile(s, five, level);
  const proficiency =
    five &&
    (save ? p.saves.includes(ability) : skill && p.trained.includes(skill));
  const expert =
    s.className === "Ladro" &&
    (skill === "Furtività" || skill === "Rapidità di mano");
  return (
    mod(p.scores[ability]) +
    (proficiency
      ? expert
        ? 2 * p.prof
        : p.prof
      : save
        ? 0
        : versatility(s, five, level))
  );
}
export function throwDice(
  sides: number[],
  physical: unknown,
  manual: boolean,
  r = Math.random,
) {
  if (!manual) {
    if (physical !== undefined)
      throw Error("Tiro digitale con estrazione automatica");
    return sides.map((n) => roll(1, n, 0, r).total);
  }
  if (
    !Array.isArray(physical) ||
    physical.length !== sides.length ||
    sides.some(
      (n, i) =>
        !Number.isInteger(physical[i]) || physical[i] < 1 || physical[i] > n,
    )
  )
    throw Error("Controlla i risultati dei dadi fisici");
  return physical as number[];
}
export function keep(values: number[], mode: Mode = "normale") {
  return mode === "vantaggio"
    ? Math.max(...values)
    : mode === "svantaggio"
      ? Math.min(...values)
      : values[0];
}
