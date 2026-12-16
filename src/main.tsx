import { useState, useRef, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { generate, step, won, type Session } from "./game.ts";
import { roll } from "./dice.ts";
import { MapBoard } from "./Map";
import "./style.css";

function Check({ play }: { play: (n: number) => void }) {
  return (
    <>
      <button className="gold" onClick={() => play(roll(1, 20).total)}>
        Tira il d20
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          play(Number(new FormData(e.currentTarget).get("die")));
        }}
      >
        <label>
          Dado fisico{" "}
          <input name="die" type="number" min="1" max="20" required />
        </label>
        <button>Conferma tiro</button>
      </form>
    </>
  );
}
function Crypt() {
  const [phase, set] = useState("start"),
    [result, save] = useState("");
  const search = phase === "search";
  return (
    <article>
      <h2>La cripta delle maree</h2>
      <b>Lia · Indagare +3 · Forza +2</b>
      <output>{result}</output>
      {phase === "start" ? (
        <>
          <p>
            La marea sale. Una porta di bronzo blocca il passaggio. Impronte
            bagnate costeggiano il muro.
          </p>
          <nav>
            <button onClick={() => set("search")}>Segui le impronte</button>
            <button onClick={() => set("force")}>Forza la porta</button>
          </nav>
        </>
      ) : search || phase === "force" ? (
        <>
          <p>Raggiungi 12 con il dado e il bonus +{search ? 3 : 2}.</p>
          <Check
            play={(d) => {
              const bonus = search ? 3 : 2,
                pass = d + bonus >= 12;
              save(
                d +
                  " + " +
                  bonus +
                  " = " +
                  (d + bonus) +
                  (pass
                    ? " · Successo"
                    : " · Prova fallita. Un passo risuona a vuoto."),
              );
              set(pass && !search ? "loud" : "stone");
            }}
          />
        </>
      ) : phase === "stone" ? (
        <>
          <p>Una pietra oscilla vicino al muro.</p>
          <button onClick={() => set("key")}>Solleva la pietra</button>
        </>
      ) : phase === "key" ? (
        <>
          <p>
            Trovi la chiave. Quando il risultato è certo puoi agire senza
            tirare.
          </p>
          <button onClick={() => set("quiet")}>Usa la chiave</button>
        </>
      ) : (
        <p>
          {phase === "quiet"
            ? "Entrate in silenzio. Il custode dorme."
            : "La porta cede con un boato. Il custode si sveglia."}{" "}
          Fine del tutorial.
        </p>
      )}
      <hr />
      <button
        onClick={() => {
          set("start");
          save("");
        }}
      >
        Ricomincia
      </button>
    </article>
  );
}
function FreeDice() {
  const [result, set] = useState("");
  return (
    <>
      <h2>Tiro libero</h2>
      <p>Non modifica la partita.</p>
      <nav>
        {[4, 6, 8, 10, 12, 20].map((n) => (
          <button
            key={n}
            onClick={() => set("d" + n + " → " + roll(1, n).total)}
          >
            d{n}
          </button>
        ))}
      </nav>
      <output aria-live="polite">{result}</output>
    </>
  );
}
function Panel({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      {children}
      <hr />
      <button onClick={close}>Chiudi</button>
    </dialog>
  );
}
function App() {
  const [mode, setMode] = useState(false),
    [players, count] = useState(2);
  const [s, update] = useState<Session>(),
    [preview, show] = useState(true);
  const [panel, open] = useState<ReactNode>(null);
  function prepare() {
    update(generate(mode, players));
    show(true);
  }
  const n = s?.history.length ?? 0,
    end = n === 4;
  function select(id: number) {
    if (!s) return;
    const o = s.nodes[id];
    open(
      <>
        <small>{o.name}</small>
        <h2>{o.action}</h2>
        <p>
          Serve {o.dc} o più con il bonus +3. In palio {o.dc === 14 ? 2 : 1} ✧.
        </p>
        <Check
          play={(d) => {
            const next = structuredClone(s);
            step(next, id, d);
            update(next);
            open(null);
          }}
        />
      </>,
    );
  }
  return (
    <>
      <header>
        <div>
          <small>✧　TAVOLO DEL MASTER</small>
          <h1>Il faro sommerso</h1>
        </div>
        <nav>
          <button
            onClick={() =>
              open(
                <>
                  <h2>Come giocare</h2>
                  <p>
                    Passate il tablet a turno. Scegliete un’isola dorata. Tirate
                    il dado a 20 facce e aggiungete 3. Se raggiungete la classe
                    difficoltà (CD), raccogliete luce.
                  </p>
                  <p>
                    CD 10 vale 1 luce, CD 14 ne vale 2. Il faro vale 1. Anche se
                    fallite avanzate. In modalità Sfida servono 4 luci in 4
                    turni.
                  </p>
                </>,
              )
            }
          >
            Regole
          </button>
          <button onClick={() => open(<FreeDice />)}>Dadi</button>
        </nav>
      </header>
      {!s ? (
        <article>
          <small>01　/　NUOVA PARTITA</small>
          <h2>Scegli la tua spedizione</h2>
          <p>
            La nebbia avvolge le isole. Raccogliete la luce per guidare a casa
            la flotta.
          </p>
          <label>
            <input
              type="radio"
              name="mode"
              checked={!mode}
              onChange={() => setMode(false)}
            />{" "}
            <b>Esplorazione</b> · Imparate insieme, senza rischio di sconfitta.
          </label>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode}
              onChange={() => setMode(true)}
            />{" "}
            <b>Sfida</b> · Raccogliete almeno 4 luci in 4 turni.
          </label>
          <label>
            Giocatori sul tablet　
            <select value={players} onChange={(e) => count(+e.target.value)}>
              {[1, 2, 3, 4].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <nav>
            <button onClick={() => open(<Crypt />)}>
              Tutorial della cripta
            </button>
            <button className="gold" onClick={prepare}>
              Genera mappa →
            </button>
          </nav>
        </article>
      ) : (
        <main>
          <section>
            <MapBoard s={s} preview={preview} select={select} />
            <nav>
              <span>
                {mode ? "Sfida" : "Esplorazione"} · {players} al tavolo
              </span>
              <button
                onClick={() => {
                  if (preview || end || confirm("Abbandonare la spedizione?"))
                    update(undefined);
                }}
              >
                {end ? "Nuova partita" : preview ? "Indietro" : "Esci"}
              </button>
            </nav>
          </section>
          <aside aria-live="polite">
            <small>
              {preview
                ? "02　/　MAPPA"
                : end
                  ? "RIEPILOGO"
                  : "TURNO " + (n + 1) + " DI 4"}
            </small>
            <h2>
              {preview
                ? "La vostra rotta"
                : end
                  ? won(s)
                    ? "Flotta in salvo"
                    : "La flotta torna al largo"
                  : "Giocatore " + ((n % players) + 1)}
            </h2>
            <b>
              ✧ {s.score} luci{mode ? " su 4 richieste" : ""}
            </b>
            <p>
              {preview
                ? "Dal porto al faro. Scegliete una delle due isole a ogni bivio."
                : end
                  ? "Spedizione conclusa."
                  : n === 3
                    ? "Tocca il faro per la prova finale."
                    : "Tocca una delle isole dorate. CD 10 vale 1 luce, CD 14 ne vale 2."}
            </p>
            {preview && (
              <nav>
                <button onClick={prepare}>Rigenera</button>
                <button className="gold" onClick={() => show(false)}>
                  Inizia
                </button>
              </nav>
            )}
            <hr />
            <b>Diario di bordo</b>
            {n ? (
              s.history
                .slice()
                .reverse()
                .map((t) => (
                  <p key={t.id}>
                    G{t.player} · {s.nodes[t.id].name}
                    <br />
                    {t.d} + 3 = {t.d + 3} ·{" "}
                    {t.gain ? "+" + t.gain + " ✧" : "Prova fallita"}
                  </p>
                ))
            ) : (
              <p>La flotta attende il segnale.</p>
            )}
          </aside>
        </main>
      )}
      {panel && <Panel close={() => open(null)}>{panel}</Panel>}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
