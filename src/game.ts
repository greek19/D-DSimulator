import {
  connections,
  edge,
  footprint,
  near,
  position,
  revealed,
  spawn,
} from "./atlas.ts";
export type Zone = {
  name: string;
  parent: number;
  description: string;
  links?: number[];
};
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
  rules?: "simplified" | "5e";
  duration?: "multi-session" | "one-shot";
  visited?: number[];
  local?: Record<number, { tokens: number[]; seen: number[] }>;
  quests?: { text: string; done: boolean }[];
  chapter?: number;
  xp?: number;
  worldMinutes?: number;
  lastLongRest?: number;
  memory?: string; // Opaque authenticated ciphertext. Never sent to player views.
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
    connections(zones[i].links, i, parent);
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
    visited: [0],
    quests: [{ text: c.goal, done: false }],
    chapter: 1,
    turn: 0,
    log: ["Partenza · " + c.zones[0].name],
    ended: false,
  };
}
export type Action =
  | { type: "move"; id: number }
  | { type: "next" }
  | { type: "step"; seat: number; cell: number }
  | { type: "quest"; text: string }
  | { type: "toggle"; index: number }
  | { type: "checkpoint" }
  | { type: "link"; id: number }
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
  return edge(z, s.current, id);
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
      next.visited = [...new Set([...(s.visited ?? [s.current]), a.id])];
      next.current = a.id;
      msg = "Gruppo → " + zones[a.id].name;
      break;
    case "link": {
      if (
        !Number.isInteger(a.id) ||
        !zones[a.id] ||
        a.id === s.current ||
        adjacent(s, a.id)
      )
        throw Error("Collegamento non valido");
      const i = Math.max(a.id, s.current),
        links = [...(zones[i].links ?? []), Math.min(a.id, s.current)];
      connections(links, i, zones[i].parent);
      next.campaign = {
        ...s.campaign,
        zones: zones.map((z, j) => (i === j ? { ...z, links } : z)),
      };
      msg =
        "Nuovo passaggio da " +
        zones[s.current].name +
        " a " +
        zones[a.id].name;
      break;
    }
    case "step": {
      if (
        !Number.isInteger(a.seat) ||
        !players[a.seat] ||
        !near(position(s, a.seat), a.cell)
      )
        throw Error("Scegli una casella vicina");
      const tokens = players.map((_, i) =>
        i === a.seat ? a.cell : (position(s, i) ?? spawn),
      );
      next.local = {
        ...s.local,
        [s.current]: {
          tokens,
          seen: [...new Set([...revealed(s), ...footprint(a.cell)])],
        },
      };
      msg =
        players[a.seat] +
        " esplora " +
        String.fromCharCode(65 + (a.cell % 9)) +
        (1 + Math.floor(a.cell / 9));
      break;
    }
    case "quest": {
      if (
        typeof a.text !== "string" ||
        !a.text.trim() ||
        a.text.length > 160 ||
        (s.quests?.length ?? 0) >= 32
      )
        throw Error("Missione non valida o limite raggiunto");
      next.quests = [...(s.quests ?? []), { text: a.text.trim(), done: false }];
      msg = "Nuova missione · " + a.text.trim();
      break;
    }
    case "toggle": {
      if (!Number.isInteger(a.index) || !s.quests?.[a.index])
        throw Error("Missione assente");
      next.quests = s.quests.map((q, i) =>
        i === a.index ? { ...q, done: !q.done } : q,
      );
      msg =
        (next.quests[a.index].done ? "Completata · " : "Riaperta · ") +
        next.quests[a.index].text;
      break;
    }
    case "checkpoint":
      if (s.duration !== "multi-session") throw Error("Solo per campagne");
      msg = "Fine incontro " + (s.chapter ?? 1) + " · " + zones[s.current].name;
      next.chapter = (s.chapter ?? 1) + 1;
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
      if (typeof a.text !== "string" || a.text.length > 1000 || !a.text.trim())
        throw Error("Nota vuota");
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
  return { ...next, log: [msg, ...s.log].slice(0, 300) };
}

export function worldTime(minutes = 0) {
  const t = minutes + 480;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    "Giorno " +
    (1 + Math.floor(t / 1440)) +
    " · " +
    pad(Math.floor(t / 60) % 24) +
    ":" +
    pad(t % 60)
  );
}
export function restWait(s: Session) {
  return s.lastLongRest === undefined
    ? 0
    : Math.max(0, s.lastLongRest + 1440 - 480 - (s.worldMinutes ?? 0));
}
