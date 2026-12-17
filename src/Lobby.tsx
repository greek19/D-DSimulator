import { setupLink, prefill, practiceInvite, lobbyStorageKey } from "./invitation.ts";
import { profile } from "./rules.ts";
import type { CampaignSettings } from "./campaignGenerator.ts";
import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import {
  abilities,
  backgrounds,
  classes,
  species,
  standardArray,
  modifier,
  swapScore,
  replaceInvite,
  createAccess,
  readyNames,
  defaultSheet,
  validateSheet,
  type HostAccess,
  type LobbySnapshot,
  type Mode,
  type PlayerAccess,
  type Sheet,
} from "./lobby.ts";
import {
  remoteAvailable,
  transport,
  watchRoom,
  pollDelay,
} from "./lobbyTransport.ts";
import type { PlayerView } from "./party.ts";
import { PlayerGame } from "./PlayerGame";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export function QR({
  url,
  label = "QR di invito personale",
}: {
  url: string;
  label?: string;
}) {
  const matrix = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    return Array.from({ length: q.getModuleCount() }, (_, y) =>
      Array.from({ length: q.getModuleCount() }, (_, x) => q.isDark(y, x)),
    );
  }, [url]);
  const size = matrix.length + 8;
  return (
    <svg
      className="invite-qr"
      viewBox={"0 0 " + size + " " + size}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="white" />
      <path
        fill="black"
        d={matrix
          .flatMap((row, y) =>
            row.map((dark, x) =>
              dark ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z" : "",
            ),
          )
          .join("")}
      />
    </svg>
  );
}
function loadHost(names: string[], practice?: true): HostAccess | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(lobbyStorageKey(practice)) ?? "null");
    if (
      v &&
      JSON.stringify(v.names) === JSON.stringify(names) &&
      v.access?.invites?.length === names.length &&
      ["local", "remote"].includes(v.access.mode)
    )
      return v.access;
  } catch {}
  return undefined;
}
function trialSheet(seat: number) {
  return {
    ...defaultSheet("Giocatore " + (seat + 1)),
    characterName: seat === 0 ? "Luna" : "Ivo",
    className: classes[seat],
    ready: true,
  };
}
export function LobbyStep({
  names,
  back,
  next,
  skip,
  settings,
}: {
  settings: CampaignSettings;
  names: string[];
  back: () => void;
  next: (names: string[], host: HostAccess) => void;
  skip: () => void;
}) {
  const hostKey = lobbyStorageKey(settings.practice);
  const [host, setHost] = useState<HostAccess | undefined>(() =>
    loadHost(names, settings.practice),
  );
  const [snapshot, setSnapshot] = useState<LobbySnapshot>();
  const [seat, setSeat] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!host) return;
    let active = true;
    async function readRoom() {
      let failed = false;
      try {
        if (document.hidden) return;
        const result = await transport(host!.mode).host(host!);
        if (active) {
          setSnapshot(result);
          setError("");
        }
      } catch (e) {
        failed = true;
        if (active) {
          setError(errorText(e));
          setSnapshot(undefined);
        }
      }
      return active
        ? host!.mode === "remote"
          ? pollDelay("remote", failed)
          : 1800
        : undefined;
    }
    const stop = watchRoom(host, readRoom);
    return () => {
      active = false;
      stop();
    };
  }, [host]);
  async function create(mode: Mode) {
    setBusy(true);
    setError("");
    try {
      const a = createAccess(names.length, mode);
      const snap = await transport(mode).create(a, names);
      setSnapshot(snap);
      setHost(a);
      setSeat(0);
      try {
        localStorage.setItem(hostKey, JSON.stringify({ names, access: a }));
      } catch {
        setNotice(
          "Non è possibile conservare l’accesso host in questo browser.",
        );
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setHost(undefined);
    setSnapshot(undefined);
    setError("");
    setNotice("");
    try {
      localStorage.removeItem(hostKey);
    } catch {}
  }
  const link = host
    ? setupLink(window.location.href, host, seat, settings)
    : "";
  const ready = snapshot?.seats.filter((s) => s.ready).length ?? 0;
  return (
    <main className="setup">
      <section>
        <article className="setup-hero">
          <small>NUOVA PARTITA · 02 / 03</small>
          <h2>Riunisci il gruppo</h2>
          <p>
            {settings.practice
              ? "Mostra il QR di Luna al primo telefono e quello di Ivo al secondo. Tieni il tablet aperto sul tavolo del Master."
              : "Ogni giocatore ha un invito personale e prepara il proprio personaggio."}
          </p>
        </article>
        {!host ? (
          <article>
            <h2>Apri la lobby</h2>
            <p>
              {remoteAvailable
                ? "La lobby remota permette di usare telefoni separati."
                : "Il backend remoto non è ancora configurato. La prova locale usa più schede dello stesso browser, non telefoni separati."}
            </p>
            <nav>
              {remoteAvailable && (
                <button
                  className="gold"
                  disabled={busy}
                  onClick={() => void create("remote")}
                >
                  Crea lobby online
                </button>
              )}
              {!settings.practice && <button disabled={busy} onClick={() => void create("local")}>
                Prova locale
              </button>}
            </nav>
          </article>
        ) : (
          <article>
            <nav>
              <small>
                {host.mode === "remote"
                  ? "LOBBY ONLINE"
                  : "PROVA LOCALE · STESSO BROWSER"}
              </small>
              <button onClick={reset}>Cambia lobby</button>
            </nav>
            <h2>
              {ready} / {names.length} pronti
            </h2>
            <p>
              Codice tavolo: <strong>{host.id.toUpperCase()}</strong>
            </p>
            <div className="lobby-roster">
              {names.map((name, i) => {
                const s = snapshot?.seats.find((s) => s.seat === i);
                return (
                  <button
                    key={i}
                    aria-pressed={seat === i}
                    onClick={() => setSeat(i)}
                  >
                    <strong>{s?.playerName || name}</strong>
                    <span>
                      {s?.ready
                        ? "Pronto · " + s.characterName
                        : s?.characterName
                          ? "In preparazione"
                          : "In attesa"}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="invite-panel">
              <QR url={link} />
              <div>
                <h2>Invito · posto {seat + 1}</h2>
                <p>
                  {host.mode === "remote"
                    ? "Scansiona il QR con il telefono assegnato."
                    : "Apri il link in una nuova scheda dello stesso browser. Un altro dispositivo non può accedere alla lobby locale."}
                </p>
                <p>
                  Non condividere questo invito con altri giocatori: consente di
                  modificare questa scheda.
                </p>
                <nav>
                  <a href={link} target="_blank" rel="noreferrer">
                    Apri scheda ↗
                  </a>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link);
                        setNotice("Invito copiato.");
                      } catch {
                        setNotice("Copia il link dal campo sottostante.");
                      }
                    }}
                  >
                    Copia link
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !confirm(
                          "Revocare il link e generare un nuovo invito per questo posto?",
                        )
                      )
                        return;
                      const next = replaceInvite(host, seat);
                      setBusy(true);
                      try {
                        await transport(host.mode).rotate(
                          host,
                          seat,
                          next.invites[seat],
                        );
                        setHost(next);
                        localStorage.setItem(
                          hostKey,
                          JSON.stringify({ names, access: next }),
                        );
                        setNotice("Vecchio invito revocato.");
                      } catch (e) {
                        setError(errorText(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Revoca e rinnova
                  </button>
                </nav>
                <input
                  readOnly
                  aria-label="Link di invito"
                  value={link}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
            </div>
            <p role="status">{notice}</p>
            <button
              className="gold"
              disabled={!snapshot || ready !== names.length}
              onClick={() => {
                try {
                  next(readyNames(snapshot!), host);
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              Tutti pronti · prepara campagna →
            </button>
          </article>
        )}
        {error && (
          <p role="alert" className="setup-error">
            {error}
          </p>
        )}
        {host?.mode === "remote" && (
          <p>
            Lobby e one-shot · 24 ore. Campagne avviate · 90 giorni dall’ultima
            modifica.
          </p>
        )}
        <nav>
          <button onClick={back}>← Impostazioni</button>
          {!settings.practice && <button onClick={skip}>Continua senza lobby (prova locale)</button>}
        </nav>
      </section>
      <aside>
        <small>COME FUNZIONA</small>
        <h2>Il tablet è il tavolo</h2>
        <p>
          {settings.practice
            ? "Luna e Ivo sono già pronti. Scegliete il vostro posto, poi avviate la storia dal tavolo."
            : "Le schede si compilano separatamente. Il tablet mostra i posti e lo stato di preparazione, non l’inventario privato."}
        </p>
        <p>
          Dopo l’avvio le schede diventano schermate di gioco con azioni e dadi
          sincronizzati. La lobby online usa il server; la prova locale usa lo
          stesso browser. Usa gli inviti personali anche per rientrare dopo una
          disconnessione.
        </p>
      </aside>
    </main>
  );
}
export function PlayerPage({
  access,
  onSaved,
  practice = practiceInvite(location.hash),
}: {
  access: PlayerAccess;
  practice?: boolean;
  onSaved?: () => void;
}) {
  const [sheet, setSheet] = useState<Sheet>();
  const [game, setGame] = useState<PlayerView>();
  const [connectionError, setConnectionError] = useState("");
  const updateGame = (v: PlayerView) =>
    setGame((old) => (!old || v.revision >= old.revision ? v : old));
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    (async () => {
      try {
        const s = await transport(access.mode).player(access);
        if (active) setSheet(prefill(s, location.hash));
      } catch (e) {
        if (active) setError(errorText(e));
      }
    })();
    return () => {
      active = false;
    };
  }, [access, retry]);
  useEffect(() => {
    let active = true;
    async function readRoom() {
      let failed = false;
      try {
        if (document.hidden) return;
        const v = await transport(access.mode).playerGame(access);
        if (active) {
          if (v) updateGame(v);
          setConnectionError("");
        }
        if (v?.ended) active = false;
      } catch (e) {
        failed = true;
        if (active) {
          setConnectionError(errorText(e));
          if (/scaduto|non valido/i.test(errorText(e))) {
            setGame(undefined);
            setSheet(undefined);
            setError(errorText(e));
            active = false;
          }
        }
      }
      return active
        ? game?.paused && access.mode === "remote"
          ? 20000
          : pollDelay(access.mode, failed)
        : undefined;
    }
    const stop = watchRoom(access, readRoom);
    return () => {
      active = false;
      stop();
    };
  }, [access, game?.paused, retry]);
  const patch = (p: Partial<Sheet>) => {
    setSheet((s) => (s ? { ...s, ...p, ready: false } : s));
    setStatus("Modifiche non ancora salvate.");
  };
  async function save(ready: boolean, draft = sheet) {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const s = await transport(access.mode).save(
        access,
        validateSheet({ ...draft, ready }),
      );
      setSheet(s);
      setStatus(
        ready
          ? "Personaggio pronto! Attendi l’avvio sul tablet: questa schermata si aggiornerà automaticamente."
          : "Scheda salvata, non ancora pronta.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  if (game)
    return (
      <PlayerGame
        access={access}
        view={game}
        update={(view) => {
          updateGame(view);
          onSaved?.();
        }}
        connectionError={connectionError}
        practice={practice}
      />
    );
  const preview =
    sheet && new URLSearchParams(location.hash.slice(1)).get("rules") === "5e"
      ? profile(sheet, true)
      : undefined;
  return (
    <div className="player-page">
      <header>
        <div>
          <small>✧　SCHEDA PERSONALE · POSTO {access.seat + 1}</small>
          <h1>{sheet?.characterName || "Crea il personaggio"}</h1>
        </div>
      </header>
      <p>
        {access.mode === "local"
          ? "Prova locale · stesso browser"
          : "Lobby online"}{" "}
        · Tavolo {access.id.toUpperCase()}
      </p>
      {!sheet ? (
        <article>
          <p>{error || "Caricamento scheda…"}</p>
          {error && (
            <button onClick={() => setRetry((n) => n + 1)}>Riprova</button>
          )}
        </article>
      ) : (
        practice ? (
          <article>
            <h2>{trialSheet(access.seat).characterName}</h2>
            <p>{status || "Il personaggio è già preparato. Quando siete entrambi pronti, avviate la storia dal tavolo."}</p>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy || sheet.ready} onClick={() => void save(true, trialSheet(access.seat))}>
              Sono pronto
            </button>
          </article>
        ) : <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(true);
          }}
        >
          <article>
            <small>01 · IDENTITÀ</small>
            <label>
              Il tuo nome
              <input
                required
                maxLength={40}
                value={sheet.playerName}
                onChange={(e) => patch({ playerName: e.target.value })}
              />
            </label>
            <label>
              Nome del personaggio
              <input
                required
                maxLength={40}
                value={sheet.characterName}
                onChange={(e) => patch({ characterName: e.target.value })}
              />
            </label>
            <label>
              Classe
              <select
                value={sheet.className}
                onChange={(e) =>
                  patch({ className: e.target.value as Sheet["className"] })
                }
              >
                {classes.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Specie
              <select
                value={sheet.species}
                onChange={(e) =>
                  patch({ species: e.target.value as Sheet["species"] })
                }
              >
                {species.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Background
              <select
                value={sheet.background}
                onChange={(e) =>
                  patch({ background: e.target.value as Sheet["background"] })
                }
              >
                {backgrounds.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </article>
          <article>
            <small>02 · CARATTERISTICHE</small>
            <p>
              Assegna i sei valori disponibili. Cambiare un valore lo scambia
              con quello già assegnato.
            </p>
            <div className="ability-grid">
              {abilities.map((a, i) => (
                <label key={a}>
                  {a}
                  <select
                    aria-label={a}
                    value={sheet.scores[i]}
                    onChange={(e) =>
                      patch({
                        scores: swapScore(
                          sheet.scores,
                          i,
                          Number(e.target.value),
                        ),
                      })
                    }
                  >
                    {standardArray.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  <small>
                    Mod. {modifier(sheet.scores[i]) >= 0 ? "+" : ""}
                    {modifier(sheet.scores[i])}
                  </small>
                </label>
              ))}
            </div>
            <p>Valori base prima dei bonus.</p>
            {preview && (
              <div>
                <b>Profilo 5e · livello 1</b>
                <p>
                  {abilities
                    .map((a, i) => a + " " + preview.scores[i])
                    .join(" · ")}
                </p>
                <p>
                  {preview.hp} PF · {preview.trained.join(", ")}
                </p>
                {preview.spell && (
                  <p>
                    {preview.spell} · {preview.slots} slot
                  </p>
                )}
              </div>
            )}
          </article>
          <article>
            <small>03 · EQUIPAGGIAMENTO E DADI</small>
            <label>
              Inventario / appunti
              <textarea
                rows={4}
                maxLength={1000}
                value={sheet.inventory}
                onChange={(e) => patch({ inventory: e.target.value })}
              />
            </label>
            <label>
              Preferenza dadi
              <select
                value={sheet.dice}
                onChange={(e) =>
                  patch({ dice: e.target.value as Sheet["dice"] })
                }
              >
                <option value="digital">Digitali</option>
                <option value="physical">Fisici</option>
              </select>
            </label>
          </article>
          <nav>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save(false)}
            >
              Salva scheda
            </button>
            <button className="gold" disabled={busy}>
              {sheet.ready ? "Conferma pronto" : "Sono pronto"}
            </button>
          </nav>
          <p role="status">
            {status || (sheet.ready ? "Personaggio pronto." : "")}
          </p>
          {error && (
            <p role="alert" className="setup-error">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
