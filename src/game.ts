import { roll } from "./dice.ts";
const places = [
  ["Molo", "Ripara il pontile"],
  ["Selva", "Segui le lucciole"],
  ["Rovine", "Decifra le rune"],
  ["Guado", "Cerca un passaggio"],
  ["Grotta", "Orienta gli specchi"],
  ["Vetta", "Scala la parete"],
  ["Torre", "Interpreta i segnali"],
  ["Saline", "Trova la pista"],
];
export function generate(race: boolean, players: number, random = Math.random) {
  const pool = places.slice();
  const nodes = Array.from({ length: 6 }, (_, i) => {
    const [name, action] = pool.splice(
      roll(1, pool.length, 0, random).total - 1,
      1,
    )[0];
    return {
      name,
      action,
      dc: 10 + (i % 2) * 4,
      y: (i % 2 ? 70 : 30) + roll(1, 13, 0, random).total - 7,
    };
  });
  nodes.push({ name: "Faro", action: "Accendi la lanterna", dc: 12, y: 50 });
  return {
    race,
    players,
    nodes,
    history: [] as { id: number; d: number; gain: number; player: number }[],
    score: 0,
  };
}
export function choices(s: Session) {
  const n = s.history.length;
  return n < 3 ? [2 * n, 2 * n + 1] : n === 3 ? [6] : [];
}
export function step(s: Session, id: number, d = roll(1, 20).total) {
  if (!choices(s).includes(id) || !Number.isInteger(d) || d < 1 || d > 20)
    throw RangeError();
  const node = s.nodes[id],
    pass = d + 3 >= node.dc;
  const gain = pass ? (node.dc === 14 ? 2 : 1) : 0;
  s.history.push({ id, d, gain, player: (s.history.length % s.players) + 1 });
  s.score += gain;
}
export type Session = ReturnType<typeof generate>;
export function won(s: Session) {
  return !s.race || s.score >= 4;
}
