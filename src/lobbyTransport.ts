import {
  LocalLobby,
  type HostAccess,
  type PlayerAccess,
  type LobbySnapshot,
  type Sheet,
  validateSheet,
} from "./lobby.ts";
import type { Session } from "./game.ts";
import type {
  HostView,
  PlayerView,
  HostCommand,
  PlayerCommand,
} from "./party.ts";
import { backendUrl, backendAnonKey } from "./backendConfig.ts";
const env = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env;
const endpoint = (env?.VITE_SUPABASE_URL || backendUrl).replace(/\/$/, "");
const publicKey = env?.VITE_SUPABASE_ANON_KEY || backendAnonKey;
export const remoteAvailable = endpoint.startsWith("https://") && !!publicKey;
export const pollDelay = (mode: "local" | "remote", failed = false) =>
  failed ? 10000 : mode === "remote" ? 5000 : 700;
export class RemoteLobby {
  private readonly url: string;
  private readonly key: string;
  constructor(url: string, key: string) {
    this.url = url;
    this.key = key;
  }
  private async rpc<T>(op: string, body: Record<string, unknown>): Promise<T> {
    const versioned = ["startGame", "sendHost", "sendPlayer"].includes(op);
    const safeToRepeat =
      versioned || ["host", "hostGame", "player", "playerGame"].includes(op);
    const active = () =>
      typeof document === "undefined" || document.visibilityState !== "hidden";
    const requestId = versioned
      ? crypto.randomUUID().replaceAll("-", "")
      : undefined;
    const payload = JSON.stringify({ op, ...body, requestId });
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response, result;
      try {
        response = await fetch(this.url + "/functions/v1/dd-table", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: this.key,
            Authorization: "Bearer " + this.key,
          },
          body: payload,
          signal: AbortSignal.timeout(20000),
        });
        if (
          safeToRepeat &&
          !attempt &&
          active() &&
          [502, 503, 504].includes(response.status)
        ) {
          await response.body?.cancel();
          continue;
        }
        result = await response.json();
      } catch {
        // Polling will refresh reads. Restarting a cancelled fetch during a
        // reload can send a second request from a discarded WebKit document.
        if (!versioned || attempt || !active()) break;
        continue;
      }
      if (!response.ok)
        throw Error(
          typeof result?.error === "string"
            ? result.error
            : "Backend remoto non disponibile (" + response.status + ").",
        );
      return result as T;
    }
    throw Error(
      "Connessione interrotta. Verifica il diario dopo la riconnessione prima di riprovare.",
    );
  }
  private h(a: HostAccess) {
    return { id: a.id, secret: a.secret };
  }
  private p(a: PlayerAccess) {
    return { id: a.id, seat: a.seat, token: a.token };
  }
  create(a: HostAccess, names: string[]) {
    return this.rpc<LobbySnapshot>("create", {
      ...this.h(a),
      invites: a.invites,
      names,
    });
  }
  host(a: HostAccess) {
    return this.rpc<LobbySnapshot>("host", this.h(a));
  }
  player(a: PlayerAccess) {
    return this.rpc<Sheet>("player", this.p(a));
  }
  save(a: PlayerAccess, sheet: Sheet) {
    return this.rpc<Sheet>("save", {
      ...this.p(a),
      sheet: validateSheet(sheet),
    });
  }
  rotate(a: HostAccess, seat: number, replacement: string) {
    return this.rpc<boolean>("rotate", { ...this.h(a), seat, replacement });
  }
  startGame(a: HostAccess, session: Session, notes?: string) {
    return this.rpc<HostView>("startGame", { ...this.h(a), session, notes });
  }
  hostGame(a: HostAccess) {
    return this.rpc<HostView>("hostGame", this.h(a));
  }
  playerGame(a: PlayerAccess) {
    return this.rpc<PlayerView | null>("playerGame", this.p(a));
  }
  sendHost(a: HostAccess, revision: number, command: HostCommand) {
    return this.rpc<HostView>("sendHost", { ...this.h(a), revision, command });
  }
  sendPlayer(a: PlayerAccess, revision: number, command: PlayerCommand) {
    return this.rpc<PlayerView>("sendPlayer", {
      ...this.p(a),
      revision,
      command,
    });
  }
}
export function transport(mode: "local" | "remote"): LocalLobby | RemoteLobby {
  if (mode === "local") return new LocalLobby(localStorage);
  if (!remoteAvailable)
    throw Error("Backend remoto non configurato in questa build.");
  return new RemoteLobby(endpoint, publicKey);
}

// Wake up on a local write or when the browser is visible/online again. Only
// one read may be in flight. A wakeup during a read requests one fresh view.
export function watchRoom(
  access: Pick<HostAccess, "mode" | "id">,
  read: () => Promise<number | undefined>,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let live = true,
    running = false,
    again = false;
  async function refresh() {
    clearTimeout(timer);
    if (!live || document.hidden) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    const delay = await read();
    running = false;
    if (delay === undefined) {
      stop();
      return;
    }
    if (!live || document.hidden) return;
    timer = setTimeout(refresh, again ? 0 : delay);
    again = false;
  }
  function changed(e: StorageEvent) {
    if (e.key === "dd-lobby-" + access.id) void refresh();
  }
  function stop() {
    live = false;
    clearTimeout(timer);
    window.removeEventListener("storage", changed);
    window.removeEventListener("online", refresh);
    document.removeEventListener("visibilitychange", refresh);
  }
  if (access.mode === "local") window.addEventListener("storage", changed);
  window.addEventListener("online", refresh);
  document.addEventListener("visibilitychange", refresh);
  void refresh();
  return stop;
}
