import type { Session, Zone } from "./game.ts";

export const terrainNames = {
  coast: "Costa",
  forest: "Foresta",
  ruin: "Rovine",
  town: "Borgo",
  peak: "Montagna",
  cave: "Caverna",
};
export type Terrain = keyof typeof terrainNames;
export function seed(text: string) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}
export function terrain(z: Zone): Terrain {
  const name = z.name.toLowerCase();
  const match = (s: string) =>
    /cavern|grott|minier|cripta|sotterr|galler/.test(s)
      ? "cave"
      : /mar[ei]|port[oi]|faro|isola|molo|cost[ae]|lago|acqu|scogl/.test(s)
        ? "coast"
        : /bosc|selv|forest|radura|alber|radic|sorgent/.test(s)
          ? "forest"
          : /rovine|ruder|antico|tempi[o]|santu|mosaici|sepol/.test(s)
            ? "ruin"
            : /mont|picco|vett|passo|gravina|ghiac/.test(s)
              ? "peak"
              : /villagg|città|piazza|casa|mercat|borgo|bottega|taverna/.test(s)
                ? "town"
                : null;
  return match(name) ?? match(z.description.toLowerCase()) ?? "town";
}
const interiorName = /\b(?:cas[ae]|capann[ae]|tavern[ae]|locand[ae]|botteg[ae]|stanze?|cucin[ae]|salone|sala|bibliotec[ae]|officin[ae]|camer[ae])\b/i;
export function isInterior(z: Zone) {
  return interiorName.test(z.name);
}
export const cols = 9,
  rows = 7,
  spawn = 31;
export function near(a: number, b: number) {
  return (
    Number.isInteger(b) &&
    b >= 0 &&
    b < cols * rows &&
    Math.max(
      Math.abs((a % cols) - (b % cols)),
      Math.abs(Math.floor(a / cols) - Math.floor(b / cols)),
    ) === 1
  );
}
export function footprint(cell: number) {
  return Array.from({ length: cols * rows }, (_, i) => i).filter(
    (i) => i === cell || near(cell, i),
  );
}
export function position(s: Session, seat: number) {
  return s.local?.[s.current]?.tokens[seat] ?? spawn;
}
export function revealed(s: Session) {
  return s.local?.[s.current]?.seen ?? footprint(spawn);
}
export function edge(z: Zone[], from: number, to: number) {
  return (
    Number.isInteger(to) &&
    !!z[from] &&
    !!z[to] &&
    to !== from &&
    (z[to].parent === from ||
      z[from].parent === to ||
      !!z[to].links?.includes(from) ||
      !!z[from].links?.includes(to))
  );
}
export function discovered(s: Session, i: number) {
  return (s.visited ?? [s.current]).some(
    (v) => i === v || edge(s.campaign.zones, v, i),
  );
}
export function connections(
  input: unknown,
  i: number,
  parent: number,
): number[] | undefined {
  if (input === undefined) return;
  if (
    !Array.isArray(input) ||
    input.length > 3 ||
    new Set(input).size !== input.length ||
    input.some((n) => !Number.isInteger(n) || n < 0 || n >= i || n === parent)
  )
    throw Error("Percorso alternativo non valido");
  return input;
}
