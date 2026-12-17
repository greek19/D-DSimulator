import { useState } from "react";
import {
  campaignPrompt,
  practiceMinutes,
  parseCampaign,
  type CampaignSettings,
  type GeneratedCampaign,
} from "./campaignGenerator.ts";
import { ProceduralCampaignGenerator } from "./proceduralCampaign.ts";
import { RemoteCampaignGenerator } from "./remoteCampaign.ts";
import { defaultSettings, resizePlayers } from "./sessionSetup.ts";
import { LobbyStep } from "./Lobby";
import type { HostAccess } from "./lobby.ts";
import { remoteAvailable } from "./lobbyTransport.ts";

type Props = {
  settings: CampaignSettings;
  change: (settings: CampaignSettings) => void;
  begin: (
    generated: GeneratedCampaign,
    host?: HostAccess,
    code?: string,
  ) => Promise<void>;
};
function Choice<T extends string>({
  title,
  value,
  options,
  change,
}: {
  title: string;
  value: T;
  options: { value: T; title: string; description: string }[];
  change: (value: T) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend>{title}</legend>
      <div className="choice-grid">
        {options.map((o) => (
          <label
            key={o.value}
            className={"choice" + (o.value === value ? " selected" : "")}
          >
            <input
              type="radio"
              name={title}
              checked={o.value === value}
              onChange={() => change(o.value)}
            />
            <span>
              <strong>{o.title}</strong>
              <small>{o.description}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function Setup({ settings: s, change, begin }: Props) {
  const [prompt, setPrompt] = useState("");
  const [lobby, setLobby] = useState(false);
  const [practice, setPractice] = useState<CampaignSettings>();
  function startPractice() {
    setPractice({
      ...defaultSettings(),
      players: ["Giocatore 1", "Giocatore 2"],
      hours: practiceMinutes / 60,
      practice: true,
    });
    setGenerationMode("ai");
    setLobby(true);
  }
  const [generation, setGeneration] = useState<{
    settings: CampaignSettings;
    host?: HostAccess;
  }>();
  const [busy, setBusy] = useState(false);
  const [aiCode, setAiCode] = useState("");
  const [generationMode, setGenerationMode] = useState<
    "procedural" | "ai" | "manual"
  >("procedural");
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const patch = (p: Partial<CampaignSettings>) => change({ ...s, ...p });
  const back = () => {
    setPrompt("");
    setRaw("");
    setError("");
    setNotice("");
    setAiCode("");
    setLobby(!!generation?.host);
    setGeneration(undefined);
  };
  function prepare(names: string[], host?: HostAccess) {
    try {
      const next = { ...(practice ?? s), players: names };
      const p = campaignPrompt(next);
      setGeneration({ settings: next, host });
      setPrompt(p);
      setLobby(false);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  async function tryTable() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const game = await new ProceduralCampaignGenerator().generate({
        ...defaultSettings(),
        players: ["Luna", "Ivo"],
        theme: "Mare",
        hours: 2,
      });
      await begin(game);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function generate() {
    if (busy || !generation) return;
    setBusy(true);
    setError("");
    setNotice(
      generationMode === "ai"
        ? "Il Dungeon Master sta creando la campagna…"
        : "Preparazione dell’avventura…",
    );
    try {
      const generator =
        generationMode === "ai"
          ? new RemoteCampaignGenerator(aiCode)
          : new ProceduralCampaignGenerator();
      const generated = await generator.generate(generation.settings);
      await begin(
        generated,
        generation.host,
        generationMode === "ai" ? aiCode : undefined,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setNotice("");
    } finally {
      setBusy(false);
    }
  }
  if (lobby)
    return (
      <LobbyStep
        settings={practice ?? s}
        names={(practice ?? s).players}
        back={() => {
          setLobby(false);
          if (practice) {
            setPractice(undefined);
            setGenerationMode("procedural");
          }
        }}
        next={prepare}
        skip={() => prepare(s.players)}
      />
    );
  return (
    <main className="setup">
      <section>
        <article className="setup-hero">
          <small>NUOVA PARTITA · {prompt ? "03 / 03" : "01 / 03"}</small>
          <h2>{prompt ? "Il mondo prende forma" : "Prepara il tuo tavolo"}</h2>
          <p>
            {prompt
              ? "Scegli come generare la storia e la mappa. I personaggi pronti saranno mantenuti."
              : "Scegli come giocare. Non devi scrivere una storia né disegnare una mappa."}
          </p>
          {!prompt && (
            <>
              {remoteAvailable && (
                <>
                  <button type="button" className="gold" disabled={busy} onClick={startPractice}>
                    Prova guidata online con AI
                  </button>
                  <p>Per due principianti su dispositivi separati. Personaggi pronti, un solo obiettivo e 15–20 minuti di gioco. Serve il codice privato AI.</p>
                </>
              )}
              <button
                type="button"
                className="gold"
                disabled={busy}
                onClick={tryTable}
              >
                Prova semplificata sul tablet
              </button>
              <p>
                Il faro delle nebbie · 2 personaggi pronti · tutorial e dadi
                digitali. Giocate a turno sullo stesso schermo, senza codice AI.
                Per usare i telefoni, configura la lobby qui sotto.
              </p>
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </article>
        {!prompt ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                campaignPrompt(s);
                setLobby(true);
                setError("");
              } catch (e) {
                setError(e instanceof Error ? e.message : String(e));
              }
            }}
          >
            <article>
              <Choice
                title="Regolamento"
                value={s.rules}
                change={(rules) => patch({ rules })}
                options={[
                  {
                    value: "simplified",
                    title: "Semplificato",
                    description: "Poche regole, ideale per iniziare.",
                  },
                  {
                    value: "5e",
                    title: "D&D 5e",
                    description:
                      "SRD 5.1 · 12 classi, livelli 1–20, competenze, salvezze e incontri rapidi.",
                  },
                ]}
              />
              <Choice
                title="Assistenza"
                value={s.assistance}
                change={(assistance) => patch({ assistance })}
                options={[
                  {
                    value: "tutorial",
                    title: "Tutorial",
                    description: "Spiegazioni passo per passo.",
                  },
                  {
                    value: "guided",
                    title: "Guidata",
                    description: "Suggerimenti quando devi decidere.",
                  },
                  {
                    value: "free",
                    title: "Libera",
                    description: "Meno indicazioni, più autonomia.",
                  },
                ]}
              />
              <Choice
                title="Durata"
                value={s.duration}
                change={(duration) => patch({ duration })}
                options={[
                  {
                    value: "one-shot",
                    title: "One-shot",
                    description: "Una storia in una sola sessione.",
                  },
                  {
                    value: "multi-session",
                    title: "Campagna",
                    description: "Una storia distribuita su più incontri.",
                  },
                ]}
              />
              <label>
                Ore previste per sessione{" "}
                <input
                  type="number"
                  min="1"
                  max="12"
                  step="0.5"
                  required
                  value={Number.isFinite(s.hours) ? s.hours : ""}
                  onChange={(e) => patch({ hours: e.target.valueAsNumber })}
                />
              </label>
            </article>
            <article>
              <small>IL GRUPPO</small>
              <label>
                Numero di giocatori{" "}
                <select
                  value={s.players.length}
                  onChange={(e) =>
                    change(resizePlayers(s, Number(e.target.value)))
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </label>
              <p>
                Puoi lasciare i nomi provvisori. Nella lobby ogni giocatore
                potrà preparare il proprio personaggio.
              </p>
              <div className="player-grid">
                {s.players.map((name, i) => (
                  <label key={i}>
                    Giocatore {i + 1}
                    <input
                      required
                      maxLength={40}
                      value={name}
                      onChange={(e) =>
                        patch({
                          players: s.players.map((n, j) =>
                            j === i ? e.target.value : n,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </article>
            <article>
              <Choice
                title="Dadi"
                value={s.dice}
                change={(dice) => patch({ dice })}
                options={[
                  {
                    value: "digital",
                    title: "Digitali",
                    description: "Lancio animato sullo schermo.",
                  },
                  {
                    value: "physical",
                    title: "Fisici",
                    description: "Lancia i tuoi dadi e inserisci il risultato.",
                  },
                ]}
              />
              <Choice
                title="Narrazione"
                value={s.narration}
                change={(narration) => patch({ narration })}
                options={[
                  {
                    value: "text",
                    title: "Testo",
                    description: "Leggi la narrazione sul tablet.",
                  },
                  {
                    value: "voice",
                    title: "Voce e testo",
                    description:
                      "Ascolta prologo ed eventi con la voce del dispositivo.",
                  },
                ]}
              />
              <label>
                Atmosfera desiderata (facoltativa)
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Lascia vuoto per farti sorprendere dal master"
                  value={s.theme}
                  onChange={(e) => patch({ theme: e.target.value })}
                />
              </label>
            </article>
            <button className="gold setup-next">Apri lobby →</button>
          </form>
        ) : (
          <article>
            <small>GENERA LA CAMPAGNA</small>
            <h2>{practice ? "Avvia la prova guidata con AI" : "La tua prossima avventura"}</h2>
            {!practice && <fieldset disabled={busy}>
              <Choice
                title="Motore narrativo"
                value={generationMode}
                change={setGenerationMode}
                options={[
                  {
                    value: "procedural",
                    title: "Avventura pronta",
                    description: "Tre avventure fantasy pronte da giocare.",
                  },
                  {
                    value: "ai",
                    title: "Dungeon Master AI",
                    description:
                      "Storia originale generata da Groq con il tuo codice privato.",
                  },
                  {
                    value: "manual",
                    title: "Importa da ChatGPT",
                    description: "Alternativa manuale tramite JSON.",
                  },
                ]}
              />
            </fieldset>}
            {generationMode === "ai" && (
              <>
                <label>
                  Codice privato AI
                  <input
                    type="password"
                    autoComplete="off"
                    maxLength={200}
                    disabled={busy}
                    value={aiCode}
                    onChange={(e) => setAiCode(e.target.value)}
                  />
                </label>
                <p>
                  Le impostazioni e, durante il gioco, le vostre azioni saranno inviate a Groq. Non inserire
                  dati personali nelle azioni o nel tema. I nomi dei personaggi non vengono
                  inviati al provider. Le note e la memoria del master sono
                  cifrate dal server.
                </p>
              </>
            )}
            {generationMode === "procedural" && (
              <p>
                Tre scenari iniziali con percorsi ramificati e durata adattata.
                Il tema seleziona uno scenario compatibile quando riconosciuto;
                non è una storia generata da AI.
              </p>
            )}
            {generationMode !== "manual" ? (
              <>
                <p role="status">{notice}</p>
                <nav>
                  <button disabled={busy} onClick={back}>
                    ← {generation?.host ? "Lobby" : "Impostazioni"}
                  </button>
                  <button
                    className="gold"
                    disabled={
                      busy || (generationMode === "ai" && !aiCode.trim())
                    }
                    onClick={() => void generate()}
                  >
                    {busy ? "Generazione…" : "Genera e avvia la partita"}
                  </button>
                </nav>
              </>
            ) : (
              <>
                <p>
                  La risposta può contenere segreti del master: esegui questa
                  prova senza mostrarla ai giocatori. Online le note sono
                  cifrate dal server. In locale le note importate vengono
                  scartate.
                </p>
                <label>
                  Prompt per il Dungeon Master
                  <textarea
                    readOnly
                    rows={7}
                    value={prompt}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </label>
                <nav>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(prompt);
                        setNotice("Prompt copiato.");
                      } catch {
                        setNotice("Seleziona il prompt e copialo manualmente.");
                      }
                    }}
                  >
                    Copia prompt
                  </button>
                  <a
                    href="https://chatgpt.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Apri ChatGPT ↗
                  </a>
                </nav>
                <p role="status">{notice}</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (busy) return;
                    setBusy(true);
                    setError("");
                    try {
                      await begin(
                        parseCampaign(raw, generation?.settings ?? s),
                        generation?.host,
                      );
                    } catch (e) {
                      setError(e instanceof Error ? e.message : String(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label>
                    Risposta JSON generata
                    <textarea
                      required
                      rows={8}
                      maxLength={100000}
                      value={raw}
                      onChange={(e) => setRaw(e.target.value)}
                      placeholder="Incolla la risposta del Dungeon Master"
                    />
                  </label>
                  <nav>
                    <button type="button" disabled={busy} onClick={back}>
                      ← {generation?.host ? "Lobby" : "Impostazioni"}
                    </button>
                    <button className="gold" disabled={busy}>
                      {busy ? "Avvio…" : "Avvia la partita"}
                    </button>
                  </nav>
                </form>
              </>
            )}
          </article>
        )}
        {prompt && error && (
          <p className="setup-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <aside>
        <small>RIEPILOGO TAVOLO</small>
        <h2>{practice ? "Prova guidata" : s.duration === "one-shot" ? "One-shot" : "Campagna"}</h2>
        <p>
          {practice ? "2 giocatori · 15–20 minuti" : `${s.players.length} giocatori · ${Number.isFinite(s.hours) ? s.hours : "—"} ore/sessione`}
        </p>
        <p>
          {!practice && s.rules === "5e" ? "5e · SRD 5.1" : "Regole semplificate"} ·{" "}
          {practice || s.assistance === "tutorial"
            ? "Tutorial"
            : s.assistance === "guided"
              ? "Guidata"
              : "Libera"}
        </p>
        <p>
          Dadi {practice || s.dice === "digital" ? "digitali" : "fisici"} ·{" "}
          {!practice && s.narration === "voice" ? "Voce e testo" : "Testo"}
        </p>
        <hr />
        <small>COME INIZIARE</small>
        <p>
          {practice
            ? "Il Master AI spiega cosa fare a ogni turno e invia le eventuali richieste di tiro alla scheda del giocatore."
            : "Apri la lobby e mostra un QR a ciascun giocatore. Per giocare sul solo tablet scegli Continua senza lobby. Puoi usare un’avventura pronta o il master AI con codice privato."}
        </p>
      </aside>
    </main>
  );
}
