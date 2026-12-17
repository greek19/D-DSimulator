// Original quick encounter profiles. Values are game presets, not challenge ratings.
export type Opponent = {
  name: string;
  hp: number;
  ac: number;
  attack: number;
  damage: number;
  dice: number;
  damageBonus: number;
  attacks: number;
  dex: number;
  wis: number;
};
export const presets = [
  "Predone",
  "Esploratrice",
  "Sentinella",
  "Campione",
] as const;
export type Preset = (typeof presets)[number];
export const hitDice = [4, 6, 8, 10, 12] as const;
export const fields = {
  hp: ["Punti ferita", 1, 999],
  ac: ["Classe armatura", 1, 30],
  attack: ["Bonus al tiro per colpire", -5, 20],
  attacks: ["Attacchi per turno", 1, 4],
  dice: ["Numero di dadi", 1, 8],
  damageBonus: ["Bonus ai danni", -5, 30],
  dex: ["Iniziativa e salvezza DES", -5, 20],
  wis: ["Salvezza SAG", -5, 20],
} as const;
export const numbers = Object.keys(fields) as (keyof typeof fields)[];
export function preset(kind: Preset, level: number, five: boolean): Opponent {
  const scale = five ? level - 1 : 0;
  const tier = Math.floor(scale / 4);
  const base = {
    name: kind,
    hp: 7 + 4 * scale,
    ac: 12 + tier,
    attack: 3 + tier,
    damage: 6,
    dice: 1,
    damageBonus: five ? 1 + tier : 0,
    attacks: 1 + Math.floor(scale / 8),
    dex: 1,
    wis: 0,
  };
  switch (kind) {
    case "Esploratrice":
      return {
        ...base,
        hp: 5 + 3 * scale,
        ac: 13 + tier,
        dex: 3 + tier,
        attack: 4 + tier,
        damage: 4,
      };
    case "Sentinella":
      return {
        ...base,
        hp: 11 + 6 * scale,
        ac: 15 + tier,
        dex: 0,
        wis: 2 + tier,
        damage: 8,
      };
    case "Campione":
      return {
        ...base,
        hp: 18 + 10 * scale,
        ac: 14 + tier,
        attack: 5 + 2 * tier,
        dex: 2 + tier,
        wis: 3 + tier,
        damage: 8,
        dice: 1 + Math.floor(scale / 10),
        damageBonus: 3 + tier,
        attacks: 1 + Math.floor(scale / 5),
      };
    default:
      return base;
  }
}
export function checkOpponent(raw: Opponent): Opponent {
  if (
    typeof raw?.name !== "string" ||
    !raw.name.trim() ||
    raw.name.length > 40 ||
    /[\u0000-\u001f\u007f]/.test(raw.name) ||
    !hitDice.some((d) => d === raw.damage)
  )
    throw Error("Controlla il nome e il dado dell’avversario");
  const clean: Opponent = {
    ...preset("Predone", 1, true),
    name: raw.name.trim(),
    damage: raw.damage,
  };
  for (const key of numbers) {
    const [label, min, max] = fields[key];
    const value = raw[key];
    if (!Number.isInteger(value) || value < min || value > max)
      throw Error(label + " deve essere un intero tra " + min + " e " + max);
    clean[key] = value;
  }
  return clean;
}
export function roster(
  count: number,
  level: number,
  five: boolean,
): Opponent[] {
  return Array.from({ length: count }, (_, i) => {
    const kind =
      count >= 3 && i === 0 ? "Sentinella" : i % 2 ? "Esploratrice" : "Predone";
    return { ...preset(kind, level, five), name: kind + " " + (i + 1) };
  });
}
