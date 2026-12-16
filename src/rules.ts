import type { Sheet } from "./lobby.ts";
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
// Level-one presets. Subraces: high elf, hill dwarf, lightfoot halfling, rock gnome.
const bonuses = {
  Umano: [1, 1, 1, 1, 1, 1],
  Elfo: [0, 2, 0, 1, 0, 0],
  Nano: [0, 0, 2, 0, 1, 0],
  Halfling: [0, 2, 0, 0, 0, 1],
  Gnome: [0, 0, 1, 2, 0, 0],
  Dragonide: [2, 0, 0, 0, 0, 1],
};
export const mod = (n: number) => Math.floor((n - 10) / 2);
export function profile(s: Sheet, five: boolean) {
  const c = classes[s.className],
    scores = s.scores.map((n, i) => n + (five ? bonuses[s.species][i] : 0));
  const trained = new Set([
    ...c.trained,
    ...background[s.background],
    ...(s.species === "Elfo" ? ["Percezione"] : []),
  ]);
  const count = c.trained.length + 2 + Number(s.species === "Elfo");
  for (const name of skills) if (trained.size < count) trained.add(name);
  const spell =
    s.className === "Mago"
      ? "Dardo incantato"
      : ["Bardo", "Chierico"].includes(s.className)
        ? "Cura ferite"
        : null;
  const stat = s.className === "Bardo" ? 5 : s.className === "Chierico" ? 4 : 3;
  return {
    scores,
    hd: c.hd,
    hp: Math.max(
      1,
      c.hd + mod(scores[2]) + Number(five && s.species === "Nano"),
    ),
    saves: c.saves,
    trained: [...trained],
    spell,
    spellMod: mod(scores[stat]),
    slots: spell ? 2 : 0,
  };
}
export function checkBonus(
  s: Sheet,
  five: boolean,
  ability: number,
  options: CheckOptions = {},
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
  const p = profile(s, five);
  const proficiency =
    five &&
    (save ? p.saves.includes(ability) : skill && p.trained.includes(skill));
  const expert =
    s.className === "Ladro" &&
    (skill === "Furtività" || skill === "Rapidità di mano");
  return mod(p.scores[ability]) + (proficiency ? (expert ? 4 : 2) : 0);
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
