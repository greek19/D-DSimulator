import type { Sheet } from "./lobby.ts";

export type Gear = { weapon: string; armor: string; shield: boolean };
export const basicGear: Gear = { weapon: "base", armor: "none", shield: false };

type Weapon = {
  id: string;
  name: string;
  sides: number;
  count?: number;
  stat: "FOR" | "DES" | "migliore";
  two?: boolean;
  heavy?: boolean;
};
type Armor = {
  id: string;
  name: string;
  base: number;
  weight: number;
  noisy?: boolean;
};
const weapons: Weapon[] = [
  { id: "base", name: "Profilo rapido", sides: 6, stat: "migliore" },
  { id: "unarmed", name: "Colpo senz’armi", sides: 4, stat: "migliore" },
  { id: "dagger", name: "Pugnale", sides: 4, stat: "migliore" },
  { id: "staff", name: "Bastone", sides: 6, stat: "FOR" },
  { id: "mace", name: "Mazza", sides: 6, stat: "FOR" },
  { id: "shortbow", name: "Arco corto", sides: 6, stat: "DES", two: true },
  { id: "shortsword", name: "Spada corta", sides: 6, stat: "migliore" },
  { id: "rapier", name: "Stocco", sides: 8, stat: "migliore" },
  { id: "longsword", name: "Spada lunga", sides: 8, stat: "FOR" },
  {
    id: "longbow",
    name: "Arco lungo",
    sides: 8,
    stat: "DES",
    two: true,
    heavy: true,
  },
  {
    id: "greataxe",
    name: "Ascia bipenne",
    sides: 12,
    stat: "FOR",
    two: true,
    heavy: true,
  },
  {
    id: "greatsword",
    name: "Spadone",
    sides: 6,
    count: 2,
    stat: "FOR",
    two: true,
    heavy: true,
  },
];
const armor: Armor[] = [
  { id: "none", name: "Senza armatura", base: 10, weight: 0 },
  { id: "leather", name: "Cuoio", base: 11, weight: 1 },
  { id: "studded", name: "Cuoio borchiato", base: 12, weight: 1 },
  { id: "hide", name: "Pelle", base: 12, weight: 2 },
  { id: "chainShirt", name: "Giaco di maglia", base: 13, weight: 2 },
  { id: "scale", name: "Corazza di scaglie", base: 14, weight: 2, noisy: true },
  { id: "breast", name: "Corazza di piastre", base: 14, weight: 2 },
  { id: "half", name: "Mezza armatura", base: 15, weight: 2, noisy: true },
  { id: "chain", name: "Cotta di maglia", base: 16, weight: 3, noisy: true },
  { id: "plate", name: "Armatura completa", base: 18, weight: 3, noisy: true },
];
export function choices(s: Sheet) {
  const name = s.className;
  const martial = ["Barbaro", "Guerriero", "Paladino", "Ranger"].includes(name);
  const max = ["Guerriero", "Paladino"].includes(name)
    ? 3
    : ["Ranger", "Barbaro", "Chierico", "Druido"].includes(name)
      ? 2
      : ["Bardo", "Ladro", "Warlock"].includes(name)
        ? 1
        : 0;
  const small = ["Gnome", "Halfling"].includes(s.species);
  return {
    armor: armor.filter(
      (a) =>
        a.weight <= max &&
        (name !== "Druido" || ["none", "leather", "hide"].includes(a.id)),
    ),
    shield: max >= 2,
    weapons: weapons.filter((w) => {
      if (w.id === "unarmed") return name === "Monaco";
      if (small && w.heavy) return false;
      if (martial || ["base", "dagger", "staff"].includes(w.id)) return true;
      if (
        s.species === "Elfo" &&
        ["longsword", "shortsword", "shortbow", "longbow"].includes(w.id)
      )
        return true;
      if (["Mago", "Stregone", "Druido"].includes(name)) return false;
      if (["mace", "shortbow"].includes(w.id)) return true;
      if (name === "Monaco" && w.id === "shortsword") return true;
      return (
        ["Ladro", "Bardo"].includes(name) &&
        ["longsword", "shortsword", "rapier"].includes(w.id)
      );
    }),
  };
}
export function equipment(s: Sheet, gear: Gear) {
  const allowed = choices(s);
  const w = allowed.weapons.find((x) => x.id === gear?.weapon);
  const a = allowed.armor.find((x) => x.id === gear?.armor);
  if (
    !w ||
    !a ||
    typeof gear?.shield !== "boolean" ||
    (gear.shield && (!allowed.shield || w.two))
  )
    throw Error("Equipaggiamento non compatibile con il profilo");
  return { weapon: w, armor: a, shield: gear.shield };
}
export function martialArtsDie(
  weapon: Weapon,
  unarmoredMonk: boolean,
  level: number,
) {
  if (
    !unarmoredMonk ||
    !["base", "unarmed", "dagger", "staff", "mace", "shortsword"].includes(
      weapon.id,
    )
  )
    return 0;
  return level >= 17 ? 10 : level >= 11 ? 8 : level >= 5 ? 6 : 4;
}
export function loadout(s: Sheet, scores: number[], level: number) {
  const { weapon, armor, shield } = equipment(s, s.gear ?? basicGear);
  const [str, dex, con, , wis] = scores.map((n) => Math.floor((n - 10) / 2));
  const unarmoredMonk = s.className === "Monaco" && !armor.weight && !shield;
  const martialDie = martialArtsDie(weapon, unarmoredMonk, level);
  const extra = armor.weight
    ? 0
    : s.className === "Barbaro"
      ? Math.max(0, con)
      : unarmoredMonk
        ? Math.max(0, wis)
        : 0;
  const ac =
    armor.base +
    extra +
    (armor.weight === 3 ? 0 : armor.weight === 2 ? Math.min(2, dex) : dex) +
    (shield ? 2 : 0);
  const bonus =
    weapon.stat === "DES"
      ? dex
      : weapon.stat === "FOR" && !martialDie
        ? str
        : Math.max(str, dex);
  return {
    ac,
    bonus,
    weapon: weapon.name,
    martialDie,
    strength: weapon.stat !== "DES" && str === bonus,
    heavy: armor.weight === 3,
    sides: Math.max(weapon.sides, martialDie),
    count: weapon.count ?? 1,
    noisy: !!armor.noisy,
  };
}

// SRD 5.1 weights in twentieths of a pound, including individual arrows.
export type Pack = Record<string, number>;
const pounds: Record<string, number> = {
  dagger: 1,
  staff: 4,
  mace: 4,
  shortbow: 2,
  shortsword: 2,
  rapier: 2,
  longsword: 3,
  longbow: 2,
  greataxe: 7,
  greatsword: 6,
  leather: 10,
  studded: 13,
  hide: 12,
  chainShirt: 20,
  scale: 45,
  breast: 20,
  half: 40,
  chain: 55,
  plate: 65,
  shield: 6,
  arrows: 1 / 20,
  rope: 10,
  torch: 1,
  rations: 2,
  pack: 5,
};
export const supplies = [
  { id: "arrows", name: "Frecce" },
  { id: "shield", name: "Scudo" },
  { id: "rope", name: "Corda di canapa (15 m)" },
  { id: "torch", name: "Torcia" },
  { id: "rations", name: "Razione giornaliera" },
  { id: "pack", name: "Zaino" },
  ...weapons,
  ...armor,
]
  .filter((item) => Object.hasOwn(pounds, item.id))
  .map(({ id, name }) => ({ id, name, lb: pounds[id] }));
export function usesArrows(weapon?: string) {
  return weapon === "shortbow" || weapon === "longbow";
}
function required(g: Gear) {
  return [g.weapon, g.armor, ...(g.shield ? ["shield"] : [])].filter((id) =>
    Object.hasOwn(pounds, id),
  );
}
export function carried(s: Sheet): Pack {
  if (s.pack !== undefined) return s.pack;
  const g = s.gear ?? basicGear;
  const items: Pack = Object.fromEntries(required(g).map((id) => [id, 1]));
  if (usesArrows(g.weapon)) items.arrows = 20;
  return items;
}
export function weight(pack: Pack) {
  return (
    supplies.reduce(
      (sum, item) => sum + (pack[item.id] ?? 0) * (20 * item.lb),
      0,
    ) / 20
  );
}
export function checkPack(raw: Pack, g: Gear, strength: number) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Inventario non valido");
  const pack: Pack = {};
  for (const [id, n] of Object.entries(raw)) {
    if (!Object.hasOwn(pounds, id) || !Number.isInteger(n) || n < 0 || n > 999)
      throw Error("Oggetto o quantità non valida");
    if (n) pack[id] = n;
  }
  if (required(g).some((id) => !pack[id]))
    throw Error("Aggiungi allo zaino gli oggetti equipaggiati.");
  if (weight(pack) > strength * 15)
    throw Error("Superi la capacità di trasporto.");
  return pack;
}
