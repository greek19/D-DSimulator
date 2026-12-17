import { useState } from "react";
import {
  groupDice,
  spells,
  allowance,
  candidates,
  type GroupCommand,
} from "./groupMagic.ts";
import { feature } from "./features.ts";
import type { PlayerView } from "./party.ts";

export function MagicPanel({
  v,
  level,
  disabled,
  send,
}: {
  v: PlayerView;
  level: number;
  disabled: boolean;
  send: (cmd: GroupCommand) => Promise<unknown>;
}) {
  const s = v.sheet,
    c = v.combat!,
    ranks = v.ranks ?? [];
  const available = spells.filter(
    (x) =>
      x.classes.includes(s.className) &&
      ranks.some((n, i) => n > 0 && i >= x.rank - 1),
  );
  const [name, choose] = useState("");
  const spell = available.find((x) => x.name === name) ?? available[0];
  const [power, setRank] = useState(0);
  const [shares, set] = useState<Record<string, number>>({});
  const left = 5 * level - Object.values(shares).reduce((a, b) => a + b, 0);
  const rank =
    spell && power >= spell.rank && ranks[power - 1]
      ? power
      : spell
        ? ranks.findIndex((n, i) => n > 0 && i >= spell.rank - 1) + 1
        : 0;
  const dice = spell ? groupDice(spell, rank) : [];
  const targets = spell ? candidates(c, !!spell.heal) : [];
  const channel =
    s.className === "Chierico" &&
    (feature(s, level)?.max ?? 0) > (s.abilityUses ?? 0);
  return (
    <>
      {spell && (
        <details>
          <summary>Magie di gruppo · {available.length}</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void send({
                type: "area",
                spell: spell.name,
                rank,
                targets: data.getAll("victim").map(String),
                ...(s.dice === "physical"
                  ? { physical: data.getAll("groupDie").map(Number) }
                  : {}),
              });
            }}
          >
            <fieldset disabled={disabled}>
              <label>
                Magia di gruppo
                <select
                  value={spell.name}
                  onChange={(e) => {
                    choose(e.target.value);
                    setRank(0);
                  }}
                >
                  {available.map((x) => (
                    <option key={x.name}>{x.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Slot di gruppo
                <select
                  value={rank}
                  onChange={(e) => setRank(Number(e.target.value))}
                >
                  {ranks.map((n, i) =>
                    n > 0 && i + 1 >= spell.rank ? (
                      <option key={i} value={i + 1}>
                        {i + 1}° · {n} disponibili
                      </option>
                    ) : null,
                  )}
                </select>
              </label>
              <p className="table-tip">
                {spell.shape} · {dice.filter((n) => n === spell.die).length}d
                {spell.die}
                {spell.ice ? " + 4d6" : ""}
                {spell.heal ? " + modificatore" : " · DES per dimezzare"}
              </p>
              <p>
                Concorda l’area col master e seleziona{" "}
                {spell.heal ? "fino a sei alleati feriti" : "i nemici colpiti"}.
                Un lancio consuma uno slot e conclude il turno.
              </p>
              <div key={spell.name + rank}>
                {targets.map((f) => (
                  <label key={f.id}>
                    <input type="checkbox" name="victim" value={f.id} />{" "}
                    {f.name} · {f.hp}/{f.maxHp} PF
                  </label>
                ))}
                {!targets.length ? (
                  <p>Nessun bersaglio disponibile.</p>
                ) : (
                  s.dice === "physical" &&
                  dice.map((d, i) => (
                    <label key={i}>
                      Magia · dado {i + 1} d{d}
                      <input
                        type="number"
                        inputMode="numeric"
                        name="groupDie"
                        min={1}
                        max={d}
                        required
                      />
                    </label>
                  ))
                )}
              </div>
              <button disabled={!targets.length}>Lancia magia di gruppo</button>
            </fieldset>
          </form>
        </details>
      )}
      {channel && (
        <details>
          <summary>Preservare la vita</summary>
          <p>
            Solo per il dominio della Vita. Conferma col master gli alleati
            entro 9 m. Usi Incanalare divinità e curi fino a metà dei PF
            massimi.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send({
                type: "preserve",
                shares: Object.entries(shares)
                  .filter(([, n]) => n > 0)
                  .map(([id, hp]) => ({ id, hp })),
              });
            }}
          >
            <fieldset disabled={disabled}>
              {c.fighters
                .filter((f) => allowance(f) > 0)
                .map((f) => (
                  <label key={f.id}>
                    {f.name} · massimo +{allowance(f)} PF
                    <input
                      type="number"
                      min={0}
                      max={allowance(f)}
                      inputMode="numeric"
                      onChange={(e) =>
                        set({ ...shares, [f.id]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
              {!c.fighters.some((f) => allowance(f) > 0) && (
                <p>Nessun alleato sotto metà dei PF.</p>
              )}
              <p role="status">PF da distribuire · {left}</p>
              <button disabled={left < 0 || left === level * 5}>
                Distribuisci cure
              </button>
            </fieldset>
          </form>
        </details>
      )}
    </>
  );
}
