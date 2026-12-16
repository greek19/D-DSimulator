import { useState } from "react";
import { levelOf, thresholds, proficiency } from "./progression.ts";
import { abilities } from "./lobby.ts";
import type { HostCommand, PlayerCommand } from "./party.ts";

export function Track({ xp = 0 }: { xp?: number }) {
  const level = levelOf(xp),
    next = thresholds[level],
    base = thresholds[level - 1];
  return (
    <div className="xp-track">
      <header>
        <b>Livello {level}</b>
        <span>{xp.toLocaleString("it-IT")} PE</span>
      </header>
      {next && (
        <progress
          aria-label="Verso il prossimo livello"
          max={next - base}
          value={xp - base}
        />
      )}
      <div>
        Competenza +{proficiency(level)} ·{" "}
        {next
          ? (next - xp).toLocaleString("it-IT") +
            " PE al livello " +
            (level + 1)
          : "Livello massimo"}
      </div>
    </div>
  );
}
export function Advance({
  xp = 0,
  disabled,
  act,
}: {
  xp?: number;
  disabled: boolean;
  act: (cmd: HostCommand) => Promise<boolean>;
}) {
  const level = levelOf(xp),
    next = thresholds[level];
  const [mode, choose] = useState("milestone");
  const [pe, type] = useState("");
  const amount = mode === "milestone" ? next - xp : Number(pe);
  const valid =
    amount > 0 && Number.isSafeInteger(amount) && amount <= thresholds[19] - xp;
  return (
    <details>
      <summary>Progressione del gruppo · livello {level}</summary>
      <Track xp={xp} />
      {next && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (
              valid &&
              (await act({
                type: "award",
                amount,
                reason: String(new FormData(form).get("reason")),
              }))
            ) {
              form.reset();
              type("");
            }
          }}
        >
          <fieldset disabled={disabled}>
            <label>
              Avanzamento
              <select
                aria-label="Avanzamento"
                value={mode}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="milestone">
                  Traguardo · livello successivo
                </option>
                <option value="xp">Punti esperienza</option>
              </select>
            </label>
            {mode === "xp" && (
              <label>
                PE per personaggio
                <input
                  required
                  type="number"
                  min={1}
                  max={thresholds[19] - xp}
                  value={pe}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
            )}
            <label>
              Traguardo raggiunto
              <input
                required
                maxLength={120}
                name="reason"
                placeholder="Es. La locanda è al sicuro"
              />
            </label>
            <p>
              I PE si applicano a tutti. I danni subiti e gli slot già usati
              restano registrati. L’assegnazione è definitiva.
            </p>
            <button className="gold" disabled={!valid}>
              {valid
                ? "Assegna " + amount + " PE · livello " + levelOf(xp + amount)
                : "Assegna PE"}
            </button>
          </fieldset>
        </form>
      )}
    </details>
  );
}
export function Improve({
  scores,
  count,
  disabled,
  send,
}: {
  scores: number[];
  count: number;
  disabled: boolean;
  send: (cmd: PlayerCommand) => Promise<boolean | undefined>;
}) {
  const [first, select] = useState(scores.findIndex((n) => n < 20));
  const [second, pick] = useState(-1);
  const width = (i: number) =>
    scores[i] + Number(first === i) + Number(second === i);
  if (!count) return null;
  return (
    <article>
      <small>
        NUOVO LIVELLO · {count} {count === 1 ? "AUMENTO" : "AUMENTI"}
      </small>
      <h2>Migliora la scheda</h2>
      <p>
        Assegna due punti, anche alla stessa caratteristica. Il limite è 20. La
        scelta è definitiva.
      </p>
      <fieldset disabled={disabled}>
        {[first, second].map((n, j) => (
          <label key={j}>
            Punto {j + 1}
            <select
              value={n}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (j) pick(val);
                else {
                  select(val);
                  pick(-1);
                }
              }}
            >
              <option value="-1" disabled>
                Scegli
              </option>
              {abilities.map((a, i) => (
                <option
                  key={i}
                  value={i}
                  disabled={scores[i] + Number(j === 1 && first === i) >= 20}
                >
                  {a} · {scores[i]}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p>
          {abilities
            .map((a, i) =>
              width(i) > scores[i]
                ? a + " " + scores[i] + " → " + width(i)
                : "",
            )
            .filter(Boolean)
            .join(" · ")}
        </p>
        <button
          disabled={first < 0 || second < 0}
          onClick={() => void send({ type: "improve", pair: [first, second] })}
        >
          Conferma aumenti
        </button>
      </fieldset>
    </article>
  );
}
