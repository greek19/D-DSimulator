import { savingFocus } from "./focus.ts";
import { worldTime, restWait } from "./game.ts";
import { Adjust, EncounterSetup, EnemyTurn, Initiative } from "./Encounter";
import { levelOf } from "./progression.ts";
import { Advance } from "./Progress";
import { useEffect, useState } from "react";
import {
  abilities,
  replaceInvite,
  type HostAccess,
} from "./lobby.ts";
import { transport } from "./lobbyTransport.ts";
import { setupLink } from "./invitation.ts";
import { QR } from "./Lobby";
import { skills, skillStat, modes, type Mode } from "./rules.ts";
import type { Table } from "./sessionSetup.ts";
import type { HostCommand } from "./party.ts";
type Props = {
  t: Table;
  act: (a: HostCommand) => Promise<boolean>;
  busy: boolean;
};
export function Invitations({
  access,
  settings,
  change,
}: {
  access: HostAccess;
  settings: Table["settings"];
  change: (a: HostAccess) => void;
}) {
  const [seat, pick] = useState(0),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const names = settings.players;
  const href = setupLink(location.href, access, seat, settings);
  async function rotate() {
    if (
      !confirm(
        "Revocare il link attuale per " +
          names[seat] +
          "? La scheda sarà conservata.",
      )
    )
      return;
    lock(true);
    warn("");
    const next = replaceInvite(access, seat);
    try {
      await transport(access.mode).rotate(access, seat, next.invites[seat]);
      change(next);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <details>
      <summary>Inviti e rientro</summary>
      <div className="invite-panel">
        <QR url={href} />
        <div>
          <label>
            Posto
            <select
              disabled={busy}
              value={seat}
              onChange={(e) => pick(Number(e.target.value))}
            >
              {names.map((n, i) => (
                <option value={i} key={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <p>Mostra l’invito soltanto a chi gestisce questa scheda.</p>
          <nav>
            <a href={href} target="_blank" rel="noreferrer">
              Apri scheda ↗
            </a>
            <button disabled={busy} onClick={rotate}>
              Revoca e rinnova
            </button>
          </nav>
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </details>
  );
}
export function Tools({
  t,
  act,
  busy,
  hold,
}: Props & { hold: (value: boolean) => void }) {
  useEffect(() => () => hold(false), [hold, !!t.combat]);
  const [ability, choose] = useState(0),
    [kind, select] = useState("ability");
  const s = t.session!,
    blocked = busy || !!t.pendingCheck || !!t.combat;
  return (
    <>
      <details>
        <summary>
          Missioni · {s.quests?.filter((q) => q.done).length ?? 0}/
          {s.quests?.length ?? 0}
        </summary>
        {s.quests?.map((q, i) => (
          <label key={i}>
            <input
              disabled={busy}
              type="checkbox"
              checked={q.done}
              onChange={() => void act({ type: "toggle", index: i })}
            />{" "}
            {q.text}
          </label>
        ))}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (
              await act({
                type: "quest",
                text: String(new FormData(form).get("quest")),
              })
            )
              form.reset();
          }}
        >
          <label>
            Nuova missione
            <input name="quest" required maxLength={160} />
          </label>
          <button disabled={busy}>Aggiungi missione</button>
        </form>
      </details>
      {t.party && (
        <>
          {s.rules === "5e" && (
            <Advance xp={s.xp} disabled={blocked || !!t.dmWork} act={act} />
          )}
          <details>
            <summary>Richiedi una prova</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  reason = String(f.get("reason"));
                void act({
                  type: "check",
                  ability,
                  skill: kind === "skill" ? String(f.get("skill")) : undefined,
                  save: kind === "save",
                  mode: f.get("mode") as Mode,
                  dc: Number(f.get("dc")),
                  reason,
                  narration: "Il master chiede un tiro.",
                });
              }}
            >
              <fieldset disabled={blocked || t.dmWork?.outcome !== undefined}>
                <label>
                  Tipo
                  <select
                    value={kind}
                    onChange={(e) => {
                      select(e.target.value);
                      if (e.target.value === "skill" && ability === 2)
                        choose(0);
                    }}
                  >
                    <option value="ability">Caratteristica</option>
                    {t.settings.rules === "5e" && (
                      <>
                        <option value="skill">Abilità</option>
                        <option value="save">Tiro salvezza</option>
                      </>
                    )}
                  </select>
                </label>
                <label>
                  Caratteristica
                  <select
                    value={ability}
                    onChange={(e) => choose(Number(e.target.value))}
                  >
                    {abilities.map((a, i) => (
                      <option
                        value={i}
                        key={i}
                        disabled={i === 2 && kind === "skill"}
                      >
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                {kind === "skill" && (
                  <label>
                    Abilità
                    <select key={ability} name="skill">
                      {skills
                        .filter((k) => skillStat[k] === ability)
                        .map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Modalità della prova
                  <select name="mode">
                    {modes.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label>
                  CD{" "}
                  <input
                    name="dc"
                    type="number"
                    defaultValue={12}
                    min={5}
                    max={30}
                    required
                  />
                </label>
                <label>
                  Motivo
                  <input name="reason" maxLength={150} required />
                </label>
                <button>Invia prova</button>
              </fieldset>
            </form>
          </details>
          <details open={!!t.combat || undefined}>
            <summary>Combattimento e riposo</summary>
            {t.combat ? (
              <>
                <Initiative combat={t.combat} />
                {!t.combat.waiting && !savingFocus(t.combat) && (
                  <Adjust
                    combat={t.combat}
                    revision={t.revision!}
                    disabled={busy}
                    act={act}
                    hold={hold}
                  />
                )}
                <EnemyTurn
                  combat={t.combat}
                  disabled={busy || !!savingFocus(t.combat)}
                  act={act}
                />
                {t.combat.fighters.some((f) => f.dying) && (
                  <p>
                    Completa le salvezze contro morte o soccorri gli alleati
                    prima di chiudere.
                  </p>
                )}
                <button
                  disabled={
                    busy ||
                    !!savingFocus(t.combat) ||
                    t.combat.fighters.some((f) => f.dying)
                  }
                  onClick={() => void act({ type: "endCombat" })}
                >
                  Termina incontro
                </button>
              </>
            ) : (
              <>
                <p>
                  {t.health
                    ?.map(
                      (hp, i) =>
                        t.settings.players[i] +
                        " · " +
                        hp +
                        "/" +
                        t.maxHealth?.[i] +
                        " PF" +
                        (t.dead?.[i] ? " · morto" : ""),
                    )
                    .join(" / ")}
                </p>
                <EncounterSetup
                  key={s.xp ?? 0}
                  level={levelOf(s.xp)}
                  five={s.rules === "5e"}
                  disabled={blocked || !!t.dmWork}
                  act={act}
                />
                {s.rules === "5e" && (
                  <details>
                    <summary>
                      Tempo di gioco · {worldTime(s.worldMinutes)}
                    </summary>
                    <p>
                      Durante la partita il master fa avanzare il tempo della
                      storia. Il riposo breve aggiunge un’ora e quello lungo
                      otto. Tra due risvegli dopo un riposo lungo devono passare
                      almeno 24 ore.
                    </p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const data = new FormData(form);
                        if (
                          await act({
                            type: "elapse",
                            minutes:
                              Number(data.get("hours")) * 60 +
                              Number(data.get("minutes")),
                            reason: String(data.get("why")),
                          })
                        )
                          form.reset();
                      }}
                    >
                      <fieldset disabled={blocked || !!t.dmWork}>
                        <label>
                          Ore di gioco
                          <input
                            name="hours"
                            type="number"
                            defaultValue="0"
                            min="0"
                            max="168"
                            required
                          />
                        </label>
                        <label>
                          Minuti di gioco
                          <input
                            name="minutes"
                            type="number"
                            defaultValue="0"
                            min="0"
                            max="59"
                            required
                          />
                        </label>
                        <label>
                          Evento trascorso
                          <input
                            name="why"
                            maxLength={100}
                            required
                            placeholder="Viaggio verso il guado"
                          />
                        </label>
                        <button>Avanza nel tempo</button>
                      </fieldset>
                    </form>
                  </details>
                )}
                {s.rules === "5e" && restWait(s) > 0 && (
                  <p className="table-tip">
                    Prossimo riposo lungo da{" "}
                    {worldTime((s.worldMinutes ?? 0) + restWait(s))}
                  </p>
                )}
                <nav>
                  <button
                    disabled={
                      blocked || (s.rules !== "5e" && !!t.rested) || !!t.dmWork
                    }
                    onClick={() => void act({ type: "rest", kind: "short" })}
                  >
                    Riposo breve
                  </button>
                  <button
                    disabled={
                      blocked ||
                      !!t.dmWork ||
                      (s.rules === "5e" && restWait(s) > 0)
                    }
                    onClick={() => void act({ type: "rest", kind: "long" })}
                  >
                    Riposo lungo
                  </button>
                </nav>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void act({
                      type: "correct",
                      seat: Number(f.get("seat")),
                      hp: Number(f.get("hp")),
                      reason: String(f.get("reason")),
                    });
                  }}
                >
                  <label>
                    Correggi PF di
                    <select name="seat">
                      {t.settings.players.map((n, i) => (
                        <option key={i} value={i}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    PF attuali{" "}
                    <input name="hp" type="number" min={0} required />
                  </label>
                  <label>
                    Motivo rettifica
                    <input name="reason" maxLength={120} required />
                  </label>
                  <button disabled={busy}>Correggi PF</button>
                </form>
              </>
            )}
          </details>
        </>
      )}
    </>
  );
}
export function Guide({ t }: { t: Table }) {
  const [step, go] = useState(0);
  if (t.settings.assistance === "free") return null;
  const current = t.pendingCheck
    ? "Il giocatore di turno tira il d20 dalla scheda. Il tavolo confronta il totale con la CD."
    : t.combat
      ? "Segui l’iniziativa. Ogni personaggio sceglie un bersaglio sulla propria scheda."
      : t.dmWork
        ? "Chiedi al master AI di risolvere l’azione oppure annota l’esito e passa il turno."
        : "Esplora una via o scegli una pedina sulla mappa locale.";
  const tips = [
    "Leggi il prologo e indica il primo obiettivo. È nel pannello Missioni.",
    "Apri la scheda del personaggio di turno. Descrivi cosa vuoi fare e premi Invia al tavolo.",
    "Quando l’esito è incerto, apri Richiedi una prova. Il giocatore tira dalla scheda.",
    "Scegli una via sulla mappa e sposta il gruppo. Il diario conserva le scoperte.",
    "Passa il turno. Per riprendere più tardi, metti la partita in pausa.",
  ];
  return (
    <div className="table-tip">
      {t.settings.assistance === "tutorial" && step < tips.length && (
        <>
          <small>
            TUTORIAL · {step + 1}/{tips.length}
          </small>
          <p>{tips[step]}</p>
          <nav>
            <button onClick={() => go(step + 1)}>
              {step === tips.length - 1 ? "Fine guida" : "Avanti"}
            </button>
            <button onClick={() => go(tips.length)}>Salta</button>
          </nav>
        </>
      )}
      <p>{current}</p>
    </div>
  );
}
export function Rules() {
  return (
    <>
      <h2>Guida al tavolo</h2>
      <p>
        ◆ indica il gruppo. Le vie col punto interrogativo si rivelano
        all’arrivo. Sulla mappa locale puoi muovere una pedina di una casella in
        ogni direzione. La vista master mostra tutte le zone sul tablet.
      </p>
      <p>
        Il giocatore descrive un’azione. Il master stabilisce se occorre un tiro
        e sceglie la classe difficoltà (CD). Con d20 più modificatori pari o
        superiore alla CD, la prova riesce. Con vantaggio tieni il maggiore di
        due d20, con svantaggio il minore.
      </p>
      <p>
        In modalità semplificata usi solo il modificatore di caratteristica. Il
        riposo breve recupera metà dei PF massimi.
      </p>
      <p>
        5e · SRD 5.1. In Progressione del gruppo assegna PE o un traguardo. Le
        dodici classi partono dal livello 1 e progrediscono fino al 20. La
        competenza sale da +2 a +6. Il ladro raddoppia il bonus per Furtività e
        Rapidità di mano. Quando appare Migliora la scheda, scegli due punti,
        anche sulla stessa caratteristica. I PF crescono con il valore fisso di
        classe e la Costituzione.
      </p>
      <p>
        Ogni riposo breve spende un dado vita per personaggio ferito se
        disponibile e recupera gli slot del Warlock. Un riposo lungo ripristina
        PF, slot e metà dei dadi vita totali arrotondata per difetto, minimo
        uno. Il master registra il tempo tra le scene.
      </p>
      <p>
        Iniziativa automatica o d20 sulle schede, più Destrezza. Attacco con d20
        contro la classe armatura, 1 manca e 20 raddoppia i dadi danno. A zero
        PF, nella modalità semplificata il personaggio salta il turno. In 5e
        esegue salvezze contro morte finché torna cosciente, si stabilizza o
        muore. Un alleato può stabilizzarlo con Medicina CD 10. Se il danno in
        eccesso raggiunge il massimo dei PF, la morte è immediata. Il master può
        rettificare i PF dopo lo scontro. Per distanze, equipaggiamento,
        capacità non elencate e magie aggiuntive decide il master.
      </p>
      <a href="./SRD.txt" target="_blank" rel="noreferrer">
        Attribuzione SRD 5.1 · CC BY 4.0
      </a>
    </>
  );
}
