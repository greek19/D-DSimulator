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
import { condition, d20Result, type Combat } from "./combat.ts";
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

export function Initiative({ combat: c }: { combat: Combat }) {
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
      <ol className="initiative">
        {c.fighters.map((f, i) => {
          const pending = f.seat !== null && c.waiting?.includes(f.seat);
          const active = i === c.index && c.status === "active";
          return (
            <li key={f.id} aria-current={active ? "step" : undefined}>
              <div>
                <strong>{f.name}</strong>
                <span>
                  {pending ? "In attesa" : "Iniziativa " + f.initiative}
                </span>
              </div>
              <div>
                PF {f.hp}/{f.maxHp} · CA {f.ac}
                {condition(f)}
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
