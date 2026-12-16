import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  apply,
  start,
  type Campaign,
  type Session,
  type Action,
} from "./game.ts";
import { roll } from "./dice.ts";
import { Die } from "./Die";
import { MapBoard } from "./Map";
import "./style.css";

const key = "table-v1";
const empty = (): Campaign => ({
  title: "",
  goal: "",
  players: [],
  zones: [{ name: "", description: "", parent: -1 }],
});
type Table = { draft: Campaign; session?: Session };
function load(): Table {
  try {
    return (
      JSON.parse(localStorage.getItem(key) ?? "null") ?? { draft: empty() }
    );
  } catch {
    return { draft: empty() };
  }
}
function Editor({
  c,
  change,
  begin,
}: {
  c: Campaign;
  change: (c: Campaign) => void;
  begin: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        begin();
      }}
    >
      <main>
        <section>
          <article>
            <small>01　/　CAMPAGNA</small>
            <label>
              Nome della campagna
              <input
                required
                value={c.title}
                onChange={(e) => change({ ...c, title: e.target.value })}
              />
            </label>
            <label>
              Obiettivo
              <input
                required
                value={c.goal}
                onChange={(e) => change({ ...c, goal: e.target.value })}
              />
            </label>
            <label>
              Giocatori · separati da virgole
              <input
                required
                value={c.players.join(",")}
                onChange={(e) =>
                  change({ ...c, players: e.target.value.split(",") })
                }
              />
            </label>
          </article>
          {c.zones.map((z, i) => {
            const patch = (p: Partial<typeof z>) =>
              change({
                ...c,
                zones: c.zones.map((v, j) => (j === i ? { ...z, ...p } : v)),
              });
            return (
              <article key={i}>
                <small>
                  {i ? "ZONA " + (i + 1) : "02　/　LUOGO DI PARTENZA"}
                </small>
                <label>
                  Nome del luogo
                  <input
                    required
                    maxLength={40}
                    value={z.name}
                    onChange={(e) => patch({ name: e.target.value })}
                  />
                </label>
                {i > 0 && (
                  <label>
                    Collegato a
                    <select
                      value={z.parent}
                      onChange={(e) => patch({ parent: +e.target.value })}
                    >
                      {c.zones.slice(0, i).map((v, j) => (
                        <option value={j} key={j}>
                          {v.name || "Zona " + (j + 1)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Descrizione della zona
                  <textarea
                    value={z.description}
                    onChange={(e) => patch({ description: e.target.value })}
                  />
                </label>
                {i > 0 && i === c.zones.length - 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      change({ ...c, zones: c.zones.slice(0, -1) })
                    }
                  >
                    Rimuovi ultima zona
                  </button>
                )}
              </article>
            );
          })}
          <nav>
            <button
              type="button"
              onClick={() =>
                change({
                  ...c,
                  zones: [
                    ...c.zones,
                    { name: "", description: "", parent: c.zones.length - 1 },
                  ],
                })
              }
            >
              + Aggiungi zona
            </button>
            <button className="gold">Avvia sessione →</button>
          </nav>
        </section>
        <aside>
          <small>ANTEPRIMA · {c.zones.length} ZONE</small>
          <h2>{c.title || "Nuova campagna"}</h2>
          <p>{c.goal}</p>
          {c.zones.map((z, i) => (
            <p key={i}>
              {i ? (c.zones[z.parent].name || "…") + " → " : "◆ "}
              {z.name || "…"}
            </p>
          ))}
          <hr />
          Definisci un luogo iniziale e aggiungi i collegamenti. La mappa si
          crea all’avvio. Dati salvati in questo browser.
        </aside>
      </main>
    </form>
  );
}
type Throw = Extract<Action, { type: "roll" }>;
function Roller({ record }: { record: (a: Throw) => void }) {
  const [physical, mark] = useState(false);
  const [sides, set] = useState(20),
    [a, save] = useState<Throw>(),
    [busy, lock] = useState(false),
    [serial, bump] = useState(0);
  return (
    <>
      <h2>Lancia un dado</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            manual = f.get("manual");
          const action: Throw = {
            type: "roll",
            sides,
            n: manual ? Number(manual) : roll(1, sides).total,
            bonus: Number(f.get("bonus")),
            dc: f.get("dc") ? Number(f.get("dc")) : null,
          };
          mark(!!manual);
          save(action);
          bump(serial + 1);
          lock(!manual);
          record(action);
        }}
      >
        <fieldset disabled={busy}>
          <nav>
            {[4, 6, 8, 10, 12, 20].map((n) => (
              <button
                type="button"
                className={sides === n ? "gold" : ""}
                onClick={() => {
                  set(n);
                  save(undefined);
                }}
                key={n}
              >
                d{n}
              </button>
            ))}
          </nav>
          <nav>
            <label>
              Bonus{" "}
              <input
                name="bonus"
                type="number"
                min="-99"
                max="99"
                defaultValue="0"
              />
            </label>
            <label>
              CD <input name="dc" type="number" min="1" max="99" />
            </label>
          </nav>
          <label>
            Tiro fisico facoltativo{" "}
            <input
              key={sides}
              name="manual"
              type="number"
              min="1"
              max={sides}
            />
          </label>
          <button className="gold">Tira o registra</button>
        </fieldset>
      </form>
      {a && (
        <>
          {!physical && (
            <Die
              key={serial}
              sides={a.sides}
              value={a.n}
              done={() => lock(false)}
            />
          )}
          <output aria-live="polite">
            {busy
              ? "Lancio…"
              : "d" +
                a.sides +
                " → " +
                a.n +
                " · Totale " +
                (a.n + a.bonus) +
                (a.dc === null
                  ? ""
                  : a.n + a.bonus >= a.dc
                    ? " · Successo"
                    : " · Fallimento")}
          </output>
        </>
      )}
    </>
  );
}
function App() {
  const [table, save] = useState(load),
    [warning, warn] = useState(""),
    [panel, open] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const { draft, session: s } = table;
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(table));
    } catch {
      warn("Salvataggio locale non disponibile.");
    }
  }, [table]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
  }, [panel]);
  function act(a: Action) {
    save((t) =>
      t.session && !t.session.ended
        ? { ...t, session: apply(t.session, a) }
        : t,
    );
  }
  return (
    <>
      <header>
        <div>
          <small>✧　TAVOLO DEL MASTER</small>
          <h1>{s ? s.campaign.title : "Crea campagna"}</h1>
        </div>
        <nav>
          <button onClick={() => open("rules")}>Regole</button>
          <button onClick={() => open("dice")}>Dadi</button>
        </nav>
      </header>
      {warning && <p role="alert">{warning}</p>}
      {!s ? (
        <Editor
          c={draft}
          change={(draft) => save({ draft })}
          begin={() => {
            try {
              save({
                draft,
                session: start({
                  ...draft,
                  players: draft.players.map((n) => n.trim()),
                }),
              });
              warn("");
              window.scrollTo(0, 0);
            } catch (e) {
              alert(String(e));
            }
          }}
        />
      ) : (
        <main>
          <MapBoard s={s} move={(id) => act({ type: "move", id })} />
          <aside>
            <small>{s.ended ? "RIEPILOGO" : "TURNO " + (s.turn + 1)}</small>
            <h2>
              {s.ended
                ? "Sessione conclusa"
                : s.campaign.players[s.turn % s.campaign.players.length]}
            </h2>
            <p>{s.campaign.goal}</p>
            {!s.ended ? (
              <>
                <button className="gold" onClick={() => act({ type: "next" })}>
                  Prossimo turno
                </button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = String(
                      new FormData(e.currentTarget).get("note"),
                    );
                    if (text.trim()) {
                      act({ type: "note", text });
                      e.currentTarget.reset();
                    }
                  }}
                >
                  <label>
                    Evento
                    <input name="note" required />
                  </label>
                  <button>Annota</button>
                </form>
              </>
            ) : (
              <nav>
                <button onClick={() => save({ draft })}>
                  Riapri configurazione
                </button>
                <button
                  onClick={() => {
                    if (confirm("Sostituire la campagna salvata?"))
                      save({ draft: empty() });
                  }}
                >
                  Nuova campagna
                </button>
              </nav>
            )}
            <hr />
            <b>Diario</b>
            {s.log.map((msg, i) => (
              <p key={i}>{msg}</p>
            ))}
          </aside>
        </main>
      )}
      {s && !s.ended && (
        <button
          onClick={() => {
            if (confirm("Concludere e passare al riepilogo?"))
              act({ type: "end" });
          }}
        >
          Concludi sessione
        </button>
      )}
      <dialog ref={dialog} onClose={() => open("")}>
        {panel === "dice" ? (
          <Roller record={act} />
        ) : (
          <>
            <h2>Guida al tavolo</h2>
            <p>
              Il simbolo ◆ indica la posizione del gruppo. Seleziona un luogo
              collegato per spostarti. Il master decide quando passare il turno.
            </p>
            <p>
              Per una prova scegli il d20, il bonus e la classe difficoltà (CD).
              Se il totale raggiunge la CD la prova riesce. Lascia vuota la CD
              per un tiro libero.
            </p>
          </>
        )}
        <form method="dialog">
          <button>Chiudi</button>
        </form>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
