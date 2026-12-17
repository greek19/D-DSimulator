import { savingFocus } from "./focus.ts";
import { DeviceCheck, TestPhone } from "./DeviceCheck";
import { timing, minutesLeft } from "./timing.ts";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { apply, type Action } from "./game.ts";
import { Guide, Rules, Tools, Invitations } from "./Controls";
import { useNarrator } from "./Narrator";
import { DMPanel } from "./DMPanel";
import { Setup } from "./Setup";
import { lobbyStorageKey } from "./invitation.ts";
import { PlayerPage } from "./Lobby";
import {
  parseInvite,
  createAccess,
  defaultSheet,
  classes,
  type HostAccess,
} from "./lobby.ts";
import type { HostCommand } from "./party.ts";
import { transport, watchRoom, pollDelay } from "./lobbyTransport.ts";
import {
  beginGenerated,
  defaultSettings,
  restoreTable,
  syncParty,
  type Table,
} from "./sessionSetup.ts";
import type {
  CampaignSettings,
  GeneratedCampaign,
} from "./campaignGenerator.ts";
import { roll } from "./dice.ts";
import { Die } from "./Die";
import { MapBoard } from "./Map";
import "./style.css";

const key = "table-v2";
function load(): Table {
  try {
    return restoreTable(
      localStorage.getItem(key) ?? localStorage.getItem("table-v1"),
    );
  } catch {
    return { settings: defaultSettings() };
  }
}
type Throw = Extract<Action, { type: "roll" }>;
function Roller({
  record,
  preference,
}: {
  record: (a: Throw) => Promise<boolean>;
  preference: CampaignSettings["dice"];
}) {
  const [mode, setMode] = useState(preference);
  const [physical, mark] = useState(false);
  const [sides, set] = useState(20),
    [a, save] = useState<Throw>(),
    [busy, lock] = useState(false),
    [serial, bump] = useState(0);
  return (
    <>
      <h2>Lancia un dado</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget),
            manual = mode === "physical" ? f.get("manual") : null;
          const action: Throw = {
            type: "roll",
            sides,
            n: manual ? Number(manual) : roll(1, sides).total,
            bonus: Number(f.get("bonus")),
            dc: f.get("dc") ? Number(f.get("dc")) : null,
          };
          lock(true);
          if (!(await record(action))) {
            lock(false);
            return;
          }
          mark(!!manual);
          save(action);
          bump(serial + 1);
          lock(!manual);
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Modalità
            <select
              value={mode}
              onChange={(e) =>
                setMode(e.target.value as CampaignSettings["dice"])
              }
            >
              <option value="digital">Digitale animato</option>
              <option value="physical">Fisico</option>
            </select>
          </label>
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
          {mode === "physical" && (
            <label>
              Risultato del dado fisico
              <input
                key={sides}
                name="manual"
                type="number"
                min="1"
                max={sides}
                required
              />
            </label>
          )}
          <button className="gold">
            {mode === "physical" ? "Registra risultato" : "Lancia il dado"}
          </button>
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
  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapChatOpen, setMapChatOpen] = useState(false);
  const mapToggle = useRef<HTMLButtonElement>(null);
  const chatToggle = useRef<HTMLButtonElement>(null);
  const mapChat = useRef<HTMLDivElement>(null);
  const { settings, session: s, paused } = table;
  const voice = useNarrator();
  useEffect(() => {
    if (paused || !s) {
      setMapExpanded(false);
      setMapChatOpen(false);
    }
  }, [paused, !!s]);
  useEffect(() => {
    if (mapExpanded && mapChatOpen) mapChat.current?.focus();
  }, [mapExpanded, mapChatOpen]);
  function toggleMap() {
    setMapExpanded(!mapExpanded);
    setMapChatOpen(false);
    mapToggle.current?.focus();
  }
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!s || s.ended || paused) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), settings.practice ? 1000 : 15000);
    return () => clearInterval(timer);
  }, [!!s, paused, s?.ended, settings.practice]);
  const remaining = minutesLeft(table.clock, settings.hours, now);
  const [code, setCode] = useState("");
  const [archive, shelf] = useState<Table[]>(() => {
    try {
      return (JSON.parse(localStorage.getItem("dd-shelf") ?? "[]") as Table[])
        .map((t) => restoreTable(JSON.stringify(t)))
        .filter((t) => t.party && t.session);
    } catch {
      return [];
    }
  });
  const [connectionError, setConnectionError] = useState("");
  const [commandBusy, setCommandBusy] = useState(false);
  const [adjusting, hold] = useState(false);
  const [dmAutomatic, setDMAutomatic] = useState(settings.practice === true);
  const changeSettings = (settings: CampaignSettings) =>
    save((t) => ({ ...t, settings }));
  function switchTable(next: Table) {
    const others = archive.filter(
      (t) => t.party?.id !== next.party?.id && t.party?.id !== table.party?.id,
    );
    if (table.party && s && !s.ended) others.unshift(table);
    try {
      localStorage.setItem("dd-shelf", JSON.stringify(others));
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Spazio insufficiente per conservare i salvataggi.");
      return;
    }
    setCode("");
    setDMAutomatic(next.settings.practice === true);
    voice.stop();
    shelf(others);
    save(next);
    setConnectionError("");
    warn("");
  }
  async function restoreAccess(file?: File) {
    if (!file) return;
    try {
      if (file.size > 500000) throw Error("File troppo grande");
      const t = restoreTable(await file.text());
      if (!t.party || t.party.mode !== "remote")
        throw Error("Accesso non valido");
      const view = await transport("remote").hostGame(t.party);
      switchTable(syncParty({ ...t, revision: undefined }, t.party, view));
    } catch (e) {
      warn((e as Error).message);
    }
  }
  function exportHost() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(table)], { type: "application/json" }),
    );
    a.download = "tavolo-" + table.party!.id + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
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
  useEffect(() => {
    const access = table.party;
    if (!access || s?.ended) {
      setConnectionError("");
      return;
    }
    let active = true;
    async function readRoom() {
      let failed = false;
      try {
        if (document.hidden) return;
        const view = await transport(access!.mode).hostGame(access!);
        if (active) {
          save((t) => {
            const next = syncParty(t, access!, view);
            if (next === t) return t;
            const event = next.session?.ended
              ? "end"
              : next.session?.chapter !== t.session?.chapter
                ? "checkpoint"
                : next.paused
                  ? "pause"
                  : t.paused
                    ? "resume"
                    : "sync";
            return { ...next, clock: timing(t.clock, event, Date.now()) };
          });
          setConnectionError("");
        }
        if (view.session.ended) active = false;
      } catch (e) {
        failed = true;
        if (active)
          setConnectionError(e instanceof Error ? e.message : String(e));
      }
      return active
        ? paused && access!.mode === "remote"
          ? 20000
          : pollDelay(access!.mode, failed)
        : undefined;
    }
    const stop = watchRoom(access, readRoom);
    return () => {
      active = false;
      stop();
    };
  }, [table.party, paused, s?.ended]);
  async function begin(
    generated: GeneratedCampaign,
    access?: HostAccess,
    privateCode = "",
  ) {
    voice.stop();
    const t = beginGenerated(generated);
    t.clock = timing(undefined, "start", Date.now());
    if (!access) {
      // Shared tablet uses the same rules and command validators as an online party.
      access = createAccess(t.settings.players.length, "local");
      const local = transport("local");
      await local.create(access, t.settings.players);
      for (const [seat, characterName] of t.settings.players.entries()) {
        await local.save(
          { id: access.id, seat, mode: "local", token: access.invites[seat] },
          {
            ...defaultSheet(characterName),
            className: classes[seat % classes.length],
            characterName,
            dice: t.settings.dice,
            ready: true,
          },
        );
      }
    }
    const view = await transport(access.mode).startGame(
      access,
      t.session!,
      generated.memory ? undefined : generated.masterNotes,
    );
    save(syncParty({ ...t, party: access }, access, view));
    setCode(privateCode);
    setDMAutomatic(t.settings.practice === true);
    try {
      const key = lobbyStorageKey(t.settings.practice);
      if (
        JSON.parse(localStorage.getItem(key) ?? "null")?.access?.id ===
        access.id
      )
        localStorage.removeItem(key);
    } catch {}
    warn("");
    window.scrollTo(0, 0);
  }
  async function act(a: HostCommand) {
    if (commandBusy || connectionError || !s || s.ended) return false;
    warn("");
    if (table.party) {
      setCommandBusy(true);
      try {
        const view = await transport(table.party.mode).sendHost(
          table.party,
          table.revision!,
          a,
        );
        save((t) => {
          if (t.party?.id !== table.party?.id) return t;
          const next = syncParty(t, table.party!, view);
          if (next.revision !== view.revision) return next;
          return { ...next, clock: timing(t.clock, a.type, Date.now()) };
        });
        return true;
      } catch (e) {
        warn(e instanceof Error ? e.message : String(e));
        return false;
      } finally {
        setCommandBusy(false);
      }
    } else {
      try {
        if (a.type === "pause" || a.type === "resume")
          save((t) => ({
            ...t,
            paused: a.type === "pause",
            clock: timing(t.clock, a.type, Date.now()),
          }));
        else if (a.type === "publish")
          save((t) => ({
            ...t,
            session: {
              ...apply(s, { type: "note", text: "DM · " + a.narration }),
              memory: a.memory ?? s.memory,
            },
          }));
        else if (
          !paused &&
          [
            "link",
            "quest",
            "toggle",
            "checkpoint",
            "step",
            "move",
            "next",
            "end",
            "note",
            "roll",
          ].includes(a.type)
        ) {
          const next = apply(s, a as Action);
          save((t) => ({
            ...t,
            session: next,
            paused: a.type === "checkpoint",
            clock: timing(t.clock, a.type, Date.now()),
          }));
        } else return false;
        return true;
      } catch (e) {
        warn(e instanceof Error ? e.message : String(e));
        return false;
      }
    }
  }
  useEffect(() => {
    const c = table.combat;
    if (
      !dmAutomatic ||
      savingFocus(c) ||
      adjusting ||
      !c ||
      c.status !== "active" ||
      c.waiting ||
      c.fighters[c.index].seat !== null ||
      paused ||
      commandBusy ||
      connectionError ||
      s?.ended
    )
      return;
    const timer = setTimeout(() => void act({ type: "enemyAttack" }), 1200);
    return () => clearTimeout(timer);
  }, [
    dmAutomatic,
    adjusting,
    table.revision,
    table.combat,
    paused,
    commandBusy,
    connectionError,
    s?.ended,
  ]);
  const busy = commandBusy || !!connectionError;
  const practiceFinished = settings.practice && (remaining === 0 || s?.quests?.[0]?.done);
  useEffect(() => {
    if (!practiceFinished || !s || s.ended || paused || busy) return;
    const timer = setTimeout(() => void act({ type: "end" }), 100);
    return () => clearTimeout(timer);
  }, [practiceFinished, s?.ended, paused, busy, table.revision]);
  const locked = busy || !!table.combat || !!table.pendingCheck || !!s?.ended;
  const chooseTable = (
    <article>
      {!s && <DeviceCheck voice={voice} />}
      {archive.length > 0 && (
        <>
          <h2>Riprendi una campagna</h2>
          <nav>
            {archive.map((t, i) => (
              <button key={i} onClick={() => switchTable(t)}>
                {t.session?.campaign.title} · {t.session?.chapter ?? 1}
              </button>
            ))}
          </nav>
        </>
      )}
      <details>
        <summary>Riprendi da un altro tablet</summary>
        <label>
          File di accesso del master
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void restoreAccess(e.target.files?.[0])}
          />
        </label>
      </details>
    </article>
  );
  return (
    <>
      <header>
        <div>
          <small>✧　TAVOLO DEL MASTER</small>
          <h1>{s ? s.campaign.title : "Nuova partita"}</h1>
        </div>
        <nav>
          <button onClick={() => open("rules")}>Regole</button>
          <button
            disabled={
              !!s && (!!paused || s.ended || commandBusy || !!connectionError)
            }
            onClick={() => open("dice")}
          >
            Dadi
          </button>
          {s && !s.ended && (
            <button onClick={() => open("preferences")}>Preferenze</button>
          )}
        </nav>
      </header>
      {warning && <p role="alert">{warning}</p>}
      {connectionError && (
        <p role="alert" className="setup-error">
          {connectionError} · Riconnessione automatica.{" "}
          {s && !paused && (
            <button
              disabled={commandBusy}
              onClick={() => switchTable({ settings: defaultSettings() })}
            >
              Conserva e torna alla configurazione
            </button>
          )}
        </p>
      )}
      {table.party && s && !s.ended && (
        <article className="party-strip">
          <small>
            {table.party.mode === "remote" ? "ONLINE" : "TAVOLO LOCALE"} ·{" "}
            {settings.players.length} PERSONAGGI · INCONTRO {s.chapter ?? 1}
          </small>
          <span aria-label="Tempo indicativo">
            {remaining > 0
              ? remaining + " min rimasti"
              : settings.duration === "multi-session"
                ? "È un buon momento per salvare"
                : "È il momento del finale"}
          </span>
          <Invitations
            access={table.party}
            settings={settings}
            change={(party) => save((t) => ({ ...t, party }))}
          />
          {table.party.mode === "local" && (
            <button onClick={() => open("sheet")}>Scheda di turno</button>
          )}
        </article>
      )}
      {!s ? (
        <>
          {chooseTable}
          <Setup settings={settings} change={changeSettings} begin={begin} />
        </>
      ) : paused ? (
        <>
          <article className="setup-hero">
            <small>SESSIONE IN PAUSA</small>
            <h2>{s.campaign.title}</h2>
            <p>
              Il gruppo è a {s.campaign.zones[s.current].name}.{" "}
              {table.party?.mode === "remote"
                ? settings.duration === "multi-session"
                  ? "La campagna online scade dopo 90 giorni senza modifiche."
                  : "La one-shot online scade 24 ore dopo la creazione della lobby."
                : "La sessione è salvata in questo browser."}
            </p>
            <p>{s.log[0]}</p>
            <nav>
              <button
                className="gold"
                disabled={busy}
                onClick={() => void act({ type: "resume" })}
              >
                Riprendi la partita
              </button>
              <button
                disabled={commandBusy}
                onClick={() => switchTable({ settings: defaultSettings() })}
              >
                Nuova partita
              </button>
            </nav>
            {table.party?.mode === "remote" && (
              <details>
                <summary>Accesso su un altro tablet</summary>
                <p>
                  Il file dà il controllo del tavolo e contiene gli inviti.
                  Conservalo in privato. Richiede una campagna ancora attiva sul
                  server.
                </p>
                <button onClick={exportHost}>Scarica accesso master</button>
              </details>
            )}
          </article>
          {chooseTable}
        </>
      ) : (
        <main
          className={mapExpanded ? "map-expanded" : undefined}
          onKeyDown={(event) => {
            if (!mapExpanded || event.key !== "Escape") return;
            event.preventDefault();
            if (mapChatOpen && mapChat.current?.contains(event.target as Node)) {
              setMapChatOpen(false);
              chatToggle.current?.focus();
            } else {
              toggleMap();
            }
          }}
        >
          <MapBoard
            notice={mapExpanded ? connectionError || warning : undefined}
            s={s}
            locked={locked}
            move={(id) => void act({ type: "move", id })}
            step={(seat, cell) => void act({ type: "step", seat, cell })}
            link={(id) => void act({ type: "link", id })}
            viewControls={
              <>
                <button ref={mapToggle} aria-pressed={mapExpanded} onClick={toggleMap}>
                  {mapExpanded ? "Esci da schermo intero" : "Schermo intero"}
                </button>
                {mapExpanded && !s.ended && (
                  <button
                    ref={chatToggle}
                    aria-controls="map-chat"
                    aria-expanded={mapChatOpen}
                    onClick={() => setMapChatOpen(!mapChatOpen)}
                  >
                    {mapChatOpen ? "Chiudi chat" : "Apri chat"}
                  </button>
                )}
              </>
            }
          />
          <aside className={mapChatOpen && !s.ended ? "map-chat-open" : undefined}>
            <small>{s.ended ? "RIEPILOGO" : "TURNO " + (s.turn + 1)}</small>
            <h2>
              {s.ended
                ? "Sessione conclusa"
                : s.campaign.players[s.turn % s.campaign.players.length]}
            </h2>
            <p>{s.campaign.goal}</p>
            {s.ended && (
              <p>
                {s.turn + 1} turni · {s.visited?.length ?? 1} zone visitate ·{" "}
                {s.quests?.filter((q) => q.done).length ?? 0} missioni
                completate
              </p>
            )}
            {settings.practice ? (
              <article>
                <h3>Il Master racconta</h3>
                <p aria-live="polite">
                  {s.log.find((line) => line.startsWith("DM · "))?.slice(5) ?? table.opening}
                </p>
                {!s.ended && <p>Giocate dai due telefoni. Qui vedete la scena e di chi è il turno.</p>}
              </article>
            ) : table.opening && (
              <details open={s.turn === 0 || undefined}>
                <summary>Prologo del Dungeon Master</summary>
                <p>{table.opening}</p>
              </details>
            )}
            {settings.narration === "voice" &&
              voice.controls(table.opening ?? s.log.at(-1)!, s.log[0])}
            {!s.ended && (
              <>
                {!settings.practice && (
                  <>
                    <Guide t={table} />
                    <button className="gold" disabled={locked} onClick={() => void act({ type: "next" })}>
                      Prossimo turno
                    </button>
                  </>
                )}
                {table.pendingCheck && (
                  <article>
                    <b>Prova in attesa · CD {table.pendingCheck.dc}</b>
                    <p>{table.pendingCheck.reason}</p>
                    <button
                      disabled={busy}
                      onClick={() => void act({ type: "cancelCheck" })}
                    >
                      Annulla prova
                    </button>
                  </article>
                )}
                <div
                  id="map-chat"
                  ref={mapChat}
                  tabIndex={-1}
                  role="region"
                  aria-label="Chat con il Dungeon Master"
                >
                  <DMPanel
                    expanded={mapExpanded && mapChatOpen}
                    remaining={remaining}
                    session={s}
                    settings={settings}
                    revision={table.revision}
                    automatic={dmAutomatic}
                    setAutomatic={setDMAutomatic}
                    disabled={locked}
                    code={code}
                    setCode={setCode}
                    speak={voice.speak}
                    work={table.dmWork}
                    publish={(reply, auto) =>
                      act({ type: auto ? "dmResolve" : "publish", ...reply })
                    }
                  />
                </div>
                <Tools hold={hold} t={table} act={act} busy={busy} />
                <details>
                  <summary>Annota un evento</summary>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget,
                        text = String(new FormData(form).get("note"));
                      if (text.trim() && (await act({ type: "note", text })))
                        form.reset();
                    }}
                  >
                    <label>
                      Evento
                      <input name="note" maxLength={1000} required />
                    </label>
                    <button disabled={busy}>Annota</button>
                  </form>
                </details>
              </>
            )}
            {s.ended && (
              <nav>
                <button onClick={() => switchTable({ settings: settings.practice ? defaultSettings() : settings })}>
                  Riapri configurazione
                </button>
                <button
                  onClick={() => switchTable({ settings: defaultSettings() })}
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
      {s && !s.ended && !paused && (
        <nav className="session-controls">
          <button
            disabled={commandBusy || !!connectionError}
            onClick={() => {
              voice.stop();
              void act({ type: "pause" });
            }}
          >
            Metti in pausa
          </button>
          {settings.duration === "multi-session" && (
            <button
              disabled={busy}
              onClick={() => {
                voice.stop();
                void act({ type: "checkpoint" });
              }}
            >
              Salva e chiudi incontro
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => {
              if (confirm("Concludere e passare al riepilogo?")) {
                voice.stop();
                act({ type: "end" });
              }
            }}
          >
            {settings.duration === "multi-session"
              ? "Concludi campagna"
              : "Concludi sessione"}
          </button>
        </nav>
      )}
      <dialog ref={dialog} onClose={() => open("")}>
        {panel === "sheet" && table.party && s ? (
          (() => {
            const seat =
              savingFocus(table.combat)?.seat ??
              table.combat?.fighters[table.combat.index].seat ??
              s.turn % settings.players.length;
            return (
              <>
                <button onClick={() => dialog.current?.close()}>
                  Torna alla mappa
                </button>
                <PlayerPage
                  key={seat}
                  onSaved={() => {
                    const a = table.party!;
                    if (a.mode === "local") {
                      void transport("local")
                        .hostGame(a)
                        .then((view) => save((t) => syncParty(t, a, view)))
                        .catch((e) => warn(String(e)));
                    }
                  }}
                  access={{
                    id: table.party.id,
                    token: table.party.invites[seat],
                    seat,
                    mode: table.party.mode,
                  }}
                />
              </>
            );
          })()
        ) : panel === "dice" ? (
          <Roller
            record={async (a) => (s ? act(a) : true)}
            preference={settings.dice}
          />
        ) : panel === "preferences" ? (
          <>
            <h2>Preferenze di gioco</h2>
            <label>
              Assistenza
              <select
                value={settings.assistance}
                onChange={(e) =>
                  changeSettings({
                    ...settings,
                    assistance: e.target
                      .value as CampaignSettings["assistance"],
                  })
                }
              >
                <option value="tutorial">Tutorial</option>
                <option value="guided">Guidata</option>
                <option value="free">Libera</option>
              </select>
            </label>
            <label>
              Dadi
              <select
                value={settings.dice}
                onChange={(e) =>
                  changeSettings({
                    ...settings,
                    dice: e.target.value as CampaignSettings["dice"],
                  })
                }
              >
                <option value="digital">Digitali</option>
                <option value="physical">Fisici</option>
              </select>
            </label>
            <label>
              Narrazione
              <select
                value={settings.narration}
                onChange={(e) => {
                  voice.stop();
                  changeSettings({
                    ...settings,
                    narration: e.target.value as CampaignSettings["narration"],
                  });
                }}
              >
                <option value="text">Testo</option>
                <option value="voice">Voce e testo</option>
              </select>
            </label>
            <p>Regolamento e durata restano quelli scelti all’avvio.</p>
          </>
        ) : (
          <Rules />
        )}
        <form method="dialog">
          <button>Chiudi</button>
        </form>
      </dialog>
    </>
  );
}
const invitation = parseInvite(window.location.hash);
createRoot(document.getElementById("root")!).render(
  location.hash === "#prova-telefono" ? (
    <TestPhone />
  ) : invitation ? (
    <PlayerPage access={invitation} />
  ) : window.location.hash.includes("join=") ? (
    <article>
      <h1>Invito non valido</h1>
      <p>Chiedi al tablet un nuovo link.</p>
    </article>
  ) : (
    <App />
  ),
);
