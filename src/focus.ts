import type { Combat, Fighter } from "./combat.ts";
import type { Sheet } from "./lobby.ts";
import { throwDice, checkBonus } from "./rules.ts";

export type Focus = {
  name: string;
  until: number;
  blur?: boolean;
  dc?: number;
};
export const savingFocus = (c?: Combat) => c?.fighters.find((f) => f.focus?.dc);
export const canBlur = (sheet: Sheet) =>
  ["Mago", "Stregone"].includes(sheet.className);
export function beginFocus(
  c: Combat,
  name: string,
  rounds: number,
  blur: boolean,
): Combat {
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 14400)
    throw Error("Durata da 1 a 14400 round.");
  return {
    ...c,
    fighters: c.fighters.map((f, i) =>
      i === c.index
        ? { ...f, focus: { name, until: c.round + rounds, blur } }
        : f,
    ),
  };
}
export function updateFocus(
  c: Combat,
  f: Fighter,
  index: number,
  round: number,
  next: number,
  damageCheck: boolean,
) {
  const focus = f.focus;
  if (!focus) return f;
  const old = c.fighters[index];
  if (!f.hp || round > focus.until || (round === focus.until && next >= index))
    return { ...f, focus: undefined };
  const loss = old.hp - f.hp + (old.temp ?? 0) - (f.temp ?? 0);
  return damageCheck && loss > 0
    ? { ...f, focus: { ...focus, dc: Math.max(10, Math.floor(loss / 2)) } }
    : f;
}
export function endOrSave(
  c: Combat,
  seat: number,
  s: Sheet,
  lv: number,
  stop: boolean,
  physical: number | undefined,
  r: () => number,
): Combat {
  const actor = c.fighters.find((f) => f.seat === seat);
  const focus = actor?.focus;
  if (!actor || !focus || (!stop && !focus.dc))
    throw Error("Nessuna concentrazione da risolvere.");
  let held = false;
  let log = actor.name + " · " + focus.name;
  const sides = stop ? [] : [20];
  const values = throwDice(
    sides,
    physical === undefined ? undefined : [physical],
    !stop && s.dice === "physical",
    r,
  );
  if (!stop) {
    const bonus = checkBonus(s, true, 2, { save: true }, lv);
    held = values[0] + bonus >= focus.dc!;
    log +=
      " · COS " +
      values[0] +
      (bonus >= 0 ? " + " : " − ") +
      Math.abs(bonus) +
      " contro CD " +
      focus.dc;
  }
  log += held ? " · concentrazione mantenuta" : " · concentrazione interrotta";
  return {
    ...c,
    fighters: c.fighters.map((f) =>
      f === actor
        ? { ...f, focus: held ? { ...focus, dc: undefined } : undefined }
        : f,
    ),
    last: { values, sides, seat },
    log: [log, ...c.log].slice(0, 100),
  };
}
