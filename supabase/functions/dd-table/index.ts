import { connections } from "./atlas.ts";
import { memoryToken } from "./effects.ts";
import { seal } from "./memory.ts";
import { start, type Session } from "./game.ts";
import { validateSheet, type Sheet } from "./lobby.ts";
import {
  createParty,
  hostView,
  playerView,
  hostCommand,
  playerCommand,
  type PartyState,
} from "./party.ts";

type StoredParty = PartyState & { lastRequest?: string };
type Room = { version: number; party: StoredParty | null; sheets: Sheet[] };
// An ambiguous network failure may cause the client to repeat the identical mutation.
// Match only the last committed request, after authentication. Older writes still fail CAS.
async function fingerprint(
  id: unknown,
  seat: number,
  operation: string,
  payload: unknown,
  revision: unknown,
) {
  if (id === undefined) return undefined;
  if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id))
    throw new ApiError("Identificatore non valido");
  const bytes = new TextEncoder().encode(
    JSON.stringify([id, seat, operation, revision, payload]),
  );
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
function viewOf({ lastRequest: _, ...state }: StoredParty, index: number) {
  return index === -1 ? hostView(state) : playerView(state, index);
}
const origin = "https://greek19.github.io";
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
  "Cache-Control": "no-store",
};
const reply = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
const idPattern = /^[a-f0-9]{12}$/;
const tokenPattern = /^[a-f0-9]{32}$/;
class ApiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
function requireText(v: unknown, max: number): string {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max)
    throw new ApiError("Testo non valido");
  return v.trim();
}
function token(v: unknown): string {
  if (typeof v !== "string" || !tokenPattern.test(v))
    throw new ApiError("Invito non valido", 403);
  return v;
}
function seat(v: unknown): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 11)
    throw new ApiError("Posto non valido");
  return v;
}
function initialSession(input: any, sheets: Sheet[]): Session {
  const c = input?.campaign;
  if (
    !c ||
    !Array.isArray(c.zones) ||
    c.zones.length < 3 ||
    c.zones.length > 24 ||
    !Array.isArray(c.players) ||
    c.players.length !== sheets.length
  )
    throw new ApiError("Campagna non valida");
  const players = c.players.map((n: unknown) => requireText(n, 40));
  const zones = c.zones.map((z: any, i: number) => ({
    links: connections(z?.links, i, z?.parent),
    name: requireText(z?.name, 40),
    description: requireText(z?.description, 2000),
    parent: z?.parent,
  }));
  const session = start({
    title: requireText(c.title, 120),
    goal: requireText(c.goal, 1000),
    players,
    zones,
  });
  const opening = requireText(input?.log?.[0], 5000);
  return {
    ...session,
    rules: input.rules === "5e" ? "5e" : "simplified",
    duration: input.duration === "multi-session" ? "multi-session" : "one-shot",
    ...(input.memory !== undefined
      ? { memory: memoryToken(input.memory) }
      : {}),
    log: [opening, ...session.log],
  };
}
async function rpc<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const url = Deno.env.get("SUPABASE_URL"),
    key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new ApiError("Backend non configurato", 503);
  const r = await fetch(url + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    const m = String(e.message ?? "");
    if (m.includes("limit"))
      throw new ApiError(
        "Limite temporaneo del tavolo. Riprova più tardi.",
        429,
      );
    if (m.includes("expired"))
      throw new ApiError("Invito non valido o scaduto", 403);
    if (m.includes("already started"))
      throw new ApiError("Partita già avviata", 409);
    throw new ApiError(
      "Operazione database non riuscita",
      r.status >= 500 ? 503 : 400,
    );
  }
  return (await r.json()) as T;
}
function snapshot(id: string, sheets: Sheet[]) {
  return {
    id,
    seats: sheets.map((s, seat) => ({
      seat,
      playerName: s.playerName,
      characterName: s.characterName,
      className: s.className,
      ready: s.ready,
    })),
  };
}
function secureRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
}
async function handle(req: Request) {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Metodo non valido" }, 405);
  if (req.headers.get("origin") && req.headers.get("origin") !== origin)
    return reply({ error: "Origine non consentita" }, 403);
  try {
    const raw = await req.text();
    if (raw.length > 150000) throw new ApiError("Richiesta troppo grande", 413);
    const b = JSON.parse(raw);
    if (
      !b ||
      typeof b !== "object" ||
      !idPattern.test(b.id) ||
      typeof b.id !== "string"
    )
      throw new ApiError("Tavolo non valido");
    const id = b.id;
    if (!(await rpc<boolean>("dd_admit", {})))
      throw new ApiError("Limite temporaneo. Attendi un minuto.", 429);
    if (b.op === "rotate")
      return reply(
        await rpc("dd_rotate", {
          p_id: id,
          p_token: token(b.secret),
          p_seat: seat(b.seat),
          p_new: token(b.replacement),
        }),
      );
    if (b.op === "create") {
      const secret = token(b.secret);
      if (
        !Array.isArray(b.names) ||
        !Array.isArray(b.invites) ||
        b.names.length < 1 ||
        b.names.length > 12 ||
        b.invites.length !== b.names.length
      )
        throw new ApiError("Posti non validi");
      const names = b.names.map((n: unknown) => requireText(n, 40)),
        invites = b.invites.map(token);
      if (new Set([secret, ...invites]).size !== invites.length + 1)
        throw new ApiError("Inviti duplicati");
      return reply(
        await rpc("dd_room_create", {
          p_id: id,
          p_secret: secret,
          p_invites: invites,
          p_names: names,
        }),
      );
    }
    const hostOps = ["host", "startGame", "hostGame", "sendHost"];
    const playerOps = ["player", "save", "playerGame", "sendPlayer"];
    if (!hostOps.includes(b.op) && !playerOps.includes(b.op))
      throw new ApiError("Operazione non valida");
    const isHost = hostOps.includes(b.op),
      index = isHost ? -1 : seat(b.seat);
    const auth = {
      p_id: id,
      p_seat: index,
      p_token: token(isHost ? b.secret : b.token),
    };
    if (b.op === "save")
      return reply(
        await rpc("dd_room_save", { ...auth, p_sheet: validateSheet(b.sheet) }),
      );
    const room = await rpc<Room>("dd_room_read", auth);
    if (b.op === "host") return reply(snapshot(id, room.sheets));
    if (b.op === "player")
      return reply(room.party?.sheets[index] ?? room.sheets[index]);
    if (b.op === "playerGame")
      return reply(room.party ? playerView(room.party, index) : null);
    if (b.op === "hostGame") {
      if (!room.party) throw new ApiError("Partita non avviata", 409);
      return reply(viewOf(room.party, index));
    }
    const signature = await fingerprint(
      b.requestId,
      index,
      b.op,
      b.op === "startGame" ? [b.session, b.notes] : b.command,
      b.revision,
    );
    if (signature && room.party?.lastRequest === signature)
      return reply(viewOf(room.party, index));
    let next: PartyState;
    if (b.op === "startGame") {
      if (room.party) throw new ApiError("Partita già avviata", 409);
      const sheets = room.sheets.map(validateSheet);
      const initial = initialSession(b.session, sheets);
      if (!initial.memory && b.notes)
        initial.memory = await seal(
          { plot: requireText(b.notes, 20000), recap: "" },
          initial.campaign.title,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        );
      next = createParty(initial, sheets);
    } else {
      if (!room.party) throw new ApiError("Partita non avviata", 409);
      if (
        !Number.isSafeInteger(b.revision) ||
        b.revision !== room.party.revision
      )
        throw new ApiError("Tavolo aggiornato. Riprova.", 409);
      if (!b.command || typeof b.command !== "object")
        throw new ApiError("Comando non valido");
      next = isHost
        ? hostCommand(room.party, b.revision, b.command, secureRandom)
        : playerCommand(room.party, index, b.revision, b.command, secureRandom);
    }
    // Leave space for UTF-8 logs, equipment and encrypted recap inside the database cap.
    const bytes = new TextEncoder();
    while (
      next.session.log.length > 20 &&
      bytes.encode(JSON.stringify(next)).length > 350000
    )
      next.session.log.splice(-10);
    if (
      !(await rpc<boolean>("dd_room_commit", {
        ...auth,
        p_version: room.version,
        p_party: { ...next, lastRequest: signature },
      }))
    ) {
      if (signature) {
        const latest = await rpc<Room>("dd_room_read", auth);
        if (latest.party?.lastRequest === signature)
          return reply(viewOf(latest.party, index));
      }
      throw new ApiError("Tavolo aggiornato. Riprova.", 409);
    }
    return reply(viewOf(next, index));
  } catch (e) {
    if (
      e instanceof DOMException &&
      ["TimeoutError", "AbortError"].includes(e.name)
    )
      return reply({ error: "Il servizio non ha risposto in tempo." }, 504);
    return reply(
      {
        error:
          e instanceof ApiError
            ? e.message
            : e instanceof Error &&
                !(e instanceof SyntaxError) &&
                !(e instanceof TypeError)
              ? e.message
              : "Richiesta non valida",
      },
      e instanceof ApiError ? e.status : 400,
    );
  }
}
Deno.serve(handle);
