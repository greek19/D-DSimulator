import { useState } from 'react';
import { abilities, modifier, type PlayerAccess } from './lobby.ts';
import { Die } from './Die';
import {transport} from './lobbyTransport.ts';
import type { PlayerView, PlayerCommand, RollResult } from './party.ts';

export function PlayerGame({access,view,update,connectionError}:{access:PlayerAccess;view:PlayerView;update:(v:PlayerView)=>void;connectionError:string}){
  const [intent,setIntent]=useState('');
  const [sides,setSides]=useState(20);
  const [ability,setAbility]=useState<number|null>(null);
  const [physical,setPhysical]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState<{roll:RollResult;revision:number}>();
  const [animating,setAnimating]=useState(false);
  const s=view.sheet;
  const pending=view.pendingCheck;const dieSides=pending?20:sides;const dieAbility=pending?pending.ability:ability;
  const combat=view.combat;const combatTurn=!!combat&&combat.status==='active'&&combat.fighters[combat.index].id==='p'+access.seat;
  const canAct=(combat?combatTurn:view.myTurn)&&!view.paused&&!view.ended&&!connectionError;
  async function send(command:PlayerCommand){
    if(busy||!canAct)return;
    setBusy(true);setError('');
    try{
      const next=await transport(access.mode).sendPlayer(access,view.revision,command);
      update(next);
      if(command.type==='intent')setIntent('');
      else if(command.type==='roll'&&next.lastRoll){setResult({roll:next.lastRoll,revision:next.revision});setAnimating(next.lastRoll.mode==='digital');setPhysical('');}
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  }
  return <div className="player-page">
    <header><div><small>✧　PERSONAGGIO · {s.className}</small><h1>{s.characterName}</h1></div></header>
    <article><small>{view.ended?'SESSIONE CONCLUSA':view.paused?'IN PAUSA':view.myTurn?'È IL TUO TURNO':'TURNO DI '+view.active}</small><h2>{view.zone}</h2><p>{view.description}</p><p>{view.title} · {view.goal}</p>{!canAct&&!view.ended&&!view.paused&&!connectionError&&<p>Attendi il tuo turno. Il tablet decide quando passare al prossimo personaggio.</p>}</article>
    {connectionError&&<p role="alert" className="setup-error">{connectionError} · Riconnessione automatica.</p>}
    {combat&&<article><h2>Combattimento · round {combat.round}</h2><p>{combat.status==='active'?'Turno di '+combat.fighters[combat.index].name:combat.status==='victory'?'Vittoria':'Sconfitta'}</p>{combat.fighters.map(f=><div key={f.id}><p>{f.name} · PF {f.hp}/{f.maxHp} · CA {f.ac}</p>{f.seat===null&&f.hp>0&&<button disabled={!canAct||busy} onClick={()=>void send({type:'attack',target:f.id})}>Attacca</button>}</div>)}</article>}
    {!view.ended&&!combat&&<><article><h2>Cosa vuoi fare?</h2><p>Descrivi liberamente un'azione. In questa prova il tablet la riceve nel diario; il Dungeon Master può rispondere dal tablet.</p><form onSubmit={e=>{e.preventDefault();void send({type:'intent',text:intent});}}><fieldset disabled={!canAct||busy||!!pending}><textarea aria-label="Azione del personaggio" required rows={3} maxLength={500} value={intent} onChange={e=>setIntent(e.target.value)}/><button className="gold">Invia al tavolo</button></fieldset></form></article>
    <article><h2>Dadi · {s.dice==='digital'?'digitali':'fisici'}</h2><form onSubmit={e=>{e.preventDefault();void send({type:'roll',sides:dieSides,ability:dieAbility,...(s.dice==='physical'?{physical:Number(physical)}:{})});}}><fieldset disabled={!canAct||busy||animating}>
      {pending&&<p><b>Prova richiesta: {abilities[pending.ability]} · CD {pending.dc}</b> · {pending.reason}</p>}<nav>{[4,6,8,10,12,20].map(n=><button type="button" key={n} disabled={!!pending} className={dieSides===n?'gold':''} onClick={()=>{setSides(n);setPhysical('');}}>d{n}</button>)}</nav>
      <label>Caratteristica<select disabled={!!pending} value={dieAbility??''} onChange={e=>setAbility(e.target.value===''?null:Number(e.target.value))}><option value="">Tiro libero (nessun bonus)</option>{abilities.map((a,i)=><option key={a} value={i}>{a} ({modifier(s.scores[i])>=0?'+':''}{modifier(s.scores[i])})</option>)}</select></label>
      {s.dice==='physical'&&<label>Risultato fisico<input required type="number" min="1" max={dieSides} value={physical} onChange={e=>setPhysical(e.target.value)}/></label>}
      <button className="gold">{s.dice==='digital'?'Lancia dado':'Registra risultato'}</button>
    </fieldset></form>{result&&<>{result.roll.mode==='digital'&&<Die key={result.revision} sides={result.roll.sides} value={result.roll.value} done={()=>setAnimating(false)}/>}<output aria-live="polite">{animating?'Lancio…':'Risultato '+result.roll.value+' · bonus '+result.roll.bonus+' · totale '+result.roll.total+(result.roll.success===undefined?'':result.roll.success?' · Successo':' · Fallimento')}</output></>}</article></>}
    {error&&<p role="alert" className="setup-error">{error}</p>}
    <article><h2>La tua scheda</h2>{view.health&&<p>PF {view.health[access.seat]}/{view.maxHealth?.[access.seat]}</p>}<p>{s.species} · {s.background}</p><div className="ability-grid">{abilities.map((a,i)=><div key={a}><small>{a}</small><strong>{s.scores[i]}</strong><p>Mod. {modifier(s.scores[i])}</p></div>)}</div><h3>Inventario</h3><p>{s.inventory||'Nessun appunto'}</p><p>La scheda iniziale è bloccata durante questa prova.</p></article>
    <article><h2>Diario del gruppo</h2>{view.log.map((msg,i)=><p key={i}>{msg}</p>)}</article>
  </div>;
}
