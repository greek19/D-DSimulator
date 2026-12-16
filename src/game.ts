export type Zone = { name: string; parent: number; description: string };
export type Campaign = {
  title: string;
  goal: string;
  zones: Zone[];
  players: string[];
};
export type Session = {
  campaign: Campaign;
  current: number;
  turn: number;
  log: string[];
  ended: boolean;
};
export function generateMap(zones: Zone[]) {
  const rows: number[] = [],
    depth: number[] = [];
  return zones.map(({ parent, name }, i) => {
    if (
      !Number.isInteger(parent) ||
      (i === 0 ? parent !== -1 : parent < 0 || parent >= i)
    )
      throw Error("Collegamento non valido");
    const x = i === 0 ? 0 : depth[parent] + 1;
    depth.push(x);
    const y = rows[x] ?? 0;
    rows[x] = y + 1;
    return { x, y, name, parent, id: i };
  });
}
export function start(c: Campaign): Session {
  if (!c.title.trim() || !c.goal.trim() || !c.zones.length || !c.players.length)
    throw Error("Completa la campagna");
  for (const names of [c.players, c.zones.map((z) => z.name)]) {
    const clean = names.map((n) => n.trim().toLowerCase());
    if (clean.includes("") || new Set(clean).size !== names.length)
      throw Error("Usa nomi distinti e non vuoti");
  }
  generateMap(c.zones);
  return {
    campaign: structuredClone(c),
    current: 0,
    turn: 0,
    log: ["Partenza · " + c.zones[0].name],
    ended: false,
  };
}
export type Action =
  | { type: "move"; id: number }
  | { type: "next" }
  | { type: "end" }
  | { type: "note"; text: string }
  | {
      type: "roll";
      sides: number;
      n: number;
      bonus: number;
      dc: number | null;
    };
export function adjacent(s: Session, id: number) {
  const z = s.campaign.zones;
  return !!z[id] && (z[id].parent === s.current || z[s.current].parent === id);
}
export function apply(s: Session, a: Action): Session {
  if (s.ended) throw Error("Sessione conclusa");
  const { players, zones } = s.campaign;
  const player = players[s.turn % players.length];
  const next = { ...s };
  let msg: string;
  switch (a.type) {
    case "move":
      if (!adjacent(s, a.id)) throw Error("Luogo non adiacente");
      next.current = a.id;
      msg = "Gruppo → " + zones[a.id].name;
      break;
    case "next":
      next.turn++;
      msg = "Turno di " + players[next.turn % players.length];
      break;
    case "end":
      next.ended = true;
      msg = "Sessione conclusa";
      break;
    case "note":
      if (!a.text.trim()) throw Error("Nota vuota");
      msg = a.text.trim();
      break;
    case "roll": {
      const { sides, n, bonus, dc } = a;
      if (
        ![4, 6, 8, 10, 12, 20].includes(sides) ||
        !Number.isInteger(n) ||
        n < 1 ||
        n > sides ||
        !Number.isInteger(bonus) ||
        Math.abs(bonus) > 99 ||
        (dc !== null && (!Number.isInteger(dc) || dc < 1 || dc > 99))
      )
        throw Error("Tiro non valido");
      msg =
        player +
        " · d" +
        sides +
        " → " +
        n +
        (bonus
          ? " " + (bonus > 0 ? "+" : "") + bonus + " = " + (n + bonus)
          : "") +
        (dc === null
          ? ""
          : " · CD " + dc + (n + bonus >= dc ? " superata" : " fallita"));
      break;
    }
  }
  return { ...next, log: [msg, ...s.log] };
}
