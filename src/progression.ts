import type { Sheet } from "./lobby.ts";

// SRD 5.1 single-class progression. A party shares XP, never private builds.
export const thresholds = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000,
  120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];
export function levelOf(xp = 0) {
  if (!Number.isSafeInteger(xp) || xp < 0 || xp > thresholds[19])
    throw Error("Esperienza non valida");
  return thresholds.filter((n) => xp >= n).length;
}
export function proficiency(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 20)
    throw Error("Livello non valido");
  return 2 + Math.floor((level - 1) / 4);
}
export function improvements(c: Sheet["className"], level: number) {
  const stages = [4, 8, 12, 16, 19];
  if (c === "Guerriero") stages.push(6, 14);
  if (c === "Ladro") stages.push(10);
  return stages.filter((n) => n <= level).length;
}
export function attacks(c: Sheet["className"], level: number) {
  if (c === "Guerriero" && level >= 11) return level === 20 ? 4 : 3;
  return level >= 5 &&
    ["Barbaro", "Guerriero", "Monaco", "Paladino", "Ranger"].includes(c)
    ? 2
    : 1;
}

// Each digit is one spell rank, starting with 1st. Empty ranks are not usable.
const full = [
  "2",
  "3",
  "42",
  "43",
  "432",
  "433",
  "4331",
  "4332",
  "43331",
  "43332",
  "433321",
  "433321",
  "4333211",
  "4333211",
  "43332111",
  "43332111",
  "433321111",
  "433331111",
  "433332111",
  "433332211",
];
export function spellRanks(c: Sheet["className"], level: number) {
  if (c === "Warlock") {
    const rank = Math.min(5, Math.ceil(level / 2));
    return [
      ...Array<number>(rank - 1).fill(0),
      level === 1 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4,
    ];
  }
  if (c === "Paladino" || c === "Ranger") {
    if (level < 2) return [];
    level = Math.ceil(level / 2);
  } else if (!["Bardo", "Mago", "Chierico", "Stregone", "Druido"].includes(c))
    return [];
  return [...full[level - 1]].map(Number);
}
export function refillOnLevel(
  c: Sheet["className"],
  old: number[],
  before: number,
  after: number,
) {
  const max = spellRanks(c, before);
  const spent = max.map((n, i) => n - (old[i] ?? 0));
  return spellRanks(c, after).map((n, i) =>
    Math.max(
      0,
      n -
        (c === "Warlock" ? spent.reduce((a, b) => a + b, 0) : (spent[i] ?? 0)),
    ),
  );
}
