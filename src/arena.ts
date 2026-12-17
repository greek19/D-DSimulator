import type { Combat, Fighter } from "./combat.ts";
import type { Sheet } from "./lobby.ts";
import { usesArrows } from "./gear.ts";

export const obstacles = [13, 31, 49];
export const square = (i: number) =>
  String.fromCharCode(65 + (i % 9)) + (1 + Math.floor(i / 9));
export const distance = (a: number, b: number) =>
  Math.max(
    Math.abs((a % 9) - (b % 9)),
    Math.abs(Math.floor(a / 9) - Math.floor(b / 9)),
  );
export function speedBonus(s: Sheet, level: number) {
  if (
    s.className === "Monaco" &&
    (!s.gear || (!s.gear.shield && s.gear.armor === "none")) &&
    level >= 2
  )
    return (
      2 +
      Number(level >= 6) +
      Number(level >= 10) +
      Number(level >= 14) +
      Number(level >= 18)
    );
  if (s.className === "Barbaro" && level >= 5) return 2;
  return 0;
}
export function deploy(f: Fighter, sheets: Sheet[], level: number) {
  const n = Number(f.id.slice(1)),
    row = [3, 1, 5, 2, 4, 0, 6][n % 7];
  const person = f.seat === null ? undefined : sheets[f.seat];
  return {
    ...f,
    cell: row * 9 + (person ? (n < 7 ? 1 : 0) : 7),
    speed:
      (person && ["Nano", "Halfling", "Gnome"].includes(person.species)
        ? 5
        : 6) + (person ? speedBonus(person, level) : 0),
    bow: usesArrows(person?.gear?.weapon),
  };
}
export const remaining = (c: Combat) =>
  (c.fighters[c.index].speed ?? 0) - (c.moved ?? 0);
export function routes(c: Combat) {
  const start = c.fighters[c.index].cell;
  const paths = new Map<number, number[]>();
  if (
    start === undefined ||
    c.waiting ||
    c.status !== "active" ||
    !c.fighters[c.index].hp
  )
    return paths;
  const occupied = new Set([...obstacles, ...c.fighters.map((f) => f.cell)]);
  paths.set(start, []);
  for (const [from, path] of paths) {
    for (let to = 0; to < 63; to++) {
      if (distance(from, to) !== 1 || paths.has(to) || occupied.has(to))
        continue;
      paths.set(to, [...path, to]);
    }
  }
  paths.delete(start);
  return paths;
}
export function march(c: Combat, to: number): Combat {
  const path = routes(c).get(to);
  if (!path || path.length > remaining(c))
    throw Error("Casella non raggiungibile in questo turno.");
  const f = c.fighters[c.index];
  return {
    ...c,
    moved: (c.moved ?? 0) + path.length,
    fighters: c.fighters.map((x) => (x === f ? { ...f, cell: to } : x)),
    log: [
      f.name + " · " + square(f.cell!) + " → " + square(to),
      ...c.log,
    ].slice(0, 100),
  };
}
export function chase(c: Combat, target: Fighter) {
  const f = c.fighters[c.index];
  if (
    f.cell === undefined ||
    target.cell === undefined ||
    distance(f.cell, target.cell) <= 1 ||
    !remaining(c)
  )
    return c;
  const paths = [...routes(c)].sort(
    ([a, x], [b, y]) =>
      distance(a, target.cell!) - distance(b, target.cell!) ||
      x.length - y.length,
  );
  const path = paths[0]?.[1];
  if (
    !path ||
    distance(path[path.length - 1], target.cell) >=
      distance(f.cell, target.cell)
  )
    return c;
  return march(c, path[Math.min(remaining(c), path.length) - 1]);
}
export function aim(c: Combat, actor: Fighter, target: Fighter) {
  const a = actor.cell,
    b = target.cell;
  let steps = 0,
    cover = 0,
    close = false;
  if (a !== undefined && b !== undefined) {
    steps = distance(a, b);
    if (actor.bow) {
      close = c.fighters.some(
        (f) => f.hp > 0 && f.seat === null && distance(a, f.cell!) <= 1,
      );
      for (let i = 1; i < steps; i++) {
        const x = Math.round((a % 9) + (((b % 9) - (a % 9)) * i) / steps),
          y = Math.round(
            Math.floor(a / 9) +
              ((Math.floor(b / 9) - Math.floor(a / 9)) * i) / steps,
          );
        if (obstacles.includes(y * 9 + x)) cover = 2;
      }
    }
  }
  return {
    steps,
    cover,
    ac: target.ac + cover,
    disadvantage: !!(
      actor.distracted ||
      target.dodging ||
      target.focus?.blur ||
      close
    ),
    allowed: steps <= (actor.bow ? 16 : 1),
  };
}
