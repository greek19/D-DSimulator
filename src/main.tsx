import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { apply, type Action } from "./game.ts";
import { DMPanel } from "./DMPanel";
import { Setup } from "./Setup";
import { PlayerPage } from "./Lobby";
import { parseInvite, inviteUrl, type HostAccess } from "./lobby.ts";
import type { HostCommand } from "./party.ts";
import {transport,pollDelay} from "./lobbyTransport.ts";
import { beginGenerated, defaultSettings, restoreTable, syncParty, type Table } from "./sessionSetup.ts";
import type { CampaignSettings, GeneratedCampaign } from "./campaignGenerator.ts";
import { roll } from "./dice.ts";
import { Die } from "./Die";
import { MapBoard } from "./Map";
import "./style.css";

const key = "table-v2";
function load(): Table {
  try { return restoreTable(localStorage.getItem(key) ?? localStorage.getItem("table-v1")); }
  catch { return { settings: defaultSettings() }; }
}
type Throw = Extract<Action, { type: "roll" }>;
function Roller({ record, preference }: { record: (a: Throw) => Promise<boolean>; preference: CampaignSettings["dice"] }) {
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
          if(busy)return;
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
          if(!await record(action)){lock(false);return;}
          mark(!!manual);
          save(action);
          bump(serial + 1);
          lock(!manual);
        }}
      >
        <fieldset disabled={busy}>
          <label>Modalità<select value={mode} onChange={e => setMode(e.target.value as CampaignSettings["dice"])}><option value="digital">Digitale animato</option><option value="physical">Fisico</option></select></label>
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
          {mode === "physical" && <label>Risultato del dado fisico
            <input key={sides} name="manual" type="number" min="1" max={sides} required />
          </label>}
          <button className="gold">{mode === "physical" ? "Registra risultato" : "Lancia il dado"}</button>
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
  const { settings, session: s, paused } = table;
  const [voiceStatus, setVoiceStatus] = useState("");
  const [connectionError,setConnectionError]=useState("");
  const [commandBusy,setCommandBusy]=useState(false);
  const [dmAutomatic,setDMAutomatic]=useState(false);
  const changeSettings = (settings: CampaignSettings) => save(t => ({ ...t, settings }));
  function speakOpening() {
    if (!table.opening || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) { setVoiceStatus("Lettura vocale non disponibile."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(table.opening);
    utterance.lang = "it-IT";
    utterance.onerror = () => setVoiceStatus("Lettura non riuscita; il testo resta disponibile.");
    utterance.onend = () => setVoiceStatus("");
    setVoiceStatus("Lettura in corso…");
    window.speechSynthesis.speak(utterance);
  }
  function stopVoice() { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setVoiceStatus(""); }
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
  useEffect(()=>{
    const access=table.party;
    if(!access){setConnectionError("");return;}
    let active=true;let timer:ReturnType<typeof setTimeout>;
    async function poll(){let failed=false;try{if(document.hidden)return;const view=await transport(access!.mode).hostGame(access!);if(active){save(t=>syncParty(t,access!,view));setConnectionError("");}if(view.session.ended)active=false;}catch(e){failed=true;if(active)setConnectionError(e instanceof Error?e.message:String(e));}finally{if(active)timer=setTimeout(poll,pollDelay(access!.mode,failed));}}
    void poll();return()=>{active=false;clearTimeout(timer);};
  },[table.party]);
  async function begin(generated:GeneratedCampaign,access?:HostAccess){
    const t=beginGenerated(generated);
    if(access){
      const view=await transport(access.mode).startGame(access,t.session!);
      save({...t,party:access,revision:view.revision,session:view.session,paused:view.paused});
      try{localStorage.removeItem("dd-lobby-host-v1");}catch{}
    }else save(t);
    warn("");window.scrollTo(0,0);
  }
  async function act(a:HostCommand){
    if(commandBusy||connectionError||!s||s.ended)return false;
    warn("");
    if(table.party){
      setCommandBusy(true);
      try{const view=await transport(table.party.mode).sendHost(table.party,table.revision!,a);save(t=>syncParty(t,table.party!,view));return true;}
      catch(e){warn(e instanceof Error?e.message:String(e));return false;}finally{setCommandBusy(false);}
    }else{
      try{
        if(a.type==="pause"||a.type==="resume")save(t=>({...t,paused:a.type==="pause"}));
        else if(a.type==='check'||a.type==='cancelCheck'||a.type==='dmResolve'||a.type==='startCombat'||a.type==='enemyAttack'||a.type==='endCombat'||a.type==='rest')return false;
        else if(!paused){const next=apply(s,a);save(t=>({...t,session:next}));}else return false;
        return true;
      }catch(e){warn(e instanceof Error?e.message:String(e));return false;}
    }
  }
  useEffect(()=>{const c=table.combat;if(!dmAutomatic||!c||c.status!=='active'||c.fighters[c.index].seat!==null||paused||commandBusy||connectionError||s?.ended)return;const timer=setTimeout(()=>void act({type:'enemyAttack'}),1200);return()=>clearTimeout(timer);},[dmAutomatic,table.revision,table.combat,paused,commandBusy,connectionError,s?.ended]);
  return (
    <>
      <header>
        <div>
          <small>✧　TAVOLO DEL MASTER</small>
          <h1>{s ? s.campaign.title : "Nuova partita"}</h1>
        </div>
        <nav>
          <button onClick={() => open("rules")}>Regole</button>
          <button disabled={!!s&&(!!paused||s.ended||commandBusy||!!connectionError)} onClick={() => open("dice")}>Dadi</button>
          {s && !s.ended && <button onClick={() => open("preferences")}>Preferenze</button>}
        </nav>
      </header>
      {warning && <p role="alert">{warning}</p>}
      {connectionError&&<p role="alert" className="setup-error">{connectionError} · Riconnessione automatica.</p>}
      {table.party&&<article className="party-strip"><small>PARTITA CONDIVISA · {table.party.mode==='remote'?'ONLINE':'PROVA LOCALE'}</small><span>Posti: {settings.players.length} · revisione {table.revision}</span><details><summary>Link per rientrare nelle schede</summary><nav>{settings.players.map((name,i)=><a key={i} href={inviteUrl(window.location.href,table.party!,i)} target="_blank" rel="noreferrer">{name} ↗</a>)}</nav></details></article>}
      {!s ? (
        <Setup settings={settings} change={changeSettings} begin={begin} />
      ) : paused ? (
        <article className="setup-hero"><small>SESSIONE IN PAUSA</small><h2>{s.campaign.title}</h2><p>Il gruppo è a {s.campaign.zones[s.current].name}. {table.party?.mode==='remote'?'La sessione è salvata sul server (scadenza 24 ore).':'La sessione è salvata in questo browser.'}</p><button className="gold" disabled={commandBusy||!!connectionError} onClick={() => void act({type:"resume"})}>Riprendi la partita</button></article>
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
            {table.opening && <details open={s.turn===0}><summary>Prologo del Dungeon Master</summary><p>{table.opening}</p>{settings.narration==="voice" && <><nav><button onClick={speakOpening}>Ascolta</button><button onClick={stopVoice}>Ferma</button></nav><p role="status">{voiceStatus}</p></>}</details>}
            {settings.assistance !== "free" && !s.ended && <p className="table-tip">{settings.assistance==="tutorial"?"Per iniziare, leggi il prologo e scegli una zona collegata. Usa Regole per capire i tiri.":"Esplora una zona collegata o discuti la prossima azione con il gruppo."}</p>}
            {settings.rules==="5e" && <p className="table-tip">Motore 5e non ancora disponibile: le prove usano le regole del prototipo.</p>}
            {!s.ended && <DMPanel session={s} settings={settings} revision={table.revision} automatic={dmAutomatic} setAutomatic={setDMAutomatic} disabled={commandBusy||!!connectionError||!!table.pendingCheck||!!table.combat} record={text=>act({type:"note",text})} work={table.dmWork} resolve={table.party?reply=>act({type:'dmResolve',...reply}):undefined} requestCheck={table.party?reply=>reply.check?act({type:'check',...reply.check,narration:reply.narration}):Promise.resolve(false):undefined}/>}
            {table.party&&!s.ended&&<article><h2>Combattimento · beta</h2>{!table.combat&&<><p>{table.health?.map((hp,i)=>`${settings.players[i]}: ${hp}/${table.maxHealth?.[i]??hp} PF`).join(' · ')}</p><nav><button disabled={commandBusy||!!table.rested||!!table.dmWork||!!table.pendingCheck} onClick={()=>void act({type:'rest',kind:'short'})}>Riposo breve</button><button disabled={commandBusy||!!table.dmWork||!!table.pendingCheck} onClick={()=>void act({type:'rest',kind:'long'})}>Riposo lungo</button></nav></>}{table.combat?<><p>Round {table.combat.round} · {table.combat.status==='active'?'Turno di '+table.combat.fighters[table.combat.index].name:table.combat.status==='victory'?'Vittoria':'Sconfitta'}</p>{table.combat.fighters.map(f=><p key={f.id}>{f.name} · PF {f.hp}/{f.maxHp} · CA {f.ac}</p>)}{table.combat.status==='active'&&table.combat.fighters[table.combat.index].seat===null&&<button disabled={commandBusy} onClick={()=>void act({type:'enemyAttack'})}>Attacco nemico</button>}<button disabled={commandBusy} onClick={()=>void act({type:'endCombat'})}>Termina incontro</button></>:<form onSubmit={e=>{e.preventDefault();void act({type:'startCombat',enemies:Number(new FormData(e.currentTarget).get('enemies'))});}}><label>Predoni<input name="enemies" type="number" min="1" max="6" defaultValue="1" required/></label><button disabled={commandBusy||!!table.pendingCheck||!!table.dmWork}>Avvia incontro</button></form>}</article>}
            {table.pendingCheck&&!s.ended&&<article><b>Prova in attesa · CD {table.pendingCheck.dc}</b><p>{table.pendingCheck.reason}</p><button disabled={commandBusy} onClick={()=>void act({type:'cancelCheck'})}>Annulla prova</button></article>}
            {!s.ended ? (
              <>
                <button className="gold" disabled={commandBusy||!!connectionError} onClick={() => void act({ type: "next" })}>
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
                <button onClick={() => save({ settings })}>
                  Riapri configurazione
                </button>
                <button
                  onClick={() => {
                    if (confirm("Sostituire la campagna salvata?"))
                      save({ settings: defaultSettings() });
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
      {s && !s.ended && !paused && (
        <nav className="session-controls"><button disabled={commandBusy||!!connectionError} onClick={() => { stopVoice(); void act({type:"pause"}); }}>Metti in pausa</button><button
          onClick={() => {
            if (confirm("Concludere e passare al riepilogo?")) { stopVoice(); act({ type: "end" }); }
          }}
        >
          Concludi sessione
        </button></nav>
      )}
      <dialog ref={dialog} onClose={() => open("")}>
        {panel === "dice" ? (
          <Roller record={async a=>s?act(a):true} preference={settings.dice} />
        ) : panel === "preferences" ? (
          <><h2>Preferenze di gioco</h2><label>Assistenza<select value={settings.assistance} onChange={e=>changeSettings({...settings,assistance:e.target.value as CampaignSettings["assistance"]})}><option value="tutorial">Tutorial</option><option value="guided">Guidata</option><option value="free">Libera</option></select></label><label>Dadi<select value={settings.dice} onChange={e=>changeSettings({...settings,dice:e.target.value as CampaignSettings["dice"]})}><option value="digital">Digitali</option><option value="physical">Fisici</option></select></label><label>Narrazione<select value={settings.narration} onChange={e=>{stopVoice();changeSettings({...settings,narration:e.target.value as CampaignSettings["narration"]});}}><option value="text">Testo</option><option value="voice">Voce e testo</option></select></label><p>Regolamento e durata restano quelli scelti all’avvio.</p></>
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
const invitation = parseInvite(window.location.hash);
createRoot(document.getElementById("root")!).render(invitation ? <PlayerPage access={invitation} /> : window.location.hash.includes("join=") ? <article><h1>Invito non valido</h1><p>Chiedi al tablet un nuovo link.</p></article> : <App />);
