import { updateFocus, type Focus } from "./focus.ts";
import { aim, chase, deploy } from "./arena.ts";
import { technique, smiteDice, type Follow } from "./features.ts";
import { checkOpponent, preset, type Opponent } from "./encounters.ts";
import type { Sheet } from "./lobby.ts";
import { roll } from "./dice.ts";
import {
  versatility,
  reliable,
  mod,
  profile,
  throwDice,
  checkBonus,
} from "./rules.ts";
export type Fighter = {
  focus?: Focus;
  cell?: number;
  speed?: number;
  bow?: boolean;
  id: string;
  name: string;
  seat: number | null;
  hp: number;
  maxHp: number;
  ac: number;
  attack: number;
  damage: number;
  dice?: number;
  initiative: number;
  initiativeRoll?: number;
  saveDex?: number;
  saveWis?: number;
  damageBonus?: number;
  attacks?: number;
  rage?: { until: number; damage: number };
  brutal?: number;
  frost?: number;
  temp?: number;
  dead?: boolean;
  distracted?: boolean;
  dodging?: boolean;
  martialDie?: number;
  dying?: { successes: number; failures: number };
};
export type Combat = {
  moved?: number;
  fighters: Fighter[];
  saves?: boolean;
  index: number;
  round: number;
  status: "active" | "victory" | "defeat";
  log: string[];
  extra?: number;
  follow?: Follow;
  waiting?: number[];
  last?: {
    values: number[];
    sides: number[];
    seat: number | null;
    smite?: number;
  };
};
function withModifier(rolls: number[], bonus: number) {
  return (
    rolls.join(" + ") +
    (bonus > 0 ? " + " + bonus : bonus < 0 ? " − " + Math.abs(bonus) : "")
  );
}
export function d20Result(face: number, bonus: number) {
  return (
    "d20 " + withModifier([face], bonus) + (bonus ? " = " + (face + bonus) : "")
  );
}
const die = (n: number, r: () => number) => roll(1, n, 0, r).total;
export const maxHealth = (s: Sheet) => profile(s, false).hp;
export function startCombat(
  sheets: Sheet[],
  enemyCount: number,
  r = Math.random,
  health?: number[],
  five = false,
  initiative?: number[],
  level = 1,
  dead?: boolean[],
  opponents?: Opponent[],
  collect = false,
  tactical = false,
): Combat {
  if (
    !Number.isInteger(enemyCount) ||
    enemyCount < 1 ||
    enemyCount > 6 ||
    typeof collect !== "boolean" ||
    typeof tactical !== "boolean" ||
    (tactical && !five) ||
    (opponents !== undefined &&
      (!Array.isArray(opponents) || opponents.length !== enemyCount)) ||
    !sheets.length
  )
    throw Error("Incontro non valido");
  const fighters: Fighter[] = sheets.map((s, seat) => {
    const { hp, scores, prof, ac, attacks, gear } = profile(s, five, level),
      dex = mod(scores[1]),
      bonus = gear?.bonus ?? Math.max(mod(scores[0]), dex);
    const pending = collect && !dead?.[seat] && (health?.[seat] ?? hp) > 0;
    const init = pending ? 0 : (initiative?.[seat] ?? die(20, r));
    if (!pending && (!Number.isInteger(init) || init < 1 || init > 20))
      throw Error("Iniziativa non valida");
    return {
      id: "p" + seat,
      name: s.characterName,
      seat,
      dead: !!dead?.[seat],
      hp: Math.max(0, Math.min(hp, health?.[seat] ?? hp)),
      maxHp: hp,
      ac,
      attacks,
      attack: prof + bonus,
      damage: gear?.sides ?? 6,
      ...(gear?.martialDie ? { martialDie: gear.martialDie } : {}),
      dice: gear?.count ?? 1,
      damageBonus: five ? bonus : 0,
      brutal:
        five && s.className === "Barbaro" && level >= 9 && gear?.strength
          ? level >= 17
            ? 3
            : level >= 13
              ? 2
              : 1
          : 0,
      initiative: init + dex + versatility(s, five, level),
      ...(init ? { initiativeRoll: init } : {}),
    };
  });
  const waiting = fighters
    .filter((f) => f.initiativeRoll === undefined)
    .map((f) => f.seat!);
  for (let i = 0; i < enemyCount; i++) {
    const o = opponents
      ? checkOpponent(opponents[i])
      : preset("Predone", 1, five);
    const init = die(20, r);
    fighters.push({
      id: "e" + i,
      name: opponents ? o.name : o.name + " " + (i + 1),
      seat: null,
      hp: o.hp,
      maxHp: o.hp,
      ac: o.ac,
      attack: o.attack,
      damage: o.damage,
      damageBonus: o.damageBonus,
      dice: o.dice,
      attacks: o.attacks,
      saveDex: o.dex,
      saveWis: o.wis,
      initiative: init + o.dex,
      initiativeRoll: init,
    });
  }
  if (opponents) {
    const names = new Set(
      sheets.map((s) => s.characterName.trim().toLowerCase()),
    );
    for (const f of fighters.filter((f) => f.seat === null)) {
      const key = f.name.toLowerCase();
      if (names.has(key))
        throw Error("Dai un nome distinto a ciascun avversario");
      names.add(key);
    }
  }
  if (!waiting.length) fighters.sort(byInitiative);
  if (!fighters.some((f) => f.seat !== null && f.hp > 0))
    throw Error("Il gruppo deve recuperare prima di combattere");
  return {
    fighters: tactical
      ? fighters.map((f) => deploy(f, sheets, level))
      : fighters,
    index: fighters.findIndex((f) => f.hp > 0),
    ...(waiting.length ? { waiting } : {}),
    round: 1,
    saves: five,
    status: "active",
    log: ["Inizia il combattimento"],
  };
}
const byInitiative = (a: Fighter, b: Fighter) =>
  b.initiative - a.initiative || a.id.localeCompare(b.id);

export function initiativeCombat(
  c: Combat,
  seat: number | null,
  r: () => number,
  manual = false,
  physical?: number,
): Combat {
  if (
    !c.waiting?.length ||
    c.status !== "active" ||
    (seat !== null && !c.waiting.includes(seat))
  )
    throw Error("Nessuna iniziativa da tirare");
  const { waiting: pending, ...current } = c;
  const waiting = seat === null ? [] : pending.filter((i) => i !== seat);
  const log: string[] = [];
  let last: Combat["last"];
  const fighters = c.fighters.map((f) => {
    if (
      f.seat === null ||
      !pending.includes(f.seat) ||
      (seat !== null && seat !== f.seat)
    )
      return f;
    const [d] = throwDice(
      [20],
      physical === undefined ? undefined : [physical],
      manual,
      r,
    );
    const total = f.initiative + d;
    last = { values: [d], sides: [20], seat: f.seat };
    log.push(f.name + " · " + d20Result(d, f.initiative));
    return { ...f, initiativeRoll: d, initiative: total };
  });
  if (!waiting.length) fighters.sort(byInitiative);
  const msg = "Iniziativa · " + log.join(" / ");
  return {
    ...current,
    fighters,
    ...(waiting.length ? { waiting } : {}),
    index: fighters.findIndex((f) =>
      waiting.length ? f.seat === waiting[0] : f.hp > 0,
    ),
    log: [msg, ...c.log].slice(0, 100),
    last,
  };
}
function finish(
  c: Combat,
  target: Fighter,
  delta: number,
  text: string,
  values: number[],
  sides: number[],
  attack = false,
  recovered = false,
) {
  const actor = c.fighters[c.index];
  if (attack && delta < 0 && target.rage) {
    delta = -Math.floor(-delta / 2);
    text += " · Ira, danni subiti " + -delta;
  }
  const absorbed = delta < 0 ? Math.min(-delta, target.temp ?? 0) : 0;
  const reflect = attack && absorbed ? (target.frost ?? 0) : 0;
  if (absorbed) text += " · assorbiti " + absorbed + " · gelo " + reflect;
  const fighters = c.fighters.map((f) => {
    if (f.id === target.id) {
      const raw = f.hp + delta + absorbed;
      const hp = Math.min(f.maxHp, Math.max(0, raw));
      const fallen = c.saves && f.seat !== null && f.hp > 0 && !hp;
      const instant = !!fallen && -raw >= f.maxHp;
      if (fallen) text += instant ? " · morte istantanea" : " · a terra";
      return {
        ...f,
        hp,
        temp: (f.temp ?? 0) - absorbed,
        dead: instant || f.dead,
        rage: hp ? f.rage : undefined,
        dying:
          hp || instant
            ? undefined
            : fallen
              ? { successes: 0, failures: 0 }
              : f.dying,
      };
    }
    if (f.id === actor.id && reflect)
      return { ...f, hp: Math.max(0, f.hp - reflect) };
    return f;
  });
  return advance(c, fighters, text, values, sides, attack, recovered);
}
export function advance(
  c: Combat,
  fighters: Fighter[],
  text: string,
  values: number[],
  sides: number[],
  attack: boolean,
  recovered: boolean,
  damageCheck = true,
) {
  const actor = c.fighters[c.index];
  const enemies = fighters.some((f) => f.seat === null && f.hp > 0);
  const conscious = fighters.some((f) => f.seat !== null && f.hp > 0);
  const saving = fighters.some((f) => !!f.dying);
  const status: Combat["status"] = saving
    ? "active"
    : !enemies
      ? "victory"
      : conscious
        ? "active"
        : "defeat";
  const eligible = (f: Fighter) =>
    !!f.dying || (enemies && conscious && f.hp > 0);
  let index = c.index,
    round = c.round;
  const extra =
    recovered &&
    status === "active" &&
    eligible(fighters[index]) &&
    fighters[index].hp > 0
      ? (c.extra ?? 0)
      : attack &&
          status === "active" &&
          eligible(fighters[index]) &&
          fighters[index].hp > 0
        ? (c.extra ?? actor.attacks ?? 1) - 1
        : 0;
  if (
    status === "active" &&
    !extra &&
    !(recovered && eligible(fighters[index]))
  ) {
    do {
      index = (index + 1) % fighters.length;
      if (index === 0) round++;
    } while (!eligible(fighters[index]));
  }
  return {
    fighters: fighters.map((f, i) => {
      f = updateFocus(c, f, i, round, index, damageCheck);
      if (f.rage && round >= f.rage.until) f = { ...f, rage: undefined };
      if (f.dodging && (!f.hp || (i === index && !extra && !recovered)))
        f = { ...f, dodging: false };
      return f;
    }),
    ...(c.moved && index === c.index && round === c.round
      ? { moved: c.moved }
      : {}),
    ...(extra && c.follow ? { follow: c.follow } : {}),
    index,
    round,
    status,
    extra: extra || undefined,
    saves: c.saves,
    log: [text, ...c.log].slice(0, 100),
    last: { values, sides, seat: c.fighters[c.index].seat },
  };
}
export type ChangeHP = {
  kind: "damage" | "heal" | "set";
  targets: string[];
  amount: number;
};
export function adjustHealth(c: Combat, change: ChangeHP): Fighter[] {
  const { kind, targets, amount } = change;
  if (
    c.waiting ||
    !["damage", "heal", "set"].includes(kind) ||
    !Number.isSafeInteger(amount) ||
    amount < (kind === "set" ? 0 : 1) ||
    amount > 999 ||
    !Array.isArray(targets) ||
    !targets.length ||
    targets.length > c.fighters.length ||
    (kind === "set" && targets.length !== 1) ||
    new Set(targets).size !== targets.length ||
    targets.some((id) => !c.fighters.some((f) => f.id === id))
  )
    throw Error("Controlla i bersagli e il valore dei PF.");
  return c.fighters.map((f) => {
    if (!targets.includes(f.id)) return f;
    if (f.dead && kind !== "set")
      throw Error("Per correggere una morte usa Imposta PF.");
    if (kind === "set" && amount > f.maxHp)
      throw Error("Superi i PF massimi di " + f.name + ".");
    if (kind === "damage" && f.hp === 0 && (f.seat === null || !c.saves))
      throw Error("Scegli un bersaglio ancora in gioco.");
    const absorbed = kind === "damage" ? Math.min(f.temp ?? 0, amount) : 0;
    const raw =
      kind === "damage"
        ? f.hp - amount + absorbed
        : kind === "heal"
          ? f.hp + amount
          : amount;
    const hp = Math.min(f.maxHp, Math.max(0, raw));
    let dead = f.dead,
      dying = f.dying;
    if (hp > 0) {
      dead = false;
      dying = undefined;
    } else if (c.saves && f.seat !== null && (f.hp > 0 || raw < 0)) {
      // One ordinary hit. The DM supplies damage after resistance, before temporary HP.
      const state = f.dying ?? { successes: 0, failures: 0 };
      const failures = f.hp > 0 ? 0 : state.failures + 1;
      dead = -raw >= f.maxHp || failures >= 3;
      dying = dead ? undefined : { successes: state.successes, failures };
    }
    return {
      ...f,
      hp,
      temp: (f.temp ?? 0) - absorbed,
      dead,
      dying,
      rage: hp ? f.rage : undefined,
      dodging: hp ? f.dodging : false,
    };
  });
}
export function adjustCombat(
  c: Combat,
  change: ChangeHP,
  reason: string,
): Combat {
  const fighters = adjustHealth(c, change);
  const changes: string[] = [];
  for (const [i, f] of fighters.entries()) {
    const old = c.fighters[i];
    if (
      f.hp === old.hp &&
      (f.temp ?? 0) === (old.temp ?? 0) &&
      !!f.dead === !!old.dead &&
      f.dying?.failures === old.dying?.failures
    )
      continue;
    const detail = f.dead
      ? " · morto"
      : f.dying
        ? " · fall. " + f.dying.failures
        : old.dead
          ? " · in vita"
          : "";
    const absorbed = (old.temp ?? 0) - (f.temp ?? 0);
    changes.push(
      f.name.slice(0, 18) +
        " " +
        old.hp +
        "→" +
        f.hp +
        (absorbed ? " · temp −" + absorbed : "") +
        detail,
    );
  }
  if (!changes.length) throw Error("Nessuna variazione di PF.");
  const name = { damage: "Danni", heal: "Cura", set: "Rettifica" }[change.kind];
  const text =
    name +
    " · " +
    change.amount +
    " PF · " +
    reason +
    " · " +
    changes.join(" / ");
  // Preserve a partial attack action unless its owner falls. A new death
  // save is due on that character's next turn.
  const wasActive = c.fighters[c.index].hp > 0;
  const keepTurn = !wasActive || fighters[c.index].hp > 0;
  return advance(
    c,
    fighters,
    text,
    [],
    [],
    false,
    keepTurn,
    change.kind === "damage",
  );
}
export function attackingFighter(c: Combat) {
  const f = c.fighters[c.index];
  return c.follow && c.follow !== "surge" && f.martialDie
    ? { ...f, damage: f.martialDie, dice: 1 }
    : f;
}
export function passCombat(c: Combat, dodge: boolean) {
  const actor = c.fighters[c.index];
  if (
    c.status !== "active" ||
    c.waiting ||
    actor.seat === null ||
    !actor.hp ||
    (dodge && c.extra)
  )
    throw Error("Azione non disponibile");
  const next = dodge
    ? {
        ...c,
        fighters: c.fighters.map((f) =>
          f.id === actor.id ? { ...f, dodging: true } : f,
        ),
      }
    : c;
  return finish(
    next,
    actor,
    0,
    actor.name + (dodge ? " · Schivare" : " · fine turno"),
    [],
    [],
  );
}
export function damageDice(actor: Fighter, d: number, sneak = 0, smite = 0) {
  const count =
    (actor.dice ?? 1) * (d === 20 ? 2 : 1) +
    (d === 20 ? (actor.brutal ?? 0) : 0);
  return [
    ...Array<number>(count).fill(actor.damage),
    ...Array<number>(sneak * (d === 20 ? 2 : 1)).fill(6),
    ...Array<number>(smiteDice(smite) * (d === 20 ? 2 : 1)).fill(8),
  ];
}
export function attackCombat(
  c: Combat,
  actorId: string,
  targetId: string,
  r = Math.random,
  manual = false,
  physical?: number[],
  sneak = 0,
  follow?: Follow,
  smite = 0,
): Combat {
  if (c.status !== "active" || c.waiting)
    throw Error("Attacco non disponibile");
  const actor = attackingFighter(c),
    target = c.fighters.find((f) => f.id === targetId);
  if (
    actor.id !== actorId ||
    actor.hp <= 0 ||
    !target ||
    target.hp <= 0 ||
    (actor.seat === null) === (target.seat === null)
  )
    throw Error("Attacco non valido");
  const shot = aim(c, actor, target);
  if (!shot.allowed)
    throw Error("Bersaglio fuori portata. Avvicinati prima di attaccare.");
  const count = shot.disadvantage ? 2 : 1;
  if (follow && (c.follow || (c.extra ?? actor.attacks ?? 1) !== 1))
    throw Error("Scegli una tecnica sull’ultimo attacco ordinario");
  if (follow) {
    const n =
      follow === "surge" ? (actor.attacks ?? 1) : follow === "flurry" ? 2 : 1;
    c = { ...c, extra: 1 + n, follow };
  }
  const attempts = throwDice(
      Array(count).fill(20),
      Array.isArray(physical) ? physical.slice(0, count) : physical,
      manual,
      r,
    ),
    d = Math.min(...attempts),
    hit = d === 20 || (d !== 1 && d + actor.attack >= shot.ac);
  const sides = hit ? damageDice(actor, d, sneak, smite) : [];
  const bonus = (actor.damageBonus ?? 0) + (actor.rage?.damage ?? 0);
  const rolls = throwDice(sides, physical?.slice(count), manual, r);
  const damage = hit
    ? Math.max(
        0,
        rolls.reduce((sum, n) => sum + n, bonus),
      )
    : 0;
  const result: Combat = finish(
    actor.distracted
      ? {
          ...c,
          fighters: c.fighters.map((f) =>
            f.id === actor.id ? { ...f, distracted: false } : f,
          ),
        }
      : c,
    target,
    -damage,
    actor.name +
      (c.follow && !follow
        ? " · " + technique[c.follow] + " contro "
        : sneak
          ? " · Attacco furtivo contro "
          : " attacca ") +
      target.name +
      (count === 2 ? " · svantaggio (" + attempts.join(", ") + ") · " : " · ") +
      d20Result(d, actor.attack) +
      " contro CA " +
      shot.ac +
      (shot.cover ? " (mezza copertura +2)" : "") +
      " · " +
      (hit
        ? (d === 20 ? "critico · " : "") +
          (smite ? "Punizione divina " + smite + "° · " : "") +
          damage +
          " danni (" +
          withModifier(rolls, bonus) +
          ")"
        : "mancato"),
    [...attempts, ...rolls],
    [...Array<number>(count).fill(20), ...sides],
    true,
  );
  if (hit && smite && result.last) result.last.smite = smite;
  if (result.follow && follow)
    result.log[0] +=
      " · " + technique[follow] + (follow === "flurry" ? " (−1 ki)" : "");
  return result;
}
export function castCombat(
  c: Combat,
  sheet: Sheet,
  targetId: string,
  five: boolean,
  physical?: number[],
  r = Math.random,
  rank = 1,
  level = 1,
) {
  const actor = c.fighters[c.index],
    target = c.fighters.find((f) => f.id === targetId);
  const { spell, spellMod, ranks } = profile(sheet, five, level),
    ward = spell === "Armatura di Agathys",
    heal = spell === "Cura ferite";
  if (
    c.status !== "active" ||
    actor.seat === null ||
    !spell ||
    !actor.hp ||
    c.extra ||
    !Number.isInteger(rank) ||
    !ranks[rank - 1] ||
    !target ||
    target.dead ||
    (ward
      ? target.id !== actor.id
      : heal
        ? target.seat === null || target.hp === target.maxHp
        : target.seat !== null || !target.hp)
  )
    throw Error("Incantesimo o bersaglio non valido");
  if (ward) {
    throwDice([], physical, sheet.dice === "physical", r);
    const protectedActor = { ...actor, temp: 5 * rank, frost: 5 * rank };
    return finish(
      {
        ...c,
        fighters: c.fighters.map((f) =>
          f.id === actor.id ? protectedActor : f,
        ),
      },
      protectedActor,
      0,
      actor.name + " · " + spell + " · " + 5 * rank + " PF temporanei",
      [],
      [],
    );
  }
  const sides = Array<number>(heal ? rank : 2 + rank).fill(heal ? 8 : 4),
    values = throwDice(sides, physical, sheet.dice === "physical", r);
  const total = Math.max(
    0,
    values.reduce((sum, n) => sum + n, heal ? spellMod : 2 + rank),
  );
  return finish(
    c,
    target,
    heal ? total : -total,
    actor.name +
      " · " +
      spell +
      " → " +
      target.name +
      " · " +
      (heal ? "+" : "−") +
      total +
      " PF (" +
      withModifier(values, heal ? spellMod : 2 + rank) +
      ")",
    values,
    sides,
  );
}
export function enemyAttack(
  c: Combat,
  r = Math.random,
  targetId?: string,
): Combat {
  if (c.waiting) throw Error("Completa prima l’iniziativa");
  const actor = c.fighters[c.index];
  if (actor.seat !== null) throw Error("Turno del giocatore");
  const target = c.fighters
    .filter(
      (f) =>
        f.seat !== null &&
        f.hp > 0 &&
        (targetId === undefined || targetId === f.id),
    )
    .sort((a, b) => a.hp - b.hp)[0];
  if (!target) throw Error("Nessun bersaglio");
  if (c.status !== "active" || !actor.hp) throw Error("Turno non valido");
  const next = chase(c, target);
  if (!aim(next, next.fighters[next.index], target).allowed)
    return advance(
      next,
      next.fighters,
      actor.name + " non raggiunge " + target.name,
      [],
      [],
      false,
      false,
    );
  return attackCombat(next, actor.id, target.id, r);
}

export function condition(f: Fighter) {
  if (f.dodging) return " · in schivata" + (f.rage ? " · in ira" : "");
  if (f.rage) return " · in ira";
  if (f.distracted) return " · svantaggio al prossimo attacco";
  if (f.dead) return " · morto";
  if (f.dying)
    return (
      " · salvezze " +
      f.dying.successes +
      "/3 · fallimenti " +
      f.dying.failures +
      "/3"
    );
  if (f.seat !== null && !f.hp) return " · fuori combattimento";
  return f.temp ? " · " + f.temp + " PF temporanei" : "";
}
export function aidCombat(
  c: Combat,
  sheet: Sheet,
  level: number,
  targetId: string | undefined,
  physical: number[] | undefined,
  r = Math.random,
): Combat {
  const actor = c.fighters[c.index];
  if (
    !c.saves ||
    c.status !== "active" ||
    actor.seat === null ||
    actor.dead ||
    c.extra
  )
    throw Error("Azione non disponibile");
  const save = targetId === undefined;
  const target = save ? actor : c.fighters.find((f) => f.id === targetId);
  if (!target?.dying || (!save && !actor.hp))
    throw Error("Nessuna salvezza in corso");
  const [d] = throwDice([20], physical, sheet.dice === "physical", r);
  const state = { ...target.dying };
  let text = actor.name;
  let rescued = false;
  if (save) {
    text += " · salvezza contro morte · d20 " + d;
    const diamond =
      sheet.className === "Monaco" && level >= 14
        ? profile(sheet, true, level).prof
        : 0;
    if (diamond) text += " + " + diamond + " (Anima adamantina)";
    if (d === 20) rescued = true;
    else if (d !== 1 && d + diamond >= 10) state.successes++;
    else state.failures += d === 1 ? 2 : 1;
  } else {
    const bonus = checkBonus(sheet, true, 4, { skill: "Medicina" }, level);
    const face = reliable(sheet, true, level, { skill: "Medicina" })
      ? Math.max(10, d)
      : d;
    text +=
      " soccorre " +
      target.name +
      " · Medicina " +
      (face + bonus) +
      " contro CD 10";
    if (face + bonus >= 10) state.successes = 3;
  }
  const dead = state.failures >= 3,
    stable = state.successes >= 3;
  const next = {
    ...target,
    dead,
    dying: dead || stable || rescued ? undefined : state,
  };
  text += dead
    ? " · morto"
    : stable
      ? " · stabile"
      : rescued
        ? " · riprende conoscenza con 1 PF"
        : condition(next);
  return finish(
    { ...c, fighters: c.fighters.map((f) => (f.id === target.id ? next : f)) },
    next,
    rescued ? 1 : 0,
    text,
    [d],
    [20],
    false,
    rescued,
  );
}

// Player and server share the manual dice layout. Enemy saving throws are
// always generated by the authoritative engine. Physical damage is pre-rolled.
export function trickDice(
  stats: ReturnType<typeof profile>,
  face: number,
  ac: number,
) {
  const trick = stats.cantrip;
  if (
    !trick ||
    (!trick.save &&
      (face <= 1 || (face !== 20 && face + stats.spellAttack < ac)))
  )
    return [];
  return Array<number>(
    stats.cantripDice * (!trick.save && face === 20 ? 2 : 1),
  ).fill(trick.sides);
}
export function castTrick(
  c: Combat,
  sheet: Sheet,
  level: number,
  targetId: string,
  physical: number[] | undefined,
  r = Math.random,
): Combat {
  const actor = c.fighters[c.index],
    target = c.fighters.find((f) => f.id === targetId);
  const stats = profile(sheet, true, level),
    spell = stats.cantrip;
  if (
    c.status !== "active" ||
    c.extra ||
    !spell ||
    actor.seat === null ||
    actor.hp <= 0 ||
    !target ||
    target.seat !== null ||
    !target.hp
  )
    throw Error("Trucchetto non disponibile");
  const manual = sheet.dice === "physical";
  const d = spell.save
    ? die(20, r)
    : throwDice([20], physical?.slice(0, 1), manual, r)[0];
  const sides = trickDice(stats, d, target.ac);
  const damage = throwDice(
    sides,
    spell.save ? physical : physical?.slice(1),
    manual,
    r,
  );
  const saveBonus =
    spell.save === "DES" ? (target.saveDex ?? 1) : (target.saveWis ?? 0);
  const dc = 8 + stats.spellAttack;
  const hit = spell.save ? d + saveBonus < dc : !!sides.length;
  const total = hit ? damage.reduce((a, b) => a + b, 0) : 0;
  const msg =
    actor.name +
    " · " +
    spell.name +
    " → " +
    target.name +
    (spell.save
      ? " · salvezza " +
        spell.save +
        " " +
        d20Result(d, saveBonus) +
        " contro CD " +
        dc
      : " · " + d20Result(d, stats.spellAttack) + " contro CA " + target.ac) +
    (hit
      ? (!spell.save && d === 20 ? " · critico" : "") +
        " · " +
        total +
        " danni (" +
        damage.join(" + ") +
        ")"
      : " · nessun danno");
  const next =
    hit && spell.save === "SAG"
      ? {
          ...c,
          fighters: c.fighters.map((f) =>
            f.id === targetId ? { ...f, distracted: true } : f,
          ),
        }
      : c;
  return finish(next, target, -total, msg, [d, ...damage], [20, ...sides]);
}

export function restoreInCombat(
  c: Combat,
  seat: number,
  hp: number,
  log: string,
  bonus: boolean,
  roll?: number,
) {
  const target = c.fighters.find((f) => f.seat === seat);
  if (!target || target.dead || c.status !== "active" || (!bonus && c.extra))
    throw Error("Cura non disponibile");
  return finish(
    c,
    target,
    hp,
    log,
    roll ? [roll] : [],
    roll ? [10] : [],
    false,
    bonus,
  );
}
export function spendAction(c: Combat, text: string) {
  if (c.extra || c.status !== "active" || !c.fighters[c.index]?.hp)
    throw Error("Azione già usata");
  return finish(c, c.fighters[c.index], 0, text, [], []);
}
