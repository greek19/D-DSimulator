import { savingFocus } from "./focus.ts";
import { square, obstacles, routes, remaining } from "./arena.ts";
import { useState } from "react";
import {
  fields,
  numbers,
  hitDice,
  presets,
  preset,
  roster,
  type Preset,
  type Opponent,
} from "./encounters.ts";
import {
  adjustHealth,
  condition,
  d20Result,
  type Combat,
  type ChangeHP,
} from "./combat.ts";
import type { HostCommand } from "./party.ts";

type Actions = {
  disabled: boolean;
  act: (cmd: HostCommand) => Promise<boolean>;
};
const sign = (n: number) => (n >= 0 ? "+" + n : String(n));

export function EncounterSetup({
  level,
  five,
  act,
  disabled,
}: Actions & { level: number; five: boolean }) {
  const [count, setCount] = useState(1);
  const [tactical, toggle] = useState(false);
  const [custom, configure] = useState(false);
  const [collect, setCollect] = useState(false);
  const [changes, edit] = useState<Record<number, Opponent>>({});
  const team = roster(count, level, five).map(
    (enemy, i) => changes[i] ?? enemy,
  );
  function replace(i: number, opponent: Opponent) {
    edit((prev) => ({ ...prev, [i]: opponent }));
  }
  return (
    <form
      className="encounter"
      onSubmit={(e) => {
        e.preventDefault();
        void act({
          type: "startCombat",
          enemies: count,
          ...(custom ? { opponents: team } : {}),
          collect,
          ...(five && tactical ? { tactical } : {}),
        });
      }}
    >
      <fieldset disabled={disabled}>
        <label>
          Avversari
          <select
            value={count}
            name="enemies"
            onChange={(e) => setCount(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={custom}
            onChange={(e) => configure(e.target.checked)}
          />{" "}
          Personalizza gli avversari
        </label>
        {custom ? (
          <>
            <p>
              Profili suggeriti per il livello {level}. Apri una scheda per
              adattarla al gruppo.
            </p>
            {team.map((enemy, i) => (
              <details key={i}>
                <summary>
                  {enemy.name || "Avversario " + (i + 1)} · {enemy.hp} PF · CA{" "}
                  {enemy.ac}
                </summary>
                <label>
                  Applica profilo
                  <select
                    value=""
                    onChange={(e) => {
                      const kind = e.target.value as Preset;
                      if (kind)
                        replace(i, {
                          ...preset(kind, level, five),
                          name: kind + " " + (i + 1),
                        });
                    }}
                  >
                    <option value="" disabled>
                      Scegli un profilo
                    </option>
                    {presets.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Nome dell’avversario {i + 1}
                  <input
                    required
                    maxLength={40}
                    value={enemy.name}
                    onChange={(e) =>
                      replace(i, { ...enemy, name: e.target.value })
                    }
                  />
                </label>
                {numbers.map((k) => {
                  const [label, min, max] = fields[k];
                  return (
                    <label className="enc-field" key={k}>
                      {label}
                      <input
                        required
                        type="number"
                        min={min}
                        max={max}
                        value={Number.isNaN(enemy[k]) ? "" : enemy[k]}
                        onChange={(e) =>
                          replace(i, { ...enemy, [k]: e.target.valueAsNumber })
                        }
                      />
                    </label>
                  );
                })}
                <label className="enc-field">
                  Dado danno
                  <select
                    value={enemy.damage}
                    onChange={(e) =>
                      replace(i, { ...enemy, damage: Number(e.target.value) })
                    }
                  >
                    {hitDice.map((n) => (
                      <option value={n} key={n}>
                        d{n}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="table-tip">
                  Attacchi {enemy.attacks} · d20{sign(enemy.attack)} · danni{" "}
                  {enemy.dice}d{enemy.damage}
                  {sign(enemy.damageBonus)}
                </p>
              </details>
            ))}
          </>
        ) : (
          <p>Predoni · 7 PF · CA 12 · attacco +3</p>
        )}
        <label>
          <input
            type="checkbox"
            checked={collect}
            onChange={(e) => setCollect(e.target.checked)}
          />{" "}
          Tira l’iniziativa dalle schede
        </label>
        {five && (
          <label>
            <input
              type="checkbox"
              checked={tactical}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Griglia tattica · movimento e portata delle armi
          </label>
        )}
        {collect && (
          <p>
            Un d20 per personaggio cosciente, in ordine di posto. Ogni scheda
            usa la propria preferenza per i dadi.
          </p>
        )}
        <button className="gold">Avvia incontro</button>
      </fieldset>
    </form>
  );
}

export function Initiative({
  combat: c,
  move,
}: {
  combat: Combat;
  move?: (cell: number) => void;
}) {
  const active = c.fighters[c.index];
  const paths = move ? routes(c) : undefined;
  const available = remaining(c);
  const label = (f: Combat["fighters"][number]) =>
    (f.seat === null ? "N" : "P") + (Number(f.id.slice(1)) + 1);
  return (
    <section aria-label="Ordine di iniziativa">
      <p role="status">
        {c.waiting
          ? "Iniziativa · tocca a " + c.fighters[c.index].name
          : "Round " +
            c.round +
            " · " +
            (c.status === "active"
              ? "Turno di " + c.fighters[c.index].name
              : c.status === "victory"
                ? "Vittoria"
                : "Sconfitta")}
      </p>
      {active.cell !== undefined && (
        <section aria-label="Griglia tattica">
          <small>1 casella · 1,5 m · ◆ mezza copertura</small>
          <div className="battle-grid">
            {Array.from({ length: 63 }, (_, i) => {
              const occupant = c.fighters.find((f) => f.cell === i);
              const cost = paths?.get(i)?.length;
              const open = cost !== undefined && cost <= available;
              const wall = obstacles.includes(i);
              const text = occupant ? label(occupant) : wall ? "◆" : square(i);
              const title = occupant
                ? square(i) + " · " + occupant.name
                : wall
                  ? square(i) + " · barriera"
                  : square(i);
              return open ? (
                <button
                  key={i}
                  type="button"
                  aria-label={"Muovi in " + square(i) + " · " + cost}
                  onClick={() => move?.(i)}
                >
                  {text}
                </button>
              ) : (
                <span
                  key={i}
                  title={title}
                  aria-label={title}
                  className={
                    occupant
                      ? occupant.hp
                        ? occupant.seat === null
                          ? "enemy"
                          : "ally"
                        : "fallen"
                      : wall
                        ? "cover"
                        : ""
                  }
                  aria-current={occupant === active ? "step" : undefined}
                >
                  {text}
                </span>
              );
            })}
          </div>
          {!c.waiting && c.status === "active" && (
            <p>
              {label(active)} · {active.name} · Movimento rimasto {available}/
              {active.speed}
              {move ? " · Tocca una casella illuminata per muoverti." : ""}
            </p>
          )}
          <details>
            <summary>Regole della griglia</summary>
            <p>
              Ogni passo, anche diagonale, costa una casella. Le pedine e le
              barriere bloccano il passaggio. Per colpire in mischia devi essere
              adiacente. Una barriera attraversata dal tiro con l’arco dà +2 CA
              al bersaglio. Un nemico adiacente impone svantaggio all’arciere.
              Il master valuta magie e attacchi di opportunità.
            </p>
          </details>
        </section>
      )}
      {savingFocus(c) && (
        <p role="status">
          Concentrazione in attesa · {savingFocus(c)?.name} deve tirare dalla
          scheda o interrompere l’incantesimo.
        </p>
      )}
      <ol className="initiative">
        {c.fighters.map((f, i) => {
          const pending = f.seat !== null && c.waiting?.includes(f.seat);
          const active = i === c.index && c.status === "active";
          return (
            <li key={f.id} aria-current={active ? "step" : undefined}>
              <div>
                <strong>
                  {f.cell !== undefined &&
                    label(f) + " · " + square(f.cell) + " · "}
                  {f.name}
                </strong>
                <span>
                  {pending ? "In attesa" : "Iniziativa " + f.initiative}
                </span>
              </div>
              <div>
                PF {f.hp}/{f.maxHp} · CA {f.ac}
                {condition(f)}
                {f.focus && (
                  <small>
                    {" "}
                    · {f.focus.name} fino al turno del round {f.focus.until}
                  </small>
                )}
              </div>
              {f.initiativeRoll && (
                <small className="initiative-roll">
                  {d20Result(f.initiativeRoll, f.initiative - f.initiativeRoll)}
                </small>
              )}
              <meter
                aria-label={"Punti ferita di " + f.name}
                min="0"
                max={f.maxHp}
                low={f.maxHp / 4}
                high={f.maxHp / 2}
                optimum={f.maxHp}
                value={f.hp}
              />
            </li>
          );
        })}
      </ol>
      {c.status === "active" && !c.waiting && !!c.extra && (
        <p>Attacchi rimanenti · {c.extra}</p>
      )}
    </section>
  );
}

export function EnemyTurn({
  combat: c,
  act,
  disabled,
}: Actions & { combat: Combat }) {
  const actor = c.fighters[c.index];
  if (c.waiting)
    return (
      <>
        <p>
          Tiri in attesa · {c.waiting.length}. Puoi usare la scheda di turno
          oppure completare i tiri mancanti con dadi digitali.
        </p>
        <button
          disabled={disabled}
          onClick={() => void act({ type: "completeInitiative" })}
        >
          Completa i tiri mancanti
        </button>
      </>
    );
  if (c.status !== "active" || actor.seat !== null) return null;
  return (
    <form
      key={actor.id + "-" + c.round + "-" + c.extra}
      onSubmit={(e) => {
        e.preventDefault();
        const target = String(new FormData(e.currentTarget).get("target"));
        void act({ type: "enemyAttack", ...(target ? { target } : {}) });
      }}
    >
      <fieldset disabled={disabled}>
        <label>
          Bersaglio del nemico
          <select name="target">
            <option value="">Automatico · meno PF</option>
            {c.fighters
              .filter((f) => f.seat !== null && f.hp > 0)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {f.hp} PF
                </option>
              ))}
          </select>
        </label>
        <button>Attacco nemico</button>
      </fieldset>
    </form>
  );
}

export function Adjust({
  combat,
  revision,
  disabled,
  act,
  hold,
}: Actions & {
  combat: Combat;
  revision: number;
  hold: (value: boolean) => void;
}) {
  const [base, setBase] = useState<number>();
  const [kind, pick] = useState<ChangeHP["kind"]>("damage");
  const [targets, select] = useState<string[]>([]);
  const [amount, write] = useState("");
  const [reason, explain] = useState("");
  function close() {
    hold(false);
    setBase(undefined);
    select([]);
    write("");
    explain("");
  }
  if (base === undefined)
    return (
      <button
        disabled={disabled}
        onClick={() => {
          hold(true);
          setBase(revision);
        }}
      >
        Gestisci PF in battaglia
      </button>
    );
  const change = { kind, targets, amount: Number(amount) };
  const stale = base !== revision;
  let warning = "";
  let preview = combat.fighters;
  if (amount && targets.length)
    try {
      preview = adjustHealth(combat, change);
    } catch (e) {
      warning = (e as Error).message;
    }
  return (
    <form
      className="adjust"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          !stale &&
          !warning &&
          (await act({ type: "adjust", ...change, reason }))
        )
          close();
      }}
    >
      <fieldset disabled={disabled}>
        <legend>Intervento del master</legend>
        <p>Gli attacchi automatici attendono la chiusura del pannello.</p>
        <label>
          Intervento sui PF
          <select
            value={kind}
            onChange={(e) => {
              pick(e.target.value as ChangeHP["kind"]);
              select([]);
              write("");
            }}
          >
            <option value="damage">Danni</option>
            <option value="heal">Cura</option>
            <option value="set">Imposta PF</option>
          </select>
        </label>
        <p>
          {kind === "damage"
            ? "Indica i danni dopo le resistenze. I PF temporanei vengono scalati automaticamente. A zero PF il danno conta come un colpo normale."
            : kind === "heal"
              ? "La cura si ferma al massimo dei PF."
              : "Rettifica un solo bersaglio. Un valore positivo può annullare una morte."}
        </p>
        {combat.fighters.map((f) => (
          <label key={f.id}>
            <input
              type={kind === "set" ? "radio" : "checkbox"}
              name="affected"
              disabled={kind !== "set" && f.dead}
              checked={targets.includes(f.id)}
              onChange={(e) =>
                select(
                  kind === "set"
                    ? [f.id]
                    : e.target.checked
                      ? [...targets, f.id]
                      : targets.filter((id) => id !== f.id),
                )
              }
            />{" "}
            {f.name} · {f.hp}/{f.maxHp} PF
          </label>
        ))}
        <label>
          Valore PF
          <input
            required
            type="number"
            inputMode="numeric"
            min={kind === "set" ? 0 : 1}
            max={999}
            value={amount}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          Motivo intervento
          <input
            required
            maxLength={120}
            value={reason}
            onChange={(e) => explain(e.target.value)}
          />
        </label>
        {warning && <p role="alert">{warning}</p>}
        {!warning && amount && (
          <div aria-live="polite">
            {preview.map(
              (f, i) =>
                targets.includes(f.id) && (
                  <p className="table-tip" key={f.id}>
                    {f.name} · {combat.fighters[i].hp} → {f.hp} PF{condition(f)}
                    {combat.fighters[i].dead && !f.dead
                      ? " · torna in vita"
                      : ""}
                  </p>
                ),
            )}
          </div>
        )}
        {stale ? (
          <>
            <p role="alert">
              Il turno è cambiato. Controlla i valori aggiornati.
            </p>
            <button type="button" onClick={() => setBase(revision)}>
              Rivedi anteprima
            </button>
          </>
        ) : (
          <button
            className="gold"
            disabled={!reason.trim() || !!warning || !targets.length || !amount}
          >
            Applica ai bersagli
          </button>
        )}
        <button type="button" onClick={close}>
          Annulla intervento
        </button>
      </fieldset>
    </form>
  );
}
