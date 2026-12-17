import type { Session } from "./game.ts";
import {
  createParty,
  hostView,
  playerView,
  hostCommand,
  playerCommand,
  type PartyState,
  type HostCommand,
  type PlayerCommand,
} from "./party.ts";
export const classes = [
  "Guerriero",
  "Ladro",
  "Mago",
  "Chierico",
  "Ranger",
  "Bardo",
  "Barbaro",
  "Druido",
  "Monaco",
  "Paladino",
  "Stregone",
  "Warlock",
] as const;
export const species = [
  "Umano",
  "Elfo",
  "Nano",
  "Halfling",
  "Gnome",
  "Dragonide",
] as const;
export const backgrounds = [
  "Viandante",
  "Artigiano",
  "Studioso",
  "Soldato",
  "Criminale",
  "Accolito",
] as const;
export const abilities = ["FOR", "DES", "COS", "INT", "SAG", "CAR"] as const;
export const standardArray = [15, 14, 13, 12, 10, 8] as const;
export type Sheet = {
  playerName: string;
  characterName: string;
  className: (typeof classes)[number];
  species: (typeof species)[number];
  background: (typeof backgrounds)[number];
  scores: number[];
  abilityUses?: number;
  surges?: number;
  recoveryReady?: boolean;
  pack?: import("./gear.ts").Pack;
  gear?: import("./gear.ts").Gear;
  boosts?: number[]; // Added by a validated in-game command only.
  dice: "digital" | "physical";
  inventory: string;
  ready: boolean;
};
export function defaultSheet(playerName = ""): Sheet {
  return {
    playerName,
    characterName: "",
    className: "Guerriero",
    species: "Umano",
    background: "Viandante",
    scores: [...standardArray],
    dice: "digital",
    inventory: "",
    ready: false,
  };
}
export function modifier(score: number) {
  return Math.floor((score - 10) / 2);
}
export function validateSheet(s: Sheet): Sheet {
  if (!s || typeof s !== "object") throw Error("Scheda non valida");
  const name = (x: unknown) => {
    if (typeof x !== "string" || !x.trim() || x.trim().length > 40)
      throw Error("Inserisci nomi da 1 a 40 caratteri");
    return x.trim();
  };
  if (
    !classes.includes(s.className) ||
    !species.includes(s.species) ||
    !backgrounds.includes(s.background)
  )
    throw Error("Classe, specie o background non valido");
  if (
    !Array.isArray(s.scores) ||
    s.scores.length !== 6 ||
    !standardArray.every((n) => s.scores.includes(n))
  )
    throw Error("Assegna ogni punteggio una sola volta");
  if (
    !["digital", "physical"].includes(s.dice) ||
    typeof s.inventory !== "string" ||
    s.inventory.length > 1000 ||
    typeof s.ready !== "boolean"
  )
    throw Error("Preferenze non valide");
  return {
    playerName: name(s.playerName),
    characterName: name(s.characterName),
    className: s.className,
    species: s.species,
    background: s.background,
    scores: [...s.scores],
    dice: s.dice,
    inventory: s.inventory.trim(),
    ready: s.ready,
  };
}
export function swapScore(
  scores: number[],
  index: number,
  value: number,
): number[] {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 6 ||
    !scores.includes(value)
  )
    throw Error("Punteggio non valido");
  const next = [...scores],
    other = next.indexOf(value);
  next[other] = next[index];
  next[index] = value;
  return next;
}
export type Mode = "local" | "remote";
export type HostAccess = {
  id: string;
  secret: string;
  invites: string[];
  mode: Mode;
};
export type PlayerAccess = {
  id: string;
  seat: number;
  token: string;
  mode: Mode;
};
export type SeatSummary = {
  seat: number;
  playerName: string;
  characterName: string;
  className: string;
  ready: boolean;
};
export type LobbySnapshot = { id: string; seats: SeatSummary[] };
export interface LobbyTransport {
  create(access: HostAccess, names: string[]): Promise<LobbySnapshot>;
  host(access: HostAccess): Promise<LobbySnapshot>;
  player(access: PlayerAccess): Promise<Sheet>;
  save(access: PlayerAccess, sheet: Sheet): Promise<Sheet>;
}
const hex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export function createAccess(count: number, mode: Mode): HostAccess {
  if (!Number.isInteger(count) || count < 1 || count > 12)
    throw Error("Numero di posti non valido");
  return {
    id: hex(6),
    secret: hex(16),
    invites: Array.from({ length: count }, () => hex(16)),
    mode,
  };
}
export function replaceInvite(a: HostAccess, seat: number) {
  if (!a.invites[seat]) throw Error("Posto non valido");
  return { ...a, invites: a.invites.map((v, i) => (i === seat ? hex(16) : v)) };
}
export function inviteUrl(
  base: string,
  host: HostAccess,
  seat: number,
): string {
  if (!host.invites[seat]) throw Error("Posto non valido");
  const url = new URL(base);
  url.search = "";
  url.hash = new URLSearchParams({
    join: host.id,
    seat: String(seat),
    token: host.invites[seat],
    mode: host.mode,
  }).toString();
  return url.toString();
}
export function parseInvite(hash: string): PlayerAccess | null {
  const p = new URLSearchParams(hash.replace(/^#/, "")),
    id = p.get("join"),
    seat = p.get("seat"),
    token = p.get("token"),
    mode = p.get("mode");
  if (
    !id ||
    !seat ||
    !token ||
    !mode ||
    !/^([a-f0-9]{12})$/.test(id) ||
    !/^([a-f0-9]{32})$/.test(token) ||
    !/^([0-9]|1[01])$/.test(seat) ||
    (mode !== "local" && mode !== "remote")
  )
    return null;
  return { id, seat: Number(seat), token, mode };
}
export function readyNames(snapshot: LobbySnapshot): string[] {
  if (!snapshot.seats.length || !snapshot.seats.every((s) => s.ready))
    throw Error("Non tutti i giocatori sono pronti");
  const names = snapshot.seats.map((s) => s.characterName.trim());
  if (
    names.some((n) => !n) ||
    new Set(names.map((n) => n.toLowerCase())).size !== names.length
  )
    throw Error("I personaggi devono avere nomi distinti");
  return names;
}
type LocalRoom = {
  secret: string;
  invites: string[];
  sheets: Sheet[];
  party?: PartyState;
};
export class LocalLobby implements LobbyTransport {
  private readonly storage: Pick<Storage, "getItem" | "setItem">;
  constructor(storage: Pick<Storage, "getItem" | "setItem">) {
    this.storage = storage;
  }
  private read(id: string): LocalRoom {
    const raw = this.storage.getItem("dd-lobby-" + id);
    if (!raw)
      throw Error(
        "Lobby non trovata. La prova locale funziona solo nello stesso browser.",
      );
    return JSON.parse(raw);
  }
  private write(id: string, room: LocalRoom) {
    this.storage.setItem("dd-lobby-" + id, JSON.stringify(room));
  }
  private snapshot(id: string, r: LocalRoom): LobbySnapshot {
    return {
      id,
      seats: r.sheets.map((s, seat) => ({
        seat,
        playerName: s.playerName,
        characterName: s.characterName,
        className: s.className,
        ready: s.ready,
      })),
    };
  }
  async create(a: HostAccess, names: string[]) {
    if (
      a.mode !== "local" ||
      names.length !== a.invites.length ||
      this.storage.getItem("dd-lobby-" + a.id)
    )
      throw Error("Lobby non valida");
    const room = {
      secret: a.secret,
      invites: a.invites,
      sheets: names.map(defaultSheet),
    };
    this.write(a.id, room);
    return this.snapshot(a.id, room);
  }
  private authorizedHost(a: HostAccess) {
    const r = this.read(a.id);
    if (a.mode !== "local" || r.secret !== a.secret)
      throw Error("Accesso host non valido");
    return r;
  }
  async host(a: HostAccess) {
    return this.snapshot(a.id, this.authorizedHost(a));
  }
  private authorized(a: PlayerAccess) {
    const r = this.read(a.id);
    if (
      a.mode !== "local" ||
      !r.sheets[a.seat] ||
      r.invites[a.seat] !== a.token
    )
      throw Error("Invito non valido");
    return r;
  }
  async player(a: PlayerAccess) {
    return this.authorized(a).sheets[a.seat];
  }
  // Serialize mutations across browser tabs. In Node, the memory-storage tests are synchronous.
  private async locked<T>(id: string, fn: () => T): Promise<T> {
    if (typeof window !== "undefined") {
      const locks = (
        navigator as unknown as {
          locks?: { request: (key: string, fn: () => T) => Promise<T> };
        }
      ).locks;
      if (!locks)
        throw Error(
          "Questo browser non supporta la sincronizzazione sicura tra schede.",
        );
      return locks.request("dd-lobby-" + id, fn);
    }
    return fn();
  }
  async save(a: PlayerAccess, sheet: Sheet) {
    return this.locked(a.id, () => {
      const r = this.authorized(a);
      if (r.party) throw Error("Partita avviata: scheda iniziale bloccata");
      const s = validateSheet(sheet);
      r.sheets[a.seat] = s;
      this.write(a.id, r);
      return s;
    });
  }
  async rotate(a: HostAccess, seat: number, replacement: string) {
    return this.locked(a.id, () => {
      const r = this.authorizedHost(a);
      if (
        !Number.isInteger(seat) ||
        !r.invites[seat] ||
        !/^[a-f0-9]{32}$/.test(replacement) ||
        [r.secret, ...r.invites].includes(replacement)
      )
        throw Error("Invito non valido");
      r.invites[seat] = replacement;
      this.write(a.id, r);
      return true;
    });
  }
  async startGame(a: HostAccess, session: Session, _notes?: string) {
    return this.locked(a.id, () => {
      const r = this.authorizedHost(a);
      if (r.party) throw Error("Partita già avviata");
      r.party = createParty(session, r.sheets.map(validateSheet));
      this.write(a.id, r);
      return hostView(r.party);
    });
  }
  async hostGame(a: HostAccess) {
    const r = this.authorizedHost(a);
    if (!r.party) throw Error("Partita non ancora avviata");
    return hostView(r.party);
  }
  async playerGame(a: PlayerAccess) {
    const r = this.authorized(a);
    return r.party ? playerView(r.party, a.seat) : null;
  }
  async sendHost(a: HostAccess, revision: number, command: HostCommand) {
    return this.locked(a.id, () => {
      const r = this.authorizedHost(a);
      if (!r.party) throw Error("Partita non ancora avviata");
      r.party = hostCommand(r.party, revision, command);
      this.write(a.id, r);
      return hostView(r.party);
    });
  }
  async sendPlayer(a: PlayerAccess, revision: number, command: PlayerCommand) {
    return this.locked(a.id, () => {
      const r = this.authorized(a);
      if (!r.party) throw Error("Partita non ancora avviata");
      r.party = playerCommand(r.party, a.seat, revision, command);
      this.write(a.id, r);
      return playerView(r.party, a.seat);
    });
  }
}
