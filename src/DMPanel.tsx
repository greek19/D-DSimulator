import {useState,useEffect,useRef} from 'react';
import {backendUrl,backendAnonKey} from './backendConfig.ts';
import {parseDM,type DMReply} from './dm.ts';
import type {Session} from './game.ts';
import type {CampaignSettings} from './campaignGenerator.ts';
const abilities=['FOR','DES','COS','INT','SAG','CAR'];
export function DMPanel({session,settings,revision,disabled,record,requestCheck,automatic,setAutomatic,work,resolve}:{session:Session;settings:CampaignSettings;revision?:number;disabled:boolean;record:(text:string)=>Promise<boolean>;requestCheck?:(reply:DMReply)=>Promise<boolean>;automatic:boolean;setAutomatic:(v:boolean)=>void;work?:import('./party.ts').DMWork;resolve?:(reply:DMReply)=>Promise<boolean>}){
 const [code,setCode]=useState(''),[action,setAction]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[proposal,setProposal]=useState<{reply:DMReply;stamp:string}>();
 const stamp=JSON.stringify([revision,session.current,session.turn,session.log[0],session.log.length]);
 const latest=useRef(stamp);latest.current=stamp;
 const lock=useRef(false);
 useEffect(()=>{setProposal(undefined);},[stamp]);
 const attempted=useRef('');const lastRequest=useRef(0);
 useEffect(()=>{if(!automatic||!resolve||!work||disabled||!code||busy||lock.current||attempted.current===stamp)return;const timer=setTimeout(()=>{attempted.current=stamp;void ask(work.action,true,work.outcome);},Math.max(0,16000-(Date.now()-lastRequest.current)));return()=>clearTimeout(timer);},[automatic,work,disabled,code,stamp,busy]);
 async function ask(text=action,auto=false,outcome?:boolean){
  if(lock.current||disabled||!code||!text.trim())return;
  lock.current=true;lastRequest.current=Date.now();setBusy(true);setError('');setProposal(undefined);
  try{
   const z=session.campaign.zones[session.current];
   const r=await fetch(backendUrl+'/functions/v1/dd-campaign',{method:'POST',headers:{apikey:backendAnonKey,Authorization:'Bearer '+backendAnonKey,'Content-Type':'application/json'},body:JSON.stringify({op:'narrate',accessCode:code,context:{title:session.campaign.title,goal:session.campaign.goal,zone:z.name,description:z.description,history:session.log.slice(0,12).map(x=>x.slice(0,1000)).reverse(),action:text.trim().slice(0,500),assistance:settings.assistance,outcome}}),signal:AbortSignal.timeout(35000)});
   const data=await r.json();if(!r.ok)throw Error(data.error||'AI non disponibile');
   if(latest.current!==stamp)throw Error('La partita è cambiata: ripeti la richiesta.');
   const reply=parseDM(data);
   if(auto&&resolve){if(outcome!==undefined&&reply.check)throw Error('Esito AI non valido');if(!await resolve(reply))throw Error('Pubblicazione non riuscita: riprova.');if(settings.narration==='voice'&&'speechSynthesis' in window){const u=new SpeechSynthesisUtterance(reply.narration);u.lang='it-IT';window.speechSynthesis.cancel();window.speechSynthesis.speak(u);}}else setProposal({reply,stamp});
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{lock.current=false;setBusy(false);}
 }
 async function publish(){
  if(lock.current||disabled||!proposal||proposal.stamp!==stamp)return;
  lock.current=true;setBusy(true);try{
   const {narration,check}=proposal.reply;
   const note='DM · '+narration+(check?' · Prova proposta: '+abilities[check.ability]+' CD '+check.dc+' — '+check.reason:'');
   if(await (check&&requestCheck?requestCheck(proposal.reply):record(note))){setProposal(undefined);setAction('');if(settings.narration==='voice'&&'speechSynthesis' in window){const u=new SpeechSynthesisUtterance(note);u.lang='it-IT';window.speechSynthesis.cancel();window.speechSynthesis.speak(u);}}
  }finally{lock.current=false;setBusy(false);}
 }
 return <details><summary>Dungeon Master AI · beta</summary><p>Il master propone una narrazione e, se necessario, una prova. In modalità manuale il tavolo conferma; in modalità automatica il DM risponde e passa il turno. Il diario recente viene inviato a Groq: evita dati personali.</p>
 {resolve&&<label><input type="checkbox" checked={automatic} disabled={busy} onChange={e=>{attempted.current='';setAutomatic(e.target.checked);}}/> DM automatico (azioni, prove, esiti e turni)</label>}
 {automatic&&work&&<p>Evento in attesa: {work.action}</p>}
 {automatic&&error&&work&&<button disabled={busy||disabled} onClick={()=>void ask(work.action,true,work.outcome)}>Riprova evento AI</button>}
 <label>Codice privato AI<input type="password" autoComplete="off" maxLength={200} value={code} disabled={busy} onChange={e=>setCode(e.target.value)}/></label>
 <label>Azione o domanda<textarea rows={3} maxLength={500} value={action} disabled={busy} onChange={e=>setAction(e.target.value)}/></label>
 <nav><button disabled={busy||disabled||automatic||!code||!action.trim()} onClick={()=>void ask()}>{busy?'Attendi…':'Chiedi al Dungeon Master'}</button><button disabled={busy||disabled||automatic||!session.log[0]} onClick={()=>setAction(session.log[0].slice(0,500))}>Usa ultimo evento</button></nav>
 {error&&<p role="alert">{error}</p>}
 {proposal&&proposal.stamp===stamp&&<><p>{proposal.reply.narration}</p>{proposal.reply.check&&<p>Prova suggerita: {abilities[proposal.reply.check.ability]} · CD {proposal.reply.check.dc} · {proposal.reply.check.reason}. {requestCheck?'Il giocatore riceverà la prova sul telefono.':'Usa i dadi del tavolo per risolverla.'}</p>}<nav><button className="gold" disabled={busy||disabled} onClick={()=>void publish()}>Conferma e condividi</button><button disabled={busy} onClick={()=>setProposal(undefined)}>Scarta</button></nav></>}
 </details>;
}
