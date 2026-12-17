import { levelOf } from "./progression.ts";
import { useState, useEffect, useRef } from "react";
import { backendUrl, backendAnonKey } from "./backendConfig.ts";
import { parseDM, type DMReply } from "./dm.ts";
import { adjacent, type Session } from "./game.ts";
import type { CampaignSettings } from "./campaignGenerator.ts";
import { abilities } from "./lobby.ts";
import type { DMWork } from "./party.ts";

export function DMPanel({
  expanded = false,
  remaining,
  session: s,
  settings,
  revision,
  disabled,
  automatic,
  setAutomatic,
  work,
  publish,
  code,
  setCode,
  speak,
}: {
  expanded?: boolean;
  remaining: number;
  session: Session;
  settings: CampaignSettings;
  revision?: number;
  disabled: boolean;
  automatic: boolean;
  setAutomatic: (v: boolean) => void;
  work?: DMWork;
  publish: (reply: DMReply, auto: boolean) => Promise<boolean>;
  code: string;
  setCode: (v: string) => void;
  speak: (text: string) => void;
}) {
  const [action, setAction] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [proposal, setProposal] = useState<{ reply: DMReply; stamp: string }>();
  const stamp = JSON.stringify([
    revision,
    s.current,
    s.turn,
    s.log[0],
    s.log.length,
  ]);
  const latest = useRef(stamp);
  latest.current = stamp;
  const lock = useRef(false),
    attempted = useRef(""),
    lastRequest = useRef(s.memory && s.turn === 0 ? Date.now() : 0);
  useEffect(() => {
    setProposal(undefined);
    setError("");
  }, [stamp]);
  useEffect(
    () => () => {
      latest.current = "";
    },
    [],
  );
  useEffect(() => {
    if (
      !automatic ||
      !work ||
      disabled ||
      code.length < 24 ||
      busy ||
      lock.current ||
      attempted.current === stamp
    )
      return;
    const timer = setTimeout(
      () => {
        attempted.current = stamp;
        void ask(work.action, true);
      },
      Math.max(0, 16000 - (Date.now() - lastRequest.current)),
    );
    return () => clearTimeout(timer);
  }, [automatic, work, disabled, code, stamp, busy]);
  async function accept(reply: DMReply, auto: boolean) {
    if (!(await publish(reply, auto)))
      throw Error(
        "Conseguenza non applicata. Controlla il tavolo o pubblica solo il testo.",
      );
    setProposal(undefined);
    setAction("");
    setError("");
    if (settings.narration === "voice") speak(reply.narration);
  }
  async function ask(text = action, auto = false) {
    if (lock.current || disabled || !code || !text.trim()) return;
    lock.current = true;
    lastRequest.current = Date.now();
    setBusy(true);
    setError("");
    setProposal(undefined);
    try {
      const c = s.campaign,
        z = c.zones[s.current];
      const state = JSON.stringify({
        remainingMinutes: remaining,
        pace:
          remaining <= 20
            ? settings.duration === "multi-session"
              ? "prepara una pausa"
              : "porta la storia verso la conclusione"
            : "sviluppa la scena",
        rules: settings.rules,
        level: s.rules === "5e" ? levelOf(s.xp) : undefined,
        duration: settings.duration,
        hours: settings.hours,
        chapter: s.chapter,
        ...(settings.practice ? {
          resolvedTurns: s.turn,
          alreadyRolled: s.log.some((entry) => entry.startsWith("DM · ") && entry.includes(" · Prova ")),
        } : {}),
        actor: c.players[s.turn % c.players.length],
        quests: s.quests
          ?.map((q, i) => [i, q.text.slice(0, 55), q.done])
          .slice(0, 18),
        exits: c.zones.flatMap((z, i) => (adjacent(s, i) ? [[i, z.name]] : [])),
      });
      const context = {
        title: c.title,
        goal: c.goal,
        zone: z.name,
        description: z.description,
        history: s.log
          .slice(0, 12)
          .map((x) => x.slice(0, 1000))
          .reverse(),
        action: text.trim().slice(0, 500),
        assistance: settings.assistance,
        ...(settings.practice ? {
          practice: remaining <= 5 || s.turn >= 5 ? "finale" : "play",
        } : {}),
        outcome: work?.outcome,
        state,
      };
      const r = await fetch(backendUrl + "/functions/v1/dd-campaign", {
        method: "POST",
        headers: {
          apikey: backendAnonKey,
          Authorization: "Bearer " + backendAnonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          op: "narrate",
          accessCode: code,
          context,
          memory: s.memory,
        }),
        signal: AbortSignal.timeout(35000),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "AI non disponibile");
      if (latest.current !== stamp)
        throw Error("La partita è cambiata. Ripeti la richiesta.");
      const reply = parseDM(data);
      if (settings.practice) {
        if (context.practice === "finale") {
          reply.check = null;
          reply.effect = { kind: "complete", value: "0" };
        } else if (reply.effect?.kind === "encounter" || reply.effect?.kind === "quest" ||
          (reply.effect?.kind === "complete" && s.turn < 3)) {
          delete reply.effect;
        }
      }
      setProposal({ reply, stamp });
      if (auto) await accept(reply, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const r = proposal?.stamp === stamp ? proposal.reply : undefined;
  return (
    <details open={expanded || automatic || !!work || undefined}>
      <summary>Dungeon Master AI {s.memory ? "· memoria attiva" : ""}</summary>
      <p>
        Groq riceve il diario recente, le azioni, lo stato della storia e le
        note del master. Evita dati personali. Limite condiviso di 30 richieste
        al giorno, una ogni 15 secondi.
      </p>
      <label>
        Codice privato AI
        <input
          type="password"
          autoComplete="off"
          maxLength={200}
          value={code}
          disabled={busy}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={automatic}
          disabled={busy || (!automatic && code.length < 24)}
          onChange={(e) => {
            attempted.current = "";
            setAutomatic(e.target.checked);
          }}
        />{" "}
        DM automatico · azioni, prove, conseguenze e turni
      </label>
      {settings.practice && code.length < 24 && (
        <p>Reinserisci il codice privato AI per riprendere la narrazione.</p>
      )}
      {work && <p>Evento in attesa · {work.action}</p>}
      {automatic && error && work && (
        <button
          disabled={busy || disabled}
          onClick={() => void ask(work.action, true)}
        >
          Riprova evento AI
        </button>
      )}
      {!automatic && (
        <>
          <label>
            Azione o domanda
            <textarea
              rows={3}
              maxLength={500}
              value={action}
              disabled={busy}
              onChange={(e) => setAction(e.target.value)}
            />
          </label>
          <nav>
            <button
              disabled={busy || disabled || !code || !(action.trim() || work)}
              onClick={() => void ask(action || work?.action)}
            >
              {busy ? "Attendi…" : "Chiedi al Dungeon Master"}
            </button>
            <button
              disabled={busy || disabled || !s.log[0]}
              onClick={() => setAction(s.log[0].slice(0, 500))}
            >
              Usa ultimo evento
            </button>
          </nav>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {r && (
        <>
          <p>{r.narration}</p>
          {r.check && (
            <p>
              {abilities[r.check.ability]} · CD {r.check.dc} · {r.check.reason}
            </p>
          )}
          {r.effect && (
            <p>
              {
                {
                  item: "Oggetto",
                  quest: "Missione",
                  complete: "Concludi missione",
                  travel: "Spostamento",
                  encounter: "Avversari",
                }[r.effect.kind]
              }{" "}
              · {r.effect.value}
            </p>
          )}
          <nav>
            <button
              className="gold"
              disabled={busy || disabled}
              onClick={() =>
                void accept(r, false).catch((e) => setError(e.message))
              }
            >
              Conferma e condividi
            </button>
            {r.effect && (
              <button
                disabled={busy || disabled}
                onClick={() =>
                  void accept(
                    { narration: r.narration, check: null },
                    false,
                  ).catch((e) => setError(e.message))
                }
              >
                Solo testo
              </button>
            )}
            <button disabled={busy} onClick={() => setProposal(undefined)}>
              Scarta
            </button>
          </nav>
        </>
      )}
    </details>
  );
}
