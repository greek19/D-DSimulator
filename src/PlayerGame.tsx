import { savingFocus } from "./focus.ts";
import { aim, speedBonus } from "./arena.ts";
import { worldTime } from "./game.ts";
import { MagicPanel } from "./MagicPanel";
import { Features } from "./ClassPanel";
import {
  canSmite,
  followOptions,
  technique,
  smiteDice,
  surges,
  type Follow,
  sneakDice,
} from "./features.ts";
import { carried, supplies, usesArrows } from "./gear.ts";
import { Loadout } from "./Loadout";
import { Initiative } from "./Encounter";
import { attackingFighter, trickDice, damageDice } from "./combat.ts";
import { Track, Improve } from "./Progress";
import { levelOf } from "./progression.ts";
import { useState } from "react";
import { abilities, modifier, type PlayerAccess } from "./lobby.ts";
import { Die } from "./Die";
import { transport } from "./lobbyTransport.ts";
import { reliable, versatility, profile, checkBonus } from "./rules.ts";
import { cols, near } from "./atlas.ts";
import type { PlayerView, PlayerCommand } from "./party.ts";

function Physical({ sides }: { sides: number[] }) {
  return (
    <>
      {sides.map((n, i) => (
        <label key={i}>
          Dado {i + 1} · d{n}
          <input
            inputMode="numeric"
            name="face"
            type="number"
            required
            min={1}
            max={n}
          />
        </label>
      ))}
    </>
  );
}
const values = (form: HTMLFormElement) =>
  new FormData(form).getAll("face").map(Number);
export function PlayerGame({
  access,
  view: v,
  update,
  connectionError,
}: {
  access: PlayerAccess;
  view: PlayerView;
  update: (v: PlayerView) => void;
  connectionError: string;
}) {
  const [intent, setIntent] = useState(""),
    [sides, setSides] = useState(20),
    [ability, setAbility] = useState<number | null>(null);
  const [saved, markSaved] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [animating, animate] = useState(false);
  const [result, setResult] = useState<{
    sides: number;
    value: number;
    label: string;
    revision: number;
  }>();
  const [target, select] = useState(""),
    [secondAttack, setSecondAttack] = useState(""),
    [attack, setAttack] = useState(""),
    [trick, setTrick] = useState("");
  const [sneak, ambush] = useState(false);
  const [pickedRank, pickRank] = useState(0);
  const [smiteRank, chooseSmite] = useState(0);
  const s = v.sheet,
    level = levelOf(v.xp),
    stats = profile(s, v.five, level),
    manual = s.dice === "physical",
    pending = v.pendingCheck;
  const arrows =
    v.five && usesArrows(s.gear?.weapon) ? (carried(s).arrows ?? 0) : undefined;
  const extraDice = v.five ? sneakDice(s, level) : 0;
  const dieSides = pending ? 20 : sides,
    dieAbility = pending ? pending.ability : ability;
  const bonus =
    dieAbility === null ? 0 : checkBonus(s, v.five, dieAbility, pending, level);
  const requiredFace = pending ? pending.dc - bonus : 0;
  const minFace = reliable(s, v.five, level, pending) ? 10 : 1;
  const combat = v.combat,
    actor = combat ? attackingFighter(combat) : undefined,
    turn = actor ? actor.seat === access.seat : v.myTurn;
  const dead = !!v.dead?.[access.seat];
  const available = !dead && !v.paused && !v.ended && !connectionError && !busy;
  const canAct =
    available &&
    !savingFocus(combat) &&
    turn &&
    (!combat || combat.status === "active");
  const enemies =
      combat?.fighters.filter((f) => f.seat === null && f.hp > 0) ?? [],
    enemy = enemies.find((f) => f.id === target) ?? enemies[0];
  const shot = combat && actor && enemy ? aim(combat, actor, enemy) : undefined;
  const face = shot?.disadvantage
    ? Math.min(Number(attack), Number(secondAttack))
    : Number(attack);
  const hit =
    enemy &&
    actor &&
    face > 1 &&
    (face === 20 || face + actor.attack >= (shot?.ac ?? enemy.ac));
  const healing = stats.spell === "Cura ferite";
  const ward = stats.spell === "Armatura di Agathys";
  const ranks = v.ranks ?? [v.slots];
  const options =
    combat &&
    actor &&
    turn &&
    v.five &&
    !combat.follow &&
    (combat.extra ?? actor.attacks ?? 1) === 1
      ? followOptions(s, level)
      : [];
  const paladin = v.five && canSmite(s) && v.slots > 0;
  const smite = paladin && ranks[smiteRank - 1] ? smiteRank : 0;
  const rank = ranks[pickedRank - 1]
    ? pickedRank
    : Math.max(1, ranks.findIndex((n) => n > 0) + 1);
  const spellTargets =
    ward && actor
      ? [actor]
      : healing
        ? combat?.fighters.filter(
            (f) => f.seat !== null && !f.dead && f.hp < f.maxHp,
          )
        : enemies;
  const twice = pending?.mode && pending.mode !== "normale";
  async function send(command: PlayerCommand) {
    if (
      !available ||
      (!canAct &&
        !["equipment", "improve", "feature", "focusSave", "focusStop"].includes(
          command.type,
        ))
    )
      return;
    setBusy(true);
    markSaved(false);
    setError("");
    try {
      const next = await transport(access.mode).sendPlayer(
        access,
        v.revision,
        command,
      );
      update(next);
      if (command.type === "equipment") markSaved(true);
      chooseSmite(0);
      if (
        command.type === "march" ||
        command.type === "pass" ||
        command.type === "dodge"
      ) {
        setResult(undefined);
        setAttack("");
        setSecondAttack("");
        setTrick("");
        ambush(false);
      }
      if (command.type === "feature" || command.type === "useSlot")
        setResult(undefined);
      if (command.type === "intent") setIntent("");
      if (
        command.type === "focusSave" ||
        command.type === "focusStop" ||
        command.type === "initiative" ||
        command.type === "area" ||
        command.type === "preserve" ||
        command.type === "attack" ||
        command.type === "cantrip" ||
        command.type === "cast" ||
        command.type === "deathSave" ||
        command.type === "stabilize" ||
        command.type === "roll"
      ) {
        const rr = next.lastRoll,
          c = next.combat?.last;
        setAttack("");
        setSecondAttack("");
        ambush(false);
        setTrick("");
        select("");
        if (command.type === "roll" && rr)
          setResult({
            sides: rr.sides,
            value: rr.value,
            revision: next.revision,
            label:
              "Risultato " +
              rr.value +
              (rr.effective ? " · Dote affidabile → " + rr.effective : "") +
              " · bonus " +
              rr.bonus +
              " · totale " +
              rr.total +
              (rr.success === undefined
                ? ""
                : rr.success
                  ? " · Successo"
                  : " · Fallimento"),
          });
        else if (c && c.values.length)
          setResult({
            sides: c.sides[0],
            value: c.values[0],
            label: next.combat!.log[0],
            revision: next.revision,
          });
        else setResult(undefined);
        animate(!manual && (command.type === "roll" || !!c?.values.length));
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="player-page">
      <header>
        <div>
          <small>
            PERSONAGGIO · {s.className} ·{" "}
            {v.five ? "5E · LIV. " + level : "SEMPLIFICATO"}
          </small>
          <h1>{s.characterName}</h1>
        </div>
        <b>
          PF {v.health?.[access.seat]}/{stats.hp}
        </b>
      </header>
      <article>
        <small>
          {v.ended
            ? "SESSIONE CONCLUSA"
            : v.paused
              ? "IN PAUSA"
              : turn
                ? "È IL TUO TURNO"
                : "TURNO DI " + (actor?.name ?? v.active)}
        </small>
        <h2>{v.zone}</h2>
        {v.five && <p>{worldTime(v.worldMinutes)}</p>}
        <p>{v.description}</p>
        <p>{v.goal}</p>
        {v.log[0] && (
          <p className="table-tip" aria-live="polite">
            {v.log[0]}
          </p>
        )}
      </article>
      {connectionError && (
        <p role="alert" className="setup-error">
          {connectionError} · Riconnessione automatica.
        </p>
      )}
      {error && (
        <p role="alert" className="setup-error">
          {error}
        </p>
      )}
      {dead && (
        <p role="status">
          Il tuo personaggio è morto. Il master può rettificare i PF dopo lo
          scontro.
        </p>
      )}
      {v.five && !combat && !v.ended && !dead && (
        <Improve
          key={s.boosts?.length ?? 0}
          scores={stats.scores}
          count={stats.improvements}
          disabled={!available || !!pending || !!v.dmWork}
          send={send}
        />
      )}
      {v.five &&
        !v.ended &&
        !dead &&
        s.className === "Guerriero" &&
        level >= 2 && (
          <p className="table-tip">
            Azione impetuosa · {surges(level) - (s.surges ?? 0)}/{surges(level)}
            . Selezionala sull’ultimo attacco per un’altra azione Attaccare.
            Recupero con riposo breve o lungo.
          </p>
        )}
      {v.five && !v.ended && !dead && !combat?.waiting && (
        <Features
          v={v}
          seat={access.seat}
          available={available && !animating}
          canAct={canAct && !animating}
          send={send}
        />
      )}
      {combat && (
        <article>
          <h2>Combattimento</h2>
          {turn && combat.waiting && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  type: "initiative",
                  ...(manual
                    ? {
                        physical: Number(
                          new FormData(e.currentTarget).get("face"),
                        ),
                      }
                    : {}),
                });
              }}
            >
              <fieldset disabled={!canAct || animating}>
                <p>
                  Il tavolo aggiunge automaticamente il modificatore di
                  Destrezza.
                </p>
                {manual && (
                  <label>
                    Iniziativa · d20
                    <input
                      type="number"
                      inputMode="numeric"
                      name="face"
                      min={1}
                      max={20}
                      required
                    />
                  </label>
                )}
                <button className="gold">
                  {manual ? "Registra iniziativa" : "Tira iniziativa"}
                </button>
              </fieldset>
            </form>
          )}
          <Initiative
            combat={combat}
            move={
              canAct && !animating && !combat.waiting && actor?.hp
                ? (cell) => void send({ type: "march", cell })
                : undefined
            }
          />
          {turn && actor?.dying && combat.status === "active" && (
            <form
              key={"save" + v.revision}
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  type: "deathSave",
                  physical: manual ? values(e.currentTarget) : undefined,
                });
              }}
            >
              <fieldset disabled={!canAct || animating}>
                <p>
                  A zero PF tira il d20.{" "}
                  {s.className === "Monaco" && level >= 14
                    ? "Aggiungi +" + stats.prof + " per Anima adamantina. "
                    : ""}
                  Da 10 in su segni un successo. Tre successi ti stabilizzano,
                  tre fallimenti causano la morte. Con 1 segna due fallimenti.
                  Con 20 recuperi un PF e puoi agire.
                </p>
                {manual && <Physical sides={[20]} />}
                <button className="gold">Salvezza contro morte</button>
              </fieldset>
            </form>
          )}
          {turn &&
            !combat.waiting &&
            !!actor?.hp &&
            combat.status === "active" && (
              <>
                <form
                  key={"attack" + v.revision}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const follow = new FormData(e.currentTarget).get(
                      "technique",
                    ) as Follow | null;
                    void send({
                      type: "attack",
                      ...(follow ? { follow } : {}),
                      ...(smite ? { smite } : {}),
                      sneak: sneak && extraDice > 0,
                      target: enemy.id,
                      ...(manual ? { physical: values(e.currentTarget) } : {}),
                    });
                  }}
                >
                  <fieldset disabled={!canAct || animating}>
                    <label>
                      Bersaglio
                      <select
                        value={enemy?.id}
                        onChange={(e) => select(e.target.value)}
                      >
                        {enemies.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {shot && actor.cell !== undefined && (
                      <p role="status">
                        {shot.steps} caselle · CA {shot.ac}
                        {shot.cover ? " · mezza copertura +2" : ""}
                        {!shot.allowed ? " · Avvicinati per attaccare." : ""}
                      </p>
                    )}
                    {shot?.disadvantage && (
                      <p>Svantaggio · vale il d20 più basso.</p>
                    )}
                    {combat.follow && (
                      <p className="table-tip">
                        {technique[combat.follow]} · {combat.extra}{" "}
                        {combat.extra === 1
                          ? "colpo disponibile"
                          : "colpi disponibili"}{" "}
                        · {actor.dice ?? 1}d{actor.damage} per colpo
                      </p>
                    )}
                    {!!options.length && (
                      <label>
                        Dopo questo attacco
                        <select name="technique" defaultValue="">
                          <option value="">Concludi il turno</option>
                          {options.map((o) => (
                            <option key={o} value={o}>
                              {technique[o]} ·{" "}
                              {o === "flurry"
                                ? "2 colpi, 1 ki"
                                : o === "martial"
                                  ? "1 colpo senz’armi"
                                  : "altra azione Attaccare"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {paladin && (
                      <label>
                        Punizione divina
                        <select
                          value={smite}
                          onChange={(e) => chooseSmite(Number(e.target.value))}
                        >
                          <option value={0}>Nessuno slot</option>
                          {ranks.map((n, i) =>
                            n > 0 ? (
                              <option key={i} value={i + 1}>
                                {i + 1}° · +{smiteDice(i + 1)}d8 · {n} disp.
                              </option>
                            ) : null,
                          )}
                        </select>
                        <small>Consumi lo slot solo se colpisci.</small>
                      </label>
                    )}
                    {extraDice > 0 && (
                      <label>
                        <input
                          type="checkbox"
                          checked={sneak}
                          onChange={(e) => ambush(e.target.checked)}
                        />{" "}
                        Attacco furtivo +{extraDice}d6 · condizioni verificate
                        dal master
                      </label>
                    )}
                    {manual && (
                      <>
                        <label>
                          Attacco · d20
                          <input
                            type="number"
                            name="face"
                            min={1}
                            max={20}
                            required
                            value={attack}
                            onChange={(e) => setAttack(e.target.value)}
                          />
                        </label>
                        {shot?.disadvantage && (
                          <label>
                            Secondo d20
                            <input
                              type="number"
                              name="face"
                              min={1}
                              max={20}
                              required
                              value={secondAttack}
                              onChange={(e) => setSecondAttack(e.target.value)}
                            />
                          </label>
                        )}
                        {hit && (
                          <Physical
                            sides={damageDice(
                              actor,
                              face,
                              sneak ? extraDice : 0,
                              smite,
                            )}
                          />
                        )}
                      </>
                    )}
                    {arrows !== undefined && (
                      <p role="status">
                        {arrows
                          ? "Frecce rimaste · " + arrows
                          : "Frecce esaurite. Scegli un’altra azione o passa il turno."}
                      </p>
                    )}
                    <button
                      disabled={arrows === 0 || !shot?.allowed}
                      className="gold"
                    >
                      Attacca
                    </button>
                  </fieldset>
                </form>
                <nav>
                  {!combat.extra && (
                    <button
                      disabled={!canAct || animating}
                      onClick={() => void send({ type: "dodge" })}
                    >
                      Schivare
                    </button>
                  )}
                  <button
                    disabled={!canAct || animating}
                    onClick={() => void send({ type: "pass" })}
                  >
                    {combat.extra
                      ? "Rinuncia ai colpi rimasti"
                      : "Passa il turno"}
                  </button>
                </nav>
                {!combat.extra && (
                  <p>
                    Schivare dà svantaggio agli attacchi nemici contro di te
                    fino al tuo prossimo turno.
                  </p>
                )}
                {!combat.extra && combat.fighters.some((f) => f.dying) && (
                  <form
                    key={"aid" + v.revision}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send({
                        type: "stabilize",
                        target: String(
                          new FormData(e.currentTarget).get("ally"),
                        ),
                        physical: manual ? values(e.currentTarget) : undefined,
                      });
                    }}
                  >
                    <fieldset disabled={!canAct || animating}>
                      <label>
                        Soccorri un alleato
                        <select name="ally">
                          {combat.fighters
                            .filter((f) => f.dying)
                            .map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      {manual && <Physical sides={[20]} />}
                      <button>Stabilizza · Medicina CD 10</button>
                    </fieldset>
                  </form>
                )}
                {v.five && !combat.extra && (
                  <MagicPanel
                    key={v.revision}
                    v={v}
                    level={level}
                    disabled={!canAct || animating}
                    send={send}
                  />
                )}
                {!combat.extra && stats.cantrip && enemy && (
                  <form
                    key={"trick" + v.revision}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send({
                        type: "cantrip",
                        target: enemy.id,
                        ...(manual
                          ? { physical: values(e.currentTarget) }
                          : {}),
                      });
                    }}
                  >
                    <fieldset disabled={!canAct || animating}>
                      <p>
                        <b>{stats.cantrip.name}</b> · {enemy.name} · senza slot
                      </p>
                      <p>
                        {stats.cantrip.save
                          ? "Salvezza automatica " +
                            stats.cantrip.save +
                            " contro CD " +
                            (8 + stats.spellAttack)
                          : "Tiro per colpire +" + stats.spellAttack}{" "}
                        · {stats.cantripDice}d{stats.cantrip.sides}
                      </p>
                      {manual && (
                        <>
                          {stats.cantrip.save ? (
                            <p>
                              Inserisci i danni prima della salvezza del
                              bersaglio.
                            </p>
                          ) : (
                            <label>
                              Trucchetto · d20
                              <input
                                type="number"
                                name="face"
                                min={1}
                                max={20}
                                required
                                value={trick}
                                onChange={(e) => setTrick(e.target.value)}
                              />
                            </label>
                          )}
                          <Physical
                            sides={trickDice(stats, Number(trick), enemy.ac)}
                          />
                        </>
                      )}
                      <button>Lancia trucchetto</button>
                    </fieldset>
                  </form>
                )}
                {!combat.extra && stats.spell && !!spellTargets?.length && (
                  <form
                    key={"spell" + v.revision}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send({
                        type: "cast",
                        rank,
                        target: String(
                          new FormData(e.currentTarget).get("target"),
                        ),
                        ...(manual
                          ? { physical: values(e.currentTarget) }
                          : {}),
                      });
                    }}
                  >
                    <fieldset disabled={!canAct || animating || !v.slots}>
                      <label>
                        Livello slot
                        <select
                          value={rank}
                          onChange={(e) => pickRank(Number(e.target.value))}
                        >
                          {ranks.map((n, i) =>
                            stats.ranks[i] ? (
                              <option key={i} value={i + 1} disabled={!n}>
                                {i + 1}° · {n} disponibili
                              </option>
                            ) : null,
                          )}
                        </select>
                      </label>
                      <label>
                        {stats.spell} · {v.slots} slot
                        <select name="target">
                          {spellTargets.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      {manual && !ward && (
                        <Physical
                          key={rank}
                          sides={Array(healing ? rank : 2 + rank).fill(
                            healing ? 8 : 4,
                          )}
                        />
                      )}
                      <button>Lancia incantesimo</button>
                    </fieldset>
                  </form>
                )}
              </>
            )}
        </article>
      )}
      {result && (
        <article>
          {!manual && (
            <Die
              key={result.revision}
              sides={result.sides}
              value={result.value}
              done={() => animate(false)}
            />
          )}
          <output aria-live="polite">
            {animating ? "Lancio…" : result.label}
          </output>
        </article>
      )}
      {!v.ended && !combat && (
        <>
          {!pending && (
            <article>
              <h2>Cosa vuoi fare?</h2>
              {v.dmWork ? (
                <p>Il master sta valutando l’azione.</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send({ type: "intent", text: intent });
                  }}
                >
                  <fieldset disabled={!canAct}>
                    <textarea
                      aria-label="Azione del personaggio"
                      required
                      rows={3}
                      maxLength={500}
                      placeholder="Descrivi la tua azione…"
                      value={intent}
                      onChange={(e) => setIntent(e.target.value)}
                    />
                    <button className="gold">Invia al tavolo</button>
                  </fieldset>
                </form>
              )}
              <details>
                <summary>
                  Movimento · {String.fromCharCode(65 + (v.cell % cols))}
                  {1 + Math.floor(v.cell / cols)}
                </summary>
                <div className="ability-grid">
                  {[-10, -9, -8, -1, 0, 1, 8, 9, 10].map((d, i) => (
                    <button
                      key={i}
                      disabled={
                        !canAct || !!v.dmWork || !near(v.cell, v.cell + d)
                      }
                      onClick={() =>
                        void send({ type: "walk", cell: v.cell + d })
                      }
                    >
                      {["↖", "↑", "↗", "←", "◆", "→", "↙", "↓", "↘"][i]}
                    </button>
                  ))}
                </div>
              </details>
            </article>
          )}
          <article>
            <h2>Dadi · {manual ? "fisici" : "digitali"}</h2>
            <form
              key={v.revision + "-" + dieSides}
              onSubmit={(e) => {
                e.preventDefault();
                const [physical, second] = values(e.currentTarget);
                void send({
                  type: "roll",
                  sides: dieSides,
                  ability: dieAbility,
                  physical,
                  second,
                });
              }}
            >
              <fieldset disabled={!canAct || animating}>
                {pending ? (
                  <p>
                    <b>
                      Prova richiesta ·{" "}
                      {pending.skill ?? abilities[pending.ability]} · CD{" "}
                      {pending.dc}
                    </b>{" "}
                    · {pending.reason} · {pending.mode ?? "normale"}
                  </p>
                ) : (
                  <nav>
                    {[4, 6, 8, 10, 12, 20].map((n) => (
                      <button
                        type="button"
                        key={n}
                        className={dieSides === n ? "gold" : ""}
                        onClick={() => setSides(n)}
                      >
                        d{n}
                      </button>
                    ))}
                  </nav>
                )}
                <label>
                  Caratteristica
                  <select
                    disabled={!!pending}
                    value={dieAbility ?? ""}
                    onChange={(e) =>
                      setAbility(
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  >
                    <option value="">Tiro libero</option>
                    {abilities.map((a, i) => (
                      <option key={a} value={i}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Modificatore totale {bonus >= 0 ? "+" : ""}
                  {bonus}
                  {pending
                    ? (minFace === 10
                        ? " · minimo 10 per Dote affidabile"
                        : "") +
                      (requiredFace <= minFace
                        ? " · successo garantito"
                        : requiredFace > 20
                          ? " · CD oltre il massimo"
                          : " · serve " + requiredFace + " sul dado")
                    : ""}
                </p>
                {manual && <Physical sides={twice ? [20, 20] : [dieSides]} />}
                <button className="gold">
                  {manual ? "Registra risultato" : "Lancia dado"}
                </button>
              </fieldset>
            </form>
          </article>
        </>
      )}
      <article>
        <h2>La tua scheda</h2>
        <p>
          {s.species} · {s.background}
        </p>
        <div className="ability-grid">
          {abilities.map((a, i) => (
            <div key={a}>
              <small>{a}</small>
              <strong>{stats.scores[i]}</strong>
              <p>Mod. {modifier(stats.scores[i])}</p>
            </div>
          ))}
        </div>
        {v.five && (
          <>
            <Track xp={v.xp} />
            <p>
              CA {stats.ac} · Dadi vita {v.diceLeft ?? level}/{level} d
              {stats.hd} · Attacchi {stats.attacks}
            </p>
            {!!versatility(s, true, level) && (
              <p>
                Factotum · +{versatility(s, true, level)} alle prove senza
                competenza e all’iniziativa.
              </p>
            )}
            {s.className === "Ladro" && level >= 11 && (
              <p>
                Dote affidabile · minimo 10 sul d20 nelle prove con competenza.
              </p>
            )}
            {!!speedBonus(s, level) && (
              <p>
                Movimento tattico · +{speedBonus(s, level)} caselle per turno.
              </p>
            )}
            {s.className === "Monaco" && level >= 14 && (
              <p>Anima adamantina · competenza in tutti i tiri salvezza.</p>
            )}
            <p>Competenze · {stats.trained.join(", ")}</p>
            <p>
              Tiri salvezza · {stats.saves.map((i) => abilities[i]).join(", ")}
            </p>
          </>
        )}
        {stats.cantrip && (
          <p>
            Trucchetto · {stats.cantrip.name} · {stats.cantripDice}d
            {stats.cantrip.sides} · senza slot
          </p>
        )}
        {stats.spell && (
          <p>
            {stats.spell} · {v.slots}/{stats.slots} slot ·{" "}
            {ward
              ? "5 PF temporanei e 5 danni da gelo per livello dello slot, fino a fine incontro"
              : healing
                ? "1d8 per livello dello slot più modificatore su un alleato ferito"
                : "2 dardi più uno per livello dello slot, 1d4 + 1 ciascuno sullo stesso avversario"}
            <br />
            {ranks
              .map((n, i) =>
                stats.ranks[i] ? i + 1 + "° · " + n + "/" + stats.ranks[i] : "",
              )
              .filter(Boolean)
              .join(" / ")}
          </p>
        )}
        <form
          key={JSON.stringify([s.inventory, s.dice, s.gear, s.pack])}
          onChange={() => markSaved(false)}
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            await send({
              type: "equipment",
              ...(v.five
                ? {
                    pack: Object.fromEntries(
                      supplies
                        .filter((o) => data.has("qty." + o.id))
                        .map((o) => [o.id, Number(data.get("qty." + o.id))]),
                    ),
                    gear: {
                      weapon: String(data.get("weapon")),
                      armor: String(data.get("armor")),
                      shield: data.has("shield"),
                    },
                  }
                : {}),
              inventory: String(data.get("inventory")),
              dice: data.get("dice") as typeof s.dice,
            });
          }}
        >
          <fieldset
            disabled={
              !available || !!combat || !!v.dmWork || !!pending || animating
            }
          >
            {v.five && (
              <Loadout
                sheet={s}
                scores={stats.scores}
                level={level}
                prof={stats.prof}
              />
            )}
            <label>
              Inventario
              <textarea
                name="inventory"
                rows={4}
                maxLength={1000}
                defaultValue={s.inventory}
              />
            </label>
            <label>
              Preferenza dadi
              <select name="dice" defaultValue={s.dice}>
                <option value="digital">Digitali</option>
                <option value="physical">Fisici</option>
              </select>
            </label>
            <button>Salva modifiche</button>
            {saved && <p role="status">Scheda aggiornata</p>}
          </fieldset>
        </form>
      </article>
      <article>
        <h2>Missioni</h2>
        {v.quests?.map((q, i) => (
          <p key={i}>
            {q.done ? "✓" : "◇"} {q.text}
          </p>
        ))}
      </article>
      <article>
        <h2>Diario del gruppo</h2>
        {v.log.map((msg, i) => (
          <p key={i}>{msg}</p>
        ))}
      </article>
    </div>
  );
}
