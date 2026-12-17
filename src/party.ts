import { savingFocus, beginFocus, endOrSave, canBlur } from "./focus.ts";
import { march } from "./arena.ts";
import { groupAction, type GroupCommand } from "./groupMagic.ts";
import { roster, type Opponent } from "./encounters.ts";
import {
  canSmite,
  followOptions,
  type Follow,
  feature,
  rageBonus,
  sneakDice,
} from "./features.ts";
import {
  basicGear,
  carried,
  checkPack,
  usesArrows,
  equipment,
  type Gear,
  type Pack,
} from "./gear.ts";
import {
  worldTime,
  restWait,
  apply,
  start,
  type Action,
  type Session,
} from "./game.ts";
import {
  startCombat,
  adjustCombat,
  type ChangeHP,
  initiativeCombat,
  restoreInCombat,
  spendAction,
  passCombat,
  aidCombat,
  attackCombat,
  castCombat,
  castTrick,
  enemyAttack,
  type Combat,
} from "./combat.ts";
import {
  mod,
  profile,
  checkBonus,
  throwDice,
  keep,
  reliable,
  type CheckOptions,
} from "./rules.ts";
import { effect, memoryToken, type Effect } from "./effects.ts";
import { levelOf, thresholds, refillOnLevel } from "./progression.ts";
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
  effective?: number;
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
  dead?: boolean[];
  maxHealth?: number[];
  rested?: boolean;
  slots?: number[];
  pools?: number[][];
  spent?: number[];
};
export type HostView = Omit<PartyState, "sheets" | "slots" | "pools" | "spent">;
export type PlayerView = {
  revision: number;
  title: string;
  goal: string;
  zone: string;
  description: string;
  active: string;
  names?: string[];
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
  dead?: boolean[];
  maxHealth?: number[];
  rested?: boolean;
  five: boolean;
  slots: number;
  ranks?: number[];
  xp?: number;
  worldMinutes?: number;
  diceLeft?: number;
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
  | { type: "award"; amount: number; reason: string }
  | { type: "elapse"; minutes: number; reason: string }
  | { type: "rest"; kind: "short" | "long" }
  | {
      type: "startCombat";
      enemies: number;
      opponents?: Opponent[];
      collect?: boolean;
      tactical?: boolean;
    }
  | ({ type: "adjust"; reason: string } & ChangeHP)
  | { type: "completeInitiative" }
  | { type: "enemyAttack"; target?: string }
  | { type: "endCombat" }
  | ({ type: "dmResolve" | "publish" } & Story)
  | ({ type: "check"; narration: string } & Omit<PendingCheck, "seat">)
  | { type: "cancelCheck" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "correct"; seat: number; hp: number; reason: string };
export type PlayerCommand =
  | { type: "march"; cell: number }
  | GroupCommand
  | { type: "pass" | "dodge" }
  | { type: "initiative"; physical?: number }
  | {
      type: "attack" | "cast";
      target: string;
      physical?: number[];
      rank?: number;
      sneak?: boolean;
      follow?: Follow;
      smite?: number;
    }
  | {
      type: "feature";
      amount?: number;
      target?: number;
      physical?: number[];
      ranks?: number[];
      detail?: string;
    }
  | {
      type: "useSlot";
      rank: number;
      name: string;
      rounds?: number;
      blur?: boolean;
    }
  | { type: "focusSave" | "focusStop"; physical?: number }
  | { type: "cantrip"; target: string; physical?: number[] }
  | { type: "deathSave"; physical?: number[] }
  | { type: "stabilize"; target: string; physical?: number[] }
  | { type: "improve"; pair: [number, number] }
  | { type: "intent"; text: string }
  | {
      type: "roll";
      sides: number;
      ability: number | null;
      physical?: number;
      second?: number;
    }
  | { type: "walk"; cell: number }
  | {
      type: "equipment";
      pack?: Pack;
      gear?: Gear;
      inventory: string;
      dice: Sheet["dice"];
    };
const five = (p: PartyState) => p.session.rules === "5e";
const level = (p: PartyState) => (five(p) ? levelOf(p.session.xp) : 1);
const stats = (p: PartyState, s: Sheet) => profile(s, five(p), level(p));
const limits = (p: PartyState) => p.sheets.map((s) => stats(p, s).hp);
const spent = (p: PartyState) =>
  p.spent ?? p.sheets.map(() => Number(!!p.rested));
function pools(p: PartyState) {
  // Before ranks existed, all slots had first rank.
  return (
    p.pools ??
    p.sheets.map((s, i) =>
      p.slots?.[i]
        ? [p.slots[i]]
        : p.slots?.[i] === 0
          ? stats(p, s).ranks.map(() => 0)
          : stats(p, s).ranks,
    )
  );
}
const resources = (pools: number[][]) => ({
  pools,
  slots: pools.map((xs) => xs.reduce((a, b) => a + b, 0)),
});
function grow(p: PartyState, session: Session, sheets = p.sheets) {
  const next = { ...p, session, sheets };
  const maxHealth = limits(next),
    before = p.maxHealth ?? limits(p);
  const health = maxHealth.map((max, i) => {
    const hp = p.health?.[i] ?? before[i];
    return hp === 0 ? 0 : Math.min(max, hp + max - before[i]);
  });
  const ranks = pools(p).map((xs, i) =>
    refillOnLevel(sheets[i].className, xs, level(p), level(next)),
  );
  return update(p, { sheets, session, health, maxHealth, ...resources(ranks) });
}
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
    sheets: structuredClone(
      sheets.map(
        ({
          boosts: _,
          gear: _gear,
          pack: _pack,
          surges: _surges,
          abilityUses: _a,
          recoveryReady: _r,
          ...s
        }) => s,
      ),
    ),
    paused: false,
    revision: 0,
  };
  delete p.session.xp;
  delete p.session.worldMinutes;
  delete p.session.lastLongRest;
  return {
    ...p,
    health: limits(p),
    maxHealth: limits(p),
    ...resources(pools(p)),
  };
}
export function hostView(p: PartyState): HostView {
  const { sheets: _, slots: __, pools: _r, spent: _d, ...view } = p;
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
    names: s.campaign.players,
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
    dead: p.dead,
    maxHealth: p.maxHealth ?? limits(p),
    rested: p.rested,
    five: five(p),
    slots: pools(p)[seat].reduce((a, b) => a + b, 0),
    ranks: pools(p)[seat],
    xp: p.session.xp ?? 0,
    worldMinutes: p.session.worldMinutes,
    diceLeft: level(p) - spent(p)[seat],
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
  if (close && c.fighters.some((f) => f.dying))
    throw Error(
      "Risolvi le salvezze contro morte prima di chiudere lo scontro",
    );
  const msg = close
    ? "Fine incontro · " +
      { active: "ritirata", victory: "vittoria", defeat: "sconfitta" }[c.status]
    : c.log[0];
  return update(p, {
    combat: close ? undefined : c,
    dead: p.sheets.map((_, i) => !!c.fighters.find((f) => f.seat === i)?.dead),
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
    if (p.dead?.[seat]) throw Error("Cambia personaggio prima della prova");
    if (p.dmWork?.outcome !== undefined || e)
      throw Error("Esito già determinato");
    const { ability, dc, reason, mode, skill, save } = a.check;
    checkBonus(
      p.sheets[seat],
      five(p),
      ability,
      { mode, skill, save },
      level(p),
    );
    if (!Number.isInteger(dc) || dc < 5 || dc > 30)
      throw Error("CD non valida");
    const noisy =
      five(p) && skill === "Furtività" && stats(p, p.sheets[seat]).gear?.noisy;
    const pendingCheck = {
      ability,
      dc,
      reason: checked(reason, 150),
      seat,
      mode: noisy ? (mode === "vantaggio" ? "normale" : "svantaggio") : mode,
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
          undefined,
          level(p),
          p.dead,
          level(p) > 1 ? roster(Number(e.value), level(p), true) : undefined,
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
  if (
    savingFocus(p.combat) &&
    ["enemyAttack", "adjust", "endCombat"].includes(a.type)
  )
    throw Error("Risolvi prima la concentrazione dalla scheda.");
  if (a.type === "award") {
    if (
      !five(p) ||
      p.combat ||
      p.pendingCheck ||
      p.dmWork ||
      !Number.isSafeInteger(a.amount) ||
      a.amount <= 0 ||
      a.amount > thresholds[19]
    )
      throw Error("Avanzamento non disponibile");
    const xp = Math.min(thresholds[19], (p.session.xp ?? 0) + a.amount);
    if (p.session.xp === xp) throw Error("Livello massimo già raggiunto");
    const message =
      "Gruppo · " +
      xp +
      " PE · livello " +
      levelOf(xp) +
      " · " +
      checked(a.reason, 120);
    return grow(p, note({ ...p.session, xp }, message));
  }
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
      dead: p.dead?.map((dead, i) => (i === a.seat && a.hp > 0 ? false : dead)),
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
  if (a.type === "elapse") {
    if (
      !five(p) ||
      p.combat ||
      p.pendingCheck ||
      p.dmWork ||
      !Number.isSafeInteger(a.minutes) ||
      a.minutes < 1 ||
      a.minutes > 10080
    )
      throw Error("Avanza da un minuto a sette giorni tra due scene.");
    const worldMinutes = (p.session.worldMinutes ?? 0) + a.minutes;
    return update(p, {
      session: note(
        { ...p.session, worldMinutes },
        worldTime(worldMinutes) +
          " · +" +
          a.minutes +
          " min · " +
          checked(a.reason, 100),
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
    if (!five(p) && a.kind === "short" && p.rested)
      throw Error("Riposo breve già utilizzato");
    const max = limits(p),
      long = a.kind === "long",
      used = spent(p).slice(),
      lvl = level(p);
    if (five(p) && long && restWait(p.session) > 0)
      throw Error("Non puoi ancora iniziare un altro riposo lungo.");
    const worldMinutes = (p.session.worldMinutes ?? 0) + (long ? 480 : 60);
    const after = five(p)
      ? {
          ...p.session,
          worldMinutes,
          ...(long ? { lastLongRest: worldMinutes } : {}),
        }
      : p.session;
    const health = max.map((n, i) => {
      const hp = p.health?.[i] ?? n;
      if (p.dead?.[i]) return 0;
      if (long) {
        used[i] = Math.max(0, used[i] - Math.max(1, Math.floor(lvl / 2)));
        return n;
      }
      if (!five(p)) return Math.min(n, hp + Math.ceil(n / 2));
      if (hp === n || used[i] >= lvl) return hp;
      const st = stats(p, p.sheets[i]);
      used[i]++;
      return Math.min(
        n,
        hp +
          Math.max(
            0,
            throwDice([st.hd], undefined, false, random)[0] + mod(st.scores[2]),
          ),
      );
    });
    const refill = pools(p).map((xs, i) =>
      long || p.sheets[i].className === "Warlock"
        ? stats(p, p.sheets[i]).ranks
        : xs,
    );
    return update(p, {
      health,
      maxHealth: max,
      ...resources(refill),
      spent: used,
      sheets: five(p)
        ? p.sheets.map((s) => {
            const f = feature(s, lvl);
            if (!f) return s;
            const abilityUses = long || f.short ? 0 : (s.abilityUses ?? 0);
            return {
              ...s,
              abilityUses,
              ...(s.className === "Guerriero" ? { surges: 0 } : {}),
              recoveryReady: !long && f.id === "recovery" && !abilityUses,
            };
          })
        : p.sheets,
      rested: !long && !five(p),
      session: note(
        after,
        (long
          ? "Riposo lungo · PF e slot recuperati"
          : "Riposo breve · PF " + health.join(", ")) +
          (five(p) ? " · " + worldTime(worldMinutes) : ""),
      ),
    });
  }
  if (a.type === "startCombat") {
    if (p.combat || p.pendingCheck || p.dmWork)
      throw Error("Risolvi prima gli eventi in corso");
    return update(p, {
      combat: startCombat(
        p.sheets,
        a.enemies,
        random,
        p.health,
        five(p),
        undefined,
        level(p),
        p.dead,
        a.opponents,
        a.collect,
        a.tactical,
      ),
      session: note(
        p.session,
        a.collect
          ? "Iniziativa · tirate dalle schede in ordine di posto"
          : "Inizia il combattimento",
      ),
    });
  }
  if (a.type === "adjust") {
    if (!p.combat) throw Error("Nessun combattimento in corso.");
    return resolveCombat(p, adjustCombat(p.combat, a, checked(a.reason, 120)));
  }
  if (a.type === "completeInitiative") {
    if (!p.combat) throw Error("Nessun combattimento");
    return resolveCombat(p, initiativeCombat(p.combat, null, random));
  }
  if (a.type === "endCombat" || a.type === "enemyAttack") {
    if (!p.combat) throw Error("Nessun combattimento");
    return a.type === "endCombat"
      ? resolveCombat(p, p.combat, true)
      : resolveCombat(p, enemyAttack(p.combat, random, a.target));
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
function usePower(
  p: PartyState,
  seat: number,
  a: Extract<PlayerCommand, { type: "feature" | "useSlot" }>,
  random: () => number,
) {
  const sheet = p.sheets[seat],
    lv = level(p),
    f = feature(sheet, lv),
    c = p.combat,
    actor = c?.fighters[c.index];
  const hp = p.health ?? limits(p);
  const isTurn = c
    ? actor?.seat === seat && c.status === "active"
    : p.session.turn % p.sheets.length === seat;
  if (
    !five(p) ||
    !hp[seat] ||
    p.pendingCheck ||
    p.dmWork ||
    (!isTurn && !(f?.id === "recovery" && a.type === "feature" && !c))
  )
    throw Error("Azione non disponibile");
  if (a.type === "useSlot") {
    const poolsBefore = pools(p);
    if (
      !Number.isInteger(a.rank) ||
      a.rank < 1 ||
      a.rank > 9 ||
      !poolsBefore[seat][a.rank - 1]
    )
      throw Error("Slot esauriti");
    const blur = a.blur === true;
    if (blur && (!canBlur(sheet) || a.rank < 2 || a.rounds !== undefined))
      throw Error("Sfocatura non disponibile");
    const duration = blur ? 10 : a.rounds;
    const spell = blur ? "Sfocatura" : checked(a.name, 80);
    if (duration !== undefined && !c)
      throw Error("La concentrazione richiede un incontro");
    const msg =
      sheet.characterName +
      " · " +
      spell +
      " · slot " +
      a.rank +
      "°" +
      (duration !== undefined
        ? " · concentrazione " + duration + " round"
        : "") +
      (blur
        ? " · svantaggio agli attacchi contro di te"
        : " · effetto al master");
    const next = c
      ? resolveCombat(
          p,
          spendAction(
            duration === undefined ? c : beginFocus(c, spell, duration, blur),
            msg,
          ),
        )
      : update(p, { session: note(p.session, msg) });
    return {
      ...next,
      ...resources(
        poolsBefore.map((xs, i) =>
          i === seat ? xs.map((n, j) => (j === a.rank - 1 ? n - 1 : n)) : xs,
        ),
      ),
    };
  }
  if (!f) throw Error("Capacità non disponibile");
  const cost = f.id === "hands" || f.id === "record" ? (a.amount ?? 1) : 1;
  if (
    !Number.isSafeInteger(cost) ||
    cost < 1 ||
    cost > 100 ||
    (sheet.abilityUses ?? 0) + cost > f.max
  )
    throw Error("Risorsa di classe insufficiente");
  if (a.physical !== undefined && f.id !== "wind")
    throw Error("Dadi non previsti");
  const changed = p.sheets.map((s, i) =>
    i !== seat
      ? s
      : {
          ...s,
          abilityUses: (s.abilityUses ?? 0) + cost,
          recoveryReady: false,
        },
  );
  const name = sheet.characterName + " · " + f.name;
  if (f.id === "record") {
    const msg = name + " × " + cost + " · " + checked(a.detail, 100);
    return update(p, { sheets: changed, session: note(p.session, msg) });
  }
  if (f.id === "rage") {
    const gear = stats(p, sheet).gear;
    if (!c || !actor || actor.rage || gear?.heavy)
      throw Error("Ira non disponibile");
    const rage = {
      until: c.round + 10,
      damage: gear?.strength ? rageBonus(lv) : 0,
    };
    return update(p, {
      sheets: changed,
      session: note(p.session, name),
      combat: {
        ...c,
        fighters: c.fighters.map((f) => (f.seat === seat ? { ...f, rage } : f)),
      },
    });
  }
  if (f.id === "recovery") {
    if (
      c ||
      !sheet.recoveryReady ||
      !Array.isArray(a.ranks) ||
      !a.ranks.length ||
      a.ranks.length > 10
    )
      throw Error("Serve un riposo breve");
    const before = pools(p),
      after = [...before[seat]],
      max = stats(p, sheet).ranks;
    let budget = Math.ceil(lv / 2);
    for (const rank of a.ranks) {
      if (
        !Number.isInteger(rank) ||
        rank < 1 ||
        rank > 5 ||
        !max[rank - 1] ||
        budget < rank ||
        after[rank - 1] >= max[rank - 1]
      )
        throw Error("Recupero non valido");
      budget -= rank;
      after[rank - 1]++;
    }
    return update(p, {
      sheets: changed,
      session: note(p.session, name + " · " + a.ranks.join(" + ")),
      ...resources(before.map((xs, i) => (i === seat ? after : xs))),
    });
  }
  const target = f.id === "hands" ? a.target : seat;
  if (
    target === undefined ||
    !Number.isInteger(target) ||
    target < 0 ||
    target >= hp.length ||
    p.dead?.[target]
  )
    throw Error("Bersaglio non valido");
  const deficit = (p.maxHealth ?? limits(p))[target] - hp[target];
  if (!deficit || (f.id === "hands" && cost > deficit))
    throw Error("Controlla i PF mancanti");
  const die =
    f.id === "wind"
      ? throwDice([10], a.physical, sheet.dice === "physical", random)[0]
      : undefined;
  const gain = die ? Math.min(deficit, die + lv) : cost;
  const msg =
    name +
    " → " +
    p.sheets[target].characterName +
    " +" +
    gain +
    " PF" +
    (die ? " (d10 " + die + " + " + lv + ")" : "");
  if (c)
    return {
      ...resolveCombat(
        p,
        restoreInCombat(c, target, gain, msg, f.id === "wind", die),
      ),
      sheets: changed,
    };
  return update(p, {
    sheets: changed,
    health: hp.map((n, i) => (i === target ? n + gain : n)),
    session: note(p.session, msg),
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
  if (p.dead?.[seat])
    throw Error("Il personaggio è morto. Serve una decisione del master.");
  if (p.combat?.waiting) {
    if (a.type !== "initiative" || p.combat.waiting[0] !== seat)
      throw Error("Attendi il turno per l’iniziativa");
    return resolveCombat(
      p,
      initiativeCombat(
        p.combat,
        seat,
        random,
        sheet.dice === "physical",
        a.physical,
      ),
    );
  }
  const required = savingFocus(p.combat);
  if (
    required &&
    (!(a.type === "focusStop" || a.type === "focusSave") ||
      required.seat !== seat)
  )
    throw Error("Attendi il tiro di concentrazione.");
  if ((a.type === "focusStop" || a.type === "focusSave") && p.combat && five(p))
    return resolveCombat(
      p,
      endOrSave(
        p.combat,
        seat,
        sheet,
        level(p),
        a.type === "focusStop",
        a.physical,
        random,
      ),
    );
  if (a.type === "feature" || a.type === "useSlot")
    return usePower(p, seat, a, random);
  if (a.type === "improve") {
    const st = stats(p, sheet);
    if (
      !five(p) ||
      st.improvements < 1 ||
      p.combat ||
      p.pendingCheck ||
      p.dmWork ||
      !Array.isArray(a.pair) ||
      a.pair.length !== 2
    )
      throw Error("Aumento non disponibile");
    const next = st.scores.slice();
    for (const i of a.pair)
      if (!Number.isInteger(i) || i < 0 || i > 5 || ++next[i] > 20)
        throw Error("Punteggio massimo 20");
    const sheets = p.sheets.map((s, i) =>
      i === seat ? { ...s, boosts: [...(s.boosts ?? []), ...a.pair] } : s,
    );
    return grow(
      p,
      note(p.session, sheet.characterName + " migliora le caratteristiche"),
      sheets,
    );
  }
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
    let gear = sheet.gear;
    if (a.gear !== undefined) {
      if (!five(p)) throw Error("Equipaggiamento disponibile in 5e");
      const item = equipment(sheet, a.gear);
      gear = {
        weapon: item.weapon.id,
        armor: item.armor.id,
        shield: item.shield,
      };
    }
    if (!five(p) && a.pack !== undefined)
      throw Error("Inventario avanzato disponibile in 5e");
    const pack = five(p)
      ? checkPack(
          a.pack === undefined ? carried(sheet) : a.pack,
          gear ?? basicGear,
          stats(p, sheet).scores[0],
        )
      : undefined;
    return update(p, {
      sheets: p.sheets.map((s, i) =>
        seat === i
          ? {
              ...s,
              inventory: a.inventory.trim(),
              dice: a.dice,
              ...(gear ? { gear } : {}),
              ...(pack ? { pack } : {}),
            }
          : s,
      ),
    });
  }
  if (p.combat) {
    const actor = p.combat.fighters[p.combat.index];
    if (actor.seat !== seat) throw Error("Non è il tuo turno di combattimento");
    if (a.type === "march")
      return update(p, { combat: march(p.combat, a.cell) });
    if (a.type === "deathSave" || a.type === "stabilize") {
      if (a.type === "stabilize" && typeof a.target !== "string")
        throw Error("Bersaglio non valido");
      return resolveCombat(
        p,
        aidCombat(
          p.combat,
          sheet,
          level(p),
          a.type === "deathSave" ? undefined : a.target,
          a.physical,
          random,
        ),
      );
    }
    if (a.type === "pass" || a.type === "dodge")
      return resolveCombat(p, passCombat(p.combat, a.type === "dodge"));
    if (a.type === "attack") {
      const sneak =
        a.sneak === true && five(p) ? sneakDice(sheet, level(p)) : 0;
      if (a.sneak && !sneak) throw Error("Arma non adatta all’attacco furtivo");
      if (
        a.follow !== undefined &&
        (!five(p) || !followOptions(sheet, level(p)).includes(a.follow))
      )
        throw Error("Tecnica non disponibile");
      const ranks = pools(p);
      if (
        a.smite !== undefined &&
        (!five(p) ||
          !canSmite(sheet) ||
          !Number.isInteger(a.smite) ||
          a.smite < 1 ||
          a.smite > 5 ||
          !ranks[seat][a.smite - 1])
      )
        throw Error("Punizione divina non disponibile");
      const ammo =
        five(p) && usesArrows(sheet.gear?.weapon) ? carried(sheet) : undefined;
      if (ammo && !ammo.arrows)
        throw Error("Frecce esaurite. Scegli un’altra azione.");
      const c = attackCombat(
        p.combat,
        actor.id,
        a.target,
        random,
        sheet.dice === "physical",
        a.physical,
        sneak,
        a.follow,
        a.smite,
      );
      const next = resolveCombat(p, c);
      if (ammo)
        next.sheets = p.sheets.map((s, i) =>
          i === seat ? { ...s, pack: { ...ammo, arrows: ammo.arrows - 1 } } : s,
        );
      const used = c.last?.smite;
      if (used)
        return {
          ...next,
          ...resources(
            ranks.map((xs, i) =>
              i === seat ? xs.map((n, j) => (j === used - 1 ? n - 1 : n)) : xs,
            ),
          ),
        };
      if (a.follow && c.follow && c.follow !== "martial") {
        const cost =
          c.follow === "surge"
            ? { surges: (sheet.surges ?? 0) + 1 }
            : { abilityUses: (sheet.abilityUses ?? 0) + 1 };
        return {
          ...next,
          sheets: next.sheets.map((s, i) =>
            i === seat ? { ...s, ...cost } : s,
          ),
        };
      }
      return next;
    }
    if (a.type === "cantrip" && five(p))
      return resolveCombat(
        p,
        castTrick(p.combat, sheet, level(p), a.target, a.physical, random),
      );
    if (a.type === "preserve" && five(p)) {
      const c = groupAction(p.combat, sheet, level(p), a, random);
      return {
        ...resolveCombat(p, c),
        sheets: p.sheets.map((s, i) =>
          i === seat ? { ...s, abilityUses: (s.abilityUses ?? 0) + 1 } : s,
        ),
      };
    }
    if (a.type === "cast" || (a.type === "area" && five(p))) {
      const ranks = pools(p),
        rank =
          a.rank === undefined
            ? ranks[seat].findIndex((x) => x > 0) + 1
            : a.rank;
      if (
        !Number.isInteger(rank) ||
        rank < 1 ||
        rank > 9 ||
        !ranks[seat][rank - 1]
      )
        throw Error("Slot esauriti");
      const c =
        a.type === "area"
          ? groupAction(p.combat, sheet, level(p), a, random)
          : castCombat(
              p.combat,
              sheet,
              a.target,
              five(p),
              a.physical,
              random,
              rank,
              level(p),
            );
      return {
        ...resolveCombat(p, c),
        ...resources(
          ranks.map((xs, i) =>
            i === seat ? xs.map((n, j) => (j === rank - 1 ? n - 1 : n)) : xs,
          ),
        ),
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
    a.ability === null
      ? 0
      : checkBonus(sheet, five(p), a.ability, pending, level(p));
  const effective = reliable(sheet, five(p), level(p), pending)
    ? Math.max(10, value)
    : value;
  const lastRoll: RollResult = {
    ...(effective !== value ? { effective } : {}),
    seat,
    sides: a.sides,
    value,
    values,
    bonus,
    total: effective + bonus,
    mode,
    ability: a.ability,
    ...(pending
      ? { dc: pending.dc, success: effective + bonus >= pending.dc }
      : {}),
  };
  let session = apply(p.session, {
    type: "roll",
    sides: a.sides,
    n: effective,
    bonus,
    dc: pending?.dc ?? null,
  });
  if (effective !== value)
    session = {
      ...session,
      log: [
        "Dote affidabile · d20 " + value + " → 10 · " + session.log[0],
        ...session.log.slice(1),
      ],
    };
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
