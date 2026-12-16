import { start, type Session } from "./game.ts";
import {
  validateSettings,
  type CampaignSettings,
  type GeneratedCampaign,
} from "./campaignGenerator.ts";

import type { HostAccess } from "./lobby.ts";
import type { HostView } from "./party.ts";

export const defaultSettings = (): CampaignSettings => ({
  rules: "simplified",
  assistance: "tutorial",
  duration: "one-shot",
  hours: 3,
  narration: "text",
  dice: "digital",
  players: ["Giocatore 1", "Giocatore 2", "Giocatore 3", "Giocatore 4"],
  theme: "",
});
export type Table = {
  clock?: import("./timing.ts").Clock;
  settings: CampaignSettings;
  session?: Session;
  paused?: boolean;
  opening?: string;
  party?: HostAccess;
  revision?: number;
  health?: number[];
  dead?: boolean[];
  maxHealth?: number[];
  rested?: boolean;
  combat?: HostView["combat"];
  dmWork?: HostView["dmWork"];
  pendingCheck?: HostView["pendingCheck"];
};
export function resizePlayers(
  settings: CampaignSettings,
  count: number,
): CampaignSettings {
  if (!Number.isInteger(count) || count < 1 || count > 12)
    throw Error("Numero di giocatori non valido");
  return {
    ...settings,
    players: Array.from(
      { length: count },
      (_, i) => settings.players[i] ?? "Giocatore " + (i + 1),
    ),
  };
}
export function beginGenerated(generated: GeneratedCampaign): Table {
  const settings = validateSettings(generated.settings);
  const session = start({ ...generated.campaign, players: settings.players });
  return {
    settings,
    session: {
      ...session,
      rules: settings.rules,
      duration: settings.duration,
      ...(generated.memory ? { memory: generated.memory } : {}),
      log: [generated.opening, ...session.log],
    },
    opening: generated.opening,
    paused: false,
  };
}
export function syncParty(t: Table, access: HostAccess, view: HostView): Table {
  if (t.party?.id !== access.id || (t.revision ?? -1) > view.revision) return t;
  if (t.revision === view.revision) return t;
  return {
    ...t,
    session: view.session,
    paused: view.paused,
    revision: view.revision,
    pendingCheck: view.pendingCheck,
    dmWork: view.dmWork,
    combat: view.combat,
    health: view.health,
    dead: view.dead,
    maxHealth: view.maxHealth,
    rested: view.rested,
  };
}
function validHost(a: HostAccess | undefined): a is HostAccess {
  return (
    !!a &&
    (a.mode === "local" || a.mode === "remote") &&
    /^[a-f0-9]{12}$/.test(a.id) &&
    /^[a-f0-9]{32}$/.test(a.secret) &&
    Array.isArray(a.invites) &&
    a.invites.length >= 1 &&
    a.invites.length <= 12 &&
    a.invites.every((t) => /^[a-f0-9]{32}$/.test(t))
  );
}
// Only the sealed memory token may survive a reload.
export function restoreTable(raw: string | null): Table {
  const fallback = { settings: defaultSettings() };
  if (!raw) return fallback;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return fallback;
    // Legacy table-v1: preserve an active session, discard the manual campaign draft.
    const session = data.session as Session | undefined;
    if (session) {
      start(session.campaign);
      if (
        (session.xp !== undefined &&
          (!Number.isSafeInteger(session.xp) ||
            session.xp < 0 ||
            session.xp > 355000)) ||
        !Number.isInteger(session.current) ||
        !session.campaign.zones[session.current] ||
        !Number.isInteger(session.turn) ||
        session.turn < 0 ||
        !Array.isArray(session.log) ||
        !session.log.every((x) => typeof x === "string") ||
        typeof session.ended !== "boolean"
      )
        return fallback;
    }
    const settings = data.settings
      ? validateSettings(data.settings)
      : {
          ...defaultSettings(),
          players: session?.campaign.players ?? defaultSettings().players,
        };
    return {
      settings,
      ...(session && data.clock ? { clock: data.clock } : {}),
      session,
      paused: !!data.paused && !!session && !session.ended,
      opening: typeof data.opening === "string" ? data.opening : undefined,
      ...(session &&
      validHost(data.party) &&
      Number.isSafeInteger(data.revision) &&
      data.revision >= 0
        ? {
            party: data.party,
            revision: data.revision,
            pendingCheck: data.pendingCheck,
            dmWork: data.dmWork,
            combat: data.combat,
            health: data.health,
            dead: data.dead,
            maxHealth: data.maxHealth,
            rested: data.rested,
          }
        : {}),
    };
  } catch {
    return fallback;
  }
}
