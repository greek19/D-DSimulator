import { canBlur, savingFocus } from "./focus.ts";
import { feature } from "./features.ts";
import type { PlayerCommand, PlayerView } from "./party.ts";
import { levelOf } from "./progression.ts";
import { profile } from "./rules.ts";

export function Features({
  v,
  seat,
  available,
  canAct,
  send,
}: {
  v: PlayerView;
  seat: number;
  available: boolean;
  canAct: boolean;
  send: (cmd: PlayerCommand) => Promise<boolean | undefined>;
}) {
  const lv = levelOf(v.xp),
    s = v.sheet,
    st = profile(s, true, lv),
    f = feature(s, lv),
    ranks = v.ranks ?? [];
  const left = f ? f.max - (s.abilityUses ?? 0) : 0;
  const hp = v.health?.[seat] ?? 0;
  const self = v.combat?.fighters.find((m) => m.seat === seat);
  const blocked = !!v.pendingCheck || !!v.dmWork || !hp || !available;
  const allowPower =
    canAct || (f?.id === "recovery" && !v.combat && s.recoveryReady);
  const wounded =
    v.health
      ?.map((n, i) => (v.maxHealth?.[i] ?? 0) - n)
      .map((missing, i) => ({ missing, i }))
      .filter((x) => x.missing > 0 && !v.dead?.[x.i]) ?? [];
  const recover = st.ranks.flatMap((n, i) =>
    i >= 5 ? [] : Array<number>(Math.max(0, n - (ranks[i] ?? 0))).fill(i + 1),
  );
  return (
    <>
      {self?.focus && (
        <article>
          <b>Concentrazione · {self.focus.name}</b>
          <p>
            Fino al tuo turno nel round {self.focus.until}, al massimo fino alla
            fine dello scontro. Un nuovo incantesimo a concentrazione lo
            sostituisce.
          </p>
          {self.focus.dc && savingFocus(v.combat)?.seat === seat && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  type: "focusSave",
                  ...(s.dice === "physical"
                    ? {
                        physical: Number(
                          new FormData(e.currentTarget).get("cos"),
                        ),
                      }
                    : {}),
                });
              }}
            >
              <p>Salvezza su Costituzione · CD {self.focus.dc}</p>
              {s.dice === "physical" && (
                <label>
                  Concentrazione · d20
                  <input type="number" min={1} max={20} name="cos" required />
                </label>
              )}
              <button className="gold" disabled={blocked}>
                Tira per mantenere la concentrazione
              </button>
            </form>
          )}
          <button
            disabled={
              blocked ||
              (!!savingFocus(v.combat) && savingFocus(v.combat)?.seat !== seat)
            }
            onClick={() => void send({ type: "focusStop" })}
          >
            Interrompi concentrazione
          </button>
        </article>
      )}
      {v.combat && canBlur(s) && st.ranks.length >= 2 && (
        <details>
          <summary>Sfocatura · concentrazione</summary>
          <p>
            Gli attacchi contro di te hanno svantaggio per 10 round. Consuma lo
            slot disponibile più basso dal secondo livello.
          </p>
          <button
            disabled={
              blocked ||
              !canAct ||
              !!v.combat.extra ||
              !ranks.slice(1).some(Boolean)
            }
            onClick={() =>
              void send({
                type: "useSlot",
                name: "Sfocatura",
                blur: true,
                rank: ranks.findIndex((n, i) => i >= 1 && n > 0) + 1,
              })
            }
          >
            Lancia Sfocatura
          </button>
        </details>
      )}
      {f && (
        <details>
          <summary>
            {f.name} ·{" "}
            {Number.isFinite(left) ? left + "/" + f.max : "illimitato"}
          </summary>
          <p>
            {f.hint}{" "}
            {Number.isFinite(left) &&
              "Recupero con riposo " + (f.short ? "breve o lungo." : "lungo.")}
          </p>
          <form
            key={v.revision}
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              await send({
                type: "feature",
                ...(data.has("amount")
                  ? { amount: Number(data.get("amount")) }
                  : {}),
                ...(data.has("ally")
                  ? { target: Number(data.get("ally")) }
                  : {}),
                ...(data.has("die")
                  ? { physical: [Number(data.get("die"))] }
                  : {}),
                ...(data.has("detail")
                  ? { detail: String(data.get("detail")) }
                  : {}),
                ...(data.has("restore")
                  ? { ranks: data.getAll("restore").map(Number) }
                  : {}),
              });
            }}
          >
            <fieldset disabled={blocked || !allowPower || left < 1}>
              {f.id === "wind" &&
                (hp >= st.hp ? (
                  <p>I tuoi PF sono al massimo.</p>
                ) : (
                  <>
                    {s.dice === "physical" && (
                      <label>
                        Recupero · d10
                        <input
                          name="die"
                          type="number"
                          min={1}
                          max={10}
                          required
                        />
                      </label>
                    )}
                    <button>Recupera PF</button>
                  </>
                ))}
              {f.id === "rage" &&
                (!v.combat ? (
                  <p>Disponibile in combattimento.</p>
                ) : self?.rage ? (
                  <p>Ira in corso.</p>
                ) : st.gear?.heavy ? (
                  <p>Rimuovi l’armatura pesante prima dello scontro.</p>
                ) : (
                  <button>Entra in ira</button>
                ))}
              {f.id === "hands" &&
                (!wounded.length ? (
                  <p>Nessun alleato ferito.</p>
                ) : (
                  <>
                    <label>
                      Cura
                      <select name="ally">
                        {wounded.map(({ i, missing }) => (
                          <option key={i} value={i}>
                            {v.names?.[i] ?? "Posto " + (i + 1)} · mancano{" "}
                            {missing} PF
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      PF da restituire
                      <input
                        type="number"
                        min={1}
                        max={left}
                        required
                        defaultValue="1"
                        name="amount"
                      />
                    </label>
                    <button disabled={!!v.combat?.extra}>Imponi le mani</button>
                  </>
                ))}
              {f.id === "recovery" &&
                (!s.recoveryReady || !!v.combat ? (
                  <p>Disponibile dopo un riposo breve.</p>
                ) : !recover.length ? (
                  <p>Nessuno slot da recuperare.</p>
                ) : (
                  <>
                    <p>
                      Seleziona fino a {Math.ceil(lv / 2)} livelli complessivi.
                    </p>
                    {recover.map((n, i) => (
                      <label key={i}>
                        <input name="restore" type="checkbox" value={n} /> Slot
                        di {n}° livello
                      </label>
                    ))}
                    <button>Recupera gli slot scelti</button>
                  </>
                ))}
              {f.id === "record" && (
                <>
                  <p>
                    Il contatore registra la spesa. Il master risolve l’effetto
                    e il turno.
                  </p>
                  <label>
                    Costo
                    <input
                      name="amount"
                      type="number"
                      min={1}
                      max={Math.min(100, left)}
                      required
                      defaultValue="1"
                    />
                  </label>
                  <label>
                    Effetto nel diario
                    <input name="detail" required maxLength={100} />
                  </label>
                  <button>Registra spesa</button>
                </>
              )}
            </fieldset>
          </form>
        </details>
      )}
      {ranks.length > 0 && (
        <details>
          <summary>Altri incantesimi · {v.slots} slot</summary>
          <p>
            Per le magie con effetto arbitrato dal master. Il lancio spende lo
            slot e, in combattimento, conclude il turno.
          </p>
          <form
            key={v.revision}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void send({
                type: "useSlot",
                name: String(data.get("spell")),
                ...(data.get("rounds")
                  ? { rounds: Number(data.get("rounds")) }
                  : {}),
                rank: Number(data.get("rank")),
              });
            }}
          >
            <fieldset
              disabled={blocked || !canAct || !v.slots || !!v.combat?.extra}
            >
              <label>
                Nome incantesimo
                <input name="spell" required maxLength={80} />
              </label>
              <label>
                Slot da consumare
                <select name="rank">
                  {ranks.map((n, i) =>
                    n > 0 ? (
                      <option key={i} value={i + 1}>
                        {i + 1}° · {n} rimasti
                      </option>
                    ) : null,
                  )}
                </select>
              </label>
              {v.combat && (
                <label>
                  Round di concentrazione
                  <input
                    type="number"
                    name="rounds"
                    min={1}
                    max={14400}
                    placeholder="Lascia vuoto se non richiesta"
                  />
                </label>
              )}
              <button>Consuma slot e annota</button>
            </fieldset>
          </form>
        </details>
      )}
    </>
  );
}
