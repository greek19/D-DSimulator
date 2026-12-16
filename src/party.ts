import { apply, start, type Action, type Session } from "./game.ts";
import {
  startCombat,
  attackCombat,
  castCombat,
  enemyAttack,
  type Combat,
} from "./combat.ts";
import {
  mod,
  profile,
  checkBonus,
  throwDice,
  keep,
  type CheckOptions,
} from "./rules.ts";
import { effect, memoryToken, type Effect } from "./effects.ts";
import { position } from "./atlas.ts";
import type { Sheet } from "./lobby.ts";

export type DMWork = { action: string; outcome?: boolean };
export type PendingCheck = CheckOptions & {
  ability: number;
  dc: number;
  reason: string;
  seat: number;
};
export type RollResult = {
  seat: number;
  sides: number;
  value: number;
  values?: number[];
  bonus: number;
  total: number;
  mode: "digital" | "physical";
  ability: number | null;
  dc?: number;
  success?: boolean;
};
export type PartyState = {
  session: Session;
  sheets: Sheet[];
  paused: boolean;
  revision: number;
  lastRoll?: RollResult;
  pendingCheck?: PendingCheck;
  dmWork?: DMWork;
  combat?: Combat;
  health?: number[];
  maxHealth?: number[];
  rested?: boolean;
  slots?: number[];
};
export type HostView = Omit<PartyState, "sheets" | "slots">;
export type PlayerView = {
  revision: number;
  title: string;
  goal: string;
  zone: string;
  description: string;
  active: string;
  turn: number;
  myTurn: boolean;
  paused: boolean;
  ended: boolean;
  sheet: Sheet;
  log: string[];
  lastRoll?: RollResult;
  pendingCheck?: PendingCheck;
  dmWork?: DMWork;
  combat?: Combat;
  health?: number[];
  maxHealth?: number[];
  rested?: boolean;
  five: boolean;
  slots: number;
  cell: number;
  quests: Session["quests"];
};
export type Story = {
  narration: string;
  check: Omit<PendingCheck, "seat"> | null;
  memory?: string;
  effect?: Effect;
};
export type HostCommand =
  | Action
  | { type: "rest"; kind: "short" | "long" }
  | { type: "startCombat"; enemies: number }
  | { type: "enemyAttack" }
  | { type: "endCombat" }
  | ({ type: "dmResolve" | "publish" } & Story)
  | ({ type: "check"; narration: string } & Omit<PendingCheck, "seat">)
  | { type: "cancelCheck" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "correct"; seat: number; hp: number; reason: string };
export type PlayerCommand =
  | { type: "attack" | "cast"; target: string; physical?: number[] }
  | { type: "intent"; text: string }
  | {
      type: "roll";
      sides: number;
      ability: number | null;
      physical?: number;
      second?: number;
    }
  | { type: "walk"; cell: number }
  | { type: "equipment"; inventory: string; dice: Sheet["dice"] };
const five = (p: PartyState) => p.session.rules === "5e";
const limits = (p: PartyState) => p.sheets.map((s) => profile(s, five(p)).hp);
const magic = (p: PartyState) =>
  p.slots ?? p.sheets.map((s) => profile(s, five(p)).slots);
const note = (s: Session, text: string) => apply(s, { type: "note", text });
function checked(v: unknown, max: number) {
  if (typeof v !== "string" || !v.trim() || v.length > max)
    throw Error("Testo non valido");
  return v.trim();
}
export function createParty(session: Session, sheets: Sheet[]): PartyState {
  start(session.campaign);
  if (
    session.ended ||
    session.turn !== 0 ||
    session.current !== 0 ||
    sheets.length !== session.campaign.players.length ||
    !sheets.every(
      (s, i) => s.ready && s.characterName === session.campaign.players[i],
    )
  )
    throw Error("I personaggi pronti non corrispondono alla campagna");
  const p = {
    session: structuredClone(session),
    sheets: structuredClone(sheets),
    paused: false,
    revision: 0,
  };
  return { ...p, health: limits(p), maxHealth: limits(p), slots: magic(p) };
}
export function hostView(p: PartyState): HostView {
  const { sheets: _, slots: __, ...view } = p;
  return structuredClone(view);
}
export function playerView(p: PartyState, seat: number): PlayerView {
  if (!p.sheets[seat]) throw Error("Posto non valido");
  const s = p.session,
    z = s.campaign.zones[s.current],
    activeSeat = s.turn % p.sheets.length;
  return structuredClone({
    revision: p.revision,
    title: s.campaign.title,
    goal: s.campaign.goal,
    zone: z.name,
    description: z.description,
    active: s.campaign.players[activeSeat],
    turn: s.turn,
    myTurn: seat === activeSeat,
    paused: p.paused,
    ended: s.ended,
    sheet: p.sheets[seat],
    log: s.log.slice(0, 20),
    lastRoll: p.lastRoll,
    pendingCheck: p.pendingCheck,
    dmWork: p.dmWork,
    combat: p.combat,
    health: p.health ?? limits(p),
    maxHealth: p.maxHealth ?? limits(p),
    rested: p.rested,
    five: five(p),
    slots: magic(p)[seat],
    cell: position(s, seat),
    quests: s.quests,
  });
}
function checkRevision(p: PartyState, expected: number) {
  if (expected !== p.revision)
    throw Error("Il tavolo è cambiato. Attendi l’aggiornamento e riprova.");
  if (p.session.ended) throw Error("Sessione conclusa");
}
function update(p: PartyState, patch: Partial<PartyState>): PartyState {
  return { ...p, ...patch, revision: p.revision + 1 };
}
function resolveCombat(p: PartyState, c: Combat, close = false) {
  const health = limits(p).map(
    (max, i) => c.fighters.find((f) => f.seat === i)?.hp ?? max,
  );
  const msg = close
    ? "Fine incontro · " +
      { active: "ritirata", victory: "vittoria", defeat: "sconfitta" }[c.status]
    : c.log[0];
  return update(p, {
    combat: close ? undefined : c,
    health,
    session: note(p.session, msg),
  });
}
function story(
  p: PartyState,
  a: Story,
  advance: boolean,
  random: () => number,
) {
  if (p.combat || p.pendingCheck || (advance && !p.dmWork))
    throw Error("Nessuna azione AI valida");
  const narration = checked(a.narration, 650),
    seat = p.session.turn % p.sheets.length;
  let session =
    a.memory !== undefined
      ? { ...p.session, memory: memoryToken(a.memory) }
      : p.session;
  const e = effect(a.effect);
  if (a.check !== null) {
    if (p.dmWork?.outcome !== undefined || e)
      throw Error("Esito già determinato");
    const { ability, dc, reason, mode, skill, save } = a.check;
    checkBonus(p.sheets[seat], five(p), ability, { mode, skill, save });
    if (!Number.isInteger(dc) || dc < 5 || dc > 30)
      throw Error("CD non valida");
    const pendingCheck = {
      ability,
      dc,
      reason: checked(reason, 150),
      seat,
      mode,
      skill,
      save,
    };
    return update(p, {
      pendingCheck,
      dmWork: undefined,
      session: note(
        session,
        "DM · " +
          narration +
          " · Prova " +
          (skill ?? ["FOR", "DES", "COS", "INT", "SAG", "CAR"][ability]) +
          " CD " +
          dc +
          " — " +
          reason,
      ),
    });
  }
  session = note(session, "DM · " + narration);
  let sheets = p.sheets,
    combat: Combat | undefined;
  if (e)
    switch (e.kind) {
      case "quest":
        session = apply(session, { type: "quest", text: e.value });
        break;
      case "complete":
        if (session.quests?.[Number(e.value)]?.done)
          throw Error("Missione già completata");
        session = apply(session, { type: "toggle", index: Number(e.value) });
        break;
      case "travel":
        session = apply(session, { type: "move", id: Number(e.value) });
        break;
      case "item": {
        const inventory = [p.sheets[seat].inventory, e.value]
          .filter(Boolean)
          .join("\n");
        if (inventory.length > 1000) throw Error("Inventario pieno");
        sheets = p.sheets.map((s, i) => (seat === i ? { ...s, inventory } : s));
        session = note(
          session,
          sheets[seat].characterName + " riceve un oggetto",
        );
        break;
      }
      case "encounter":
        combat = startCombat(
          sheets,
          Number(e.value),
          random,
          p.health,
          five(p),
        );
        session = note(session, "Inizia il combattimento");
        break;
    }
  return update(p, {
    session: advance && !combat ? apply(session, { type: "next" }) : session,
    sheets,
    combat,
    dmWork: undefined,
  });
}
export function hostCommand(
  p: PartyState,
  expected: number,
  a: HostCommand,
  random = Math.random,
): PartyState {
  checkRevision(p, expected);
  if (a.type === "pause") {
    if (p.paused) throw Error("Sessione già in pausa");
    return update(p, { paused: true });
  }
  if (a.type === "resume") {
    if (!p.paused) throw Error("Sessione non in pausa");
    return update(p, { paused: false });
  }
  if (p.paused) throw Error("Sessione in pausa");
  if (a.type === "checkpoint")
    return update(p, { paused: true, session: apply(p.session, a) });
  if (a.type === "correct") {
    const max = limits(p);
    if (
      !Number.isInteger(a.seat) ||
      !max[a.seat] ||
      !Number.isInteger(a.hp) ||
      a.hp < 0 ||
      a.hp > max[a.seat] ||
      p.combat
    )
      throw Error("Correzione PF non valida. Chiudi prima l’incontro.");
    return update(p, {
      health: (p.health ?? max).map((n, i) => (i === a.seat ? a.hp : n)),
      session: note(
        p.session,
        "Rettifica · " +
          p.sheets[a.seat].characterName +
          " · " +
          a.hp +
          " PF · " +
          checked(a.reason, 120),
      ),
    });
  }
  if (a.type === "rest") {
    if (
      p.combat ||
      p.pendingCheck ||
      p.dmWork ||
      !["short", "long"].includes(a.kind)
    )
      throw Error("Riposo non disponibile");
    if (a.kind === "short" && p.rested)
      throw Error("Riposo breve già utilizzato");
    const max = limits(p),
      long = a.kind === "long";
    const health = max.map((n, i) => {
      if (long) return n;
      const stats = profile(p.sheets[i], five(p)),
        gain = five(p)
          ? Math.max(
              0,
              throwDice([stats.hd], undefined, false, random)[0] +
                mod(stats.scores[2]),
            )
          : Math.ceil(n / 2);
      return Math.min(n, (p.health?.[i] ?? n) + gain);
    });
    return update(p, {
      health,
      maxHealth: max,
      slots: long ? p.sheets.map((s) => profile(s, five(p)).slots) : magic(p),
      rested: !long,
      session: note(
        p.session,
        long
          ? "Riposo lungo · PF e slot recuperati"
          : "Riposo breve · PF " + health.join(", "),
      ),
    });
  }
  if (a.type === "startCombat") {
    if (p.combat || p.pendingCheck || p.dmWork)
      throw Error("Risolvi prima gli eventi in corso");
    return update(p, {
      combat: startCombat(p.sheets, a.enemies, random, p.health, five(p)),
      session: note(p.session, "Inizia il combattimento"),
    });
  }
  if (a.type === "endCombat" || a.type === "enemyAttack") {
    if (!p.combat) throw Error("Nessun combattimento");
    return a.type === "endCombat"
      ? resolveCombat(p, p.combat, true)
      : resolveCombat(p, enemyAttack(p.combat, random));
  }
  if (a.type === "cancelCheck") {
    if (!p.pendingCheck) throw Error("Nessuna prova");
    return update(p, {
      pendingCheck: undefined,
      session: note(p.session, "Prova annullata dal tavolo"),
    });
  }
  if (a.type === "dmResolve" || a.type === "publish")
    return story(p, a, a.type === "dmResolve", random);
  if (a.type === "check")
    return story(p, { narration: a.narration, check: a }, false, random);
  if (
    (p.combat || p.pendingCheck) &&
    ["move", "next", "roll", "step", "link"].includes(a.type)
  )
    throw Error("Risolvi prima la prova o il combattimento");
  if (
    ![
      "move",
      "next",
      "end",
      "note",
      "roll",
      "step",
      "quest",
      "toggle",
      "link",
    ].includes(a.type)
  )
    throw Error("Comando host non valido");
  return update(p, {
    session: apply(p.session, a as Action),
    ...(["next", "move", "end"].includes(a.type) ? { dmWork: undefined } : {}),
  });
}
export function playerCommand(
  p: PartyState,
  seat: number,
  expected: number,
  a: PlayerCommand,
  random = Math.random,
): PartyState {
  checkRevision(p, expected);
  if (p.paused) throw Error("Sessione in pausa");
  const sheet = p.sheets[seat];
  if (!Number.isInteger(seat) || !sheet) throw Error("Posto non valido");
  if (a.type === "equipment") {
    if (
      p.combat ||
      p.pendingCheck ||
      p.dmWork ||
      typeof a.inventory !== "string" ||
      a.inventory.length > 1000 ||
      !["digital", "physical"].includes(a.dice)
    )
      throw Error("Scheda non modificabile durante una prova o un incontro");
    return update(p, {
      sheets: p.sheets.map((s, i) =>
        seat === i ? { ...s, inventory: a.inventory.trim(), dice: a.dice } : s,
      ),
    });
  }
  if (p.combat) {
    const actor = p.combat.fighters[p.combat.index];
    if (actor.seat !== seat) throw Error("Non è il tuo turno di combattimento");
    if (a.type === "attack")
      return resolveCombat(
        p,
        attackCombat(
          p.combat,
          actor.id,
          a.target,
          random,
          sheet.dice === "physical",
          a.physical,
        ),
      );
    if (a.type === "cast") {
      const slots = magic(p);
      if (!slots[seat]) throw Error("Slot esauriti");
      const c = castCombat(
        p.combat,
        sheet,
        a.target,
        five(p),
        a.physical,
        random,
      );
      return {
        ...resolveCombat(p, c),
        slots: slots.map((n, i) => (i === seat ? n - 1 : n)),
      };
    }
    throw Error("Combattimento in corso");
  }
  if (seat !== p.session.turn % p.sheets.length)
    throw Error("Non è il tuo turno");
  const pending = p.pendingCheck;
  if (
    pending &&
    (a.type !== "roll" ||
      a.sides !== 20 ||
      a.ability !== pending.ability ||
      seat !== pending.seat)
  )
    throw Error("Completa la prova richiesta");
  if (a.type === "walk" && !p.dmWork)
    return update(p, {
      session: apply(p.session, { type: "step", seat, cell: a.cell }),
    });
  if (a.type === "intent") {
    if (p.dmWork) throw Error("Il master sta già valutando un’azione");
    const action = sheet.characterName + " vuole: " + checked(a.text, 500);
    return update(p, { dmWork: { action }, session: note(p.session, action) });
  }
  if (a.type !== "roll" || ![4, 6, 8, 10, 12, 20].includes(a.sides))
    throw Error("Tiro non valido");
  const mode = sheet.dice,
    twice = pending?.mode && pending.mode !== "normale";
  const dice = twice ? [a.sides, a.sides] : [a.sides];
  const values = throwDice(
    dice,
    a.physical === undefined && a.second === undefined
      ? undefined
      : a.second === undefined
        ? [a.physical]
        : [a.physical, a.second],
    mode === "physical",
    random,
  );
  const value = keep(values, pending?.mode);
  const bonus =
    a.ability === null ? 0 : checkBonus(sheet, five(p), a.ability, pending);
  const lastRoll: RollResult = {
    seat,
    sides: a.sides,
    value,
    values,
    bonus,
    total: value + bonus,
    mode,
    ability: a.ability,
    ...(pending
      ? { dc: pending.dc, success: value + bonus >= pending.dc }
      : {}),
  };
  let session = apply(p.session, {
    type: "roll",
    sides: a.sides,
    n: value,
    bonus,
    dc: pending?.dc ?? null,
  });
  if (twice)
    session = {
      ...session,
      log: [
        pending.mode + " (" + values.join(", ") + ") · " + session.log[0],
        ...session.log.slice(1),
      ],
    };
  return update(p, {
    session,
    lastRoll,
    pendingCheck: undefined,
    ...(pending
      ? {
          dmWork: {
            action:
              pending.reason +
              " · " +
              sheet.characterName +
              " ha ottenuto " +
              lastRoll.total +
              " contro CD " +
              pending.dc,
            outcome: lastRoll.success,
          },
        }
      : {}),
  });
}
