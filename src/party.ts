import { apply, adjacent, start, type Action, type Session } from './game.ts';
import {startCombat,attackCombat,enemyAttack,maxHealth,type Combat} from './combat.ts';
import { roll } from './dice.ts';
import type { Sheet } from './lobby.ts';

export type DMWork={action:string;outcome?:boolean};
export type PendingCheck={ability:number;dc:number;reason:string;seat:number};
export type RollResult = { seat:number; sides:number; value:number; bonus:number; total:number; mode:'digital'|'physical'; ability:number|null; dc?:number; success?:boolean };
export type PartyState = { session:Session; sheets:Sheet[]; paused:boolean; revision:number; lastRoll?:RollResult; pendingCheck?:PendingCheck; dmWork?:DMWork; combat?:Combat; health?:number[]; maxHealth?:number[]; rested?:boolean };
export type HostView = Omit<PartyState,'sheets'>;
export type PlayerView = { revision:number; title:string; goal:string; zone:string; description:string; active:string; turn:number; myTurn:boolean; paused:boolean; ended:boolean; sheet:Sheet; log:string[]; lastRoll?:RollResult; pendingCheck?:PendingCheck; dmWork?:DMWork; combat?:Combat; health?:number[]; maxHealth?:number[]; rested?:boolean };
export type HostCommand = Action | {type:'rest';kind:'short'|'long'} | {type:'startCombat';enemies:number} | {type:'enemyAttack'} | {type:'endCombat'} | {type:'dmResolve';narration:string;check:{ability:number;dc:number;reason:string}|null} | {type:'check';ability:number;dc:number;reason:string;narration:string} | {type:'cancelCheck'} | {type:'pause'} | {type:'resume'};
export type PlayerCommand = {type:'attack';target:string} | {type:'intent';text:string} | {type:'roll';sides:number;ability:number|null;physical?:number};

export function createParty(session:Session,sheets:Sheet[]):PartyState {
  start(session.campaign);
  if(session.ended||session.turn!==0||session.current!==0||sheets.length!==session.campaign.players.length||!sheets.every((s,i)=>s.ready&&s.characterName===session.campaign.players[i]))throw Error('I personaggi pronti non corrispondono alla campagna');
  return {session:structuredClone(session),sheets:structuredClone(sheets),paused:false,revision:0,health:sheets.map(maxHealth),maxHealth:sheets.map(maxHealth)};
}
export function hostView(p:PartyState):HostView {
  const {sheets:_,...view}=p;return structuredClone(view);
}
export function playerView(p:PartyState,seat:number):PlayerView {
  if(!p.sheets[seat])throw Error('Posto non valido');
  const s=p.session,z=s.campaign.zones[s.current],activeSeat=s.turn%p.sheets.length;
  return structuredClone({revision:p.revision,title:s.campaign.title,goal:s.campaign.goal,zone:z.name,description:z.description,active:s.campaign.players[activeSeat],turn:s.turn,myTurn:seat===activeSeat,paused:p.paused,ended:s.ended,sheet:p.sheets[seat],log:s.log.slice(0,20),lastRoll:p.lastRoll,pendingCheck:p.pendingCheck,dmWork:p.dmWork,combat:p.combat,health:p.health??p.sheets.map(maxHealth),maxHealth:p.sheets.map(maxHealth),rested:p.rested});
}
function checkRevision(p:PartyState,expected:number){if(expected!==p.revision)throw Error('Il tavolo è cambiato. Attendi l’aggiornamento e riprova.');}
function active(p:PartyState){if(p.session.ended)throw Error('Sessione conclusa');if(p.paused)throw Error('Sessione in pausa');}
function update(p:PartyState,patch:Partial<PartyState>):PartyState{return {...p,...patch,revision:p.revision+1};}
export function hostCommand(p:PartyState,expected:number,a:HostCommand,random=Math.random):PartyState {
  checkRevision(p,expected);
  if(p.session.ended)throw Error('Sessione conclusa');
  if(a.type==='pause'){if(p.paused)throw Error('Sessione già in pausa');return update(p,{paused:true});}
  if(a.type==='resume'){if(!p.paused)throw Error('Sessione non in pausa');return update(p,{paused:false});}
  active(p);
  if(a.type==='rest'){if(p.combat||p.pendingCheck||p.dmWork||!['short','long'].includes(a.kind))throw Error('Riposo non disponibile');if(a.kind==='short'&&p.rested)throw Error('Riposo breve già utilizzato');const max=p.sheets.map(maxHealth),health=max.map((n,i)=>a.kind==='long'?n:Math.min(n,(p.health?.[i]??n)+Math.ceil(n/2)));return update(p,{health,maxHealth:max,rested:a.kind==='short',session:apply(p.session,{type:'note',text:a.kind==='long'?'Riposo lungo · PF recuperati':'Riposo breve · recupero parziale'})});}
  if(a.type==='startCombat'){if(p.combat||p.pendingCheck||p.dmWork)throw Error('Risolvi prima gli eventi in corso');return update(p,{combat:startCombat(p.sheets,a.enemies,random,p.health),session:apply(p.session,{type:'note',text:'Inizia il combattimento'})});}
  if(a.type==='endCombat'){if(!p.combat)throw Error('Nessun combattimento');return update(p,{combat:undefined,health:p.sheets.map((s,i)=>p.combat!.fighters.find(f=>f.seat===i)?.hp??maxHealth(s)),session:apply(p.session,{type:'note',text:'Combattimento terminato dal tavolo'})});}
  if(a.type==='enemyAttack'){if(!p.combat)throw Error('Nessun combattimento');const combat=enemyAttack(p.combat,random);return update(p,{combat,health:p.sheets.map((s,i)=>combat.fighters.find(f=>f.seat===i)?.hp??maxHealth(s)),session:apply(p.session,{type:'note',text:combat.log[0]})});}
  if(p.combat&&['move','next','roll','check','dmResolve'].includes(a.type))throw Error('Combattimento in corso');
  if(a.type==='dmResolve'){if(!p.dmWork||p.pendingCheck||typeof a.narration!=='string'||!a.narration.trim()||a.narration.length>650)throw Error('Nessuna azione AI valida');if(a.check!==null){if(p.dmWork.outcome!==undefined)throw Error('Esito già determinato');const next=hostCommand(p,expected,{type:'check',...a.check,narration:a.narration});return {...next,dmWork:undefined};}return update(p,{dmWork:undefined,session:apply(apply(p.session,{type:'note',text:'DM · '+a.narration}),{type:'next'})});}
  if(a.type==='cancelCheck'){if(!p.pendingCheck)throw Error('Nessuna prova');return update(p,{pendingCheck:undefined,session:apply(p.session,{type:'note',text:'Prova annullata dal tavolo'})});}
  if(a.type==='check'){if(p.pendingCheck||!Number.isInteger(a.ability)||a.ability<0||a.ability>5||!Number.isInteger(a.dc)||a.dc<5||a.dc>30||typeof a.reason!=='string'||!a.reason.trim()||a.reason.length>150||typeof a.narration!=='string'||!a.narration.trim()||a.narration.length>650)throw Error('Prova non valida');const pendingCheck={ability:a.ability,dc:a.dc,reason:a.reason,seat:p.session.turn%p.sheets.length};return update(p,{pendingCheck,dmWork:undefined,session:apply(p.session,{type:'note',text:'DM · '+a.narration+' · Prova: '+['FOR','DES','COS','INT','SAG','CAR'][a.ability]+' CD '+a.dc+' — '+a.reason})});}
  if(p.pendingCheck&&['move','next','roll'].includes(a.type))throw Error('Risolvi o annulla la prova prima di continuare');
  if(a.type==='note'&&(typeof a.text!=='string'||a.text.length>1000))throw Error('Nota troppo lunga');
  if(a.type==='move'&&!adjacent(p.session,a.id))throw Error('Luogo non adiacente');
  if(!['move','next','end','note','roll'].includes(a.type))throw Error('Comando host non valido');
  return update(p,{session:apply(p.session,a),...(['next','move','end'].includes(a.type)?{dmWork:undefined}:{})});
}
export function playerCommand(p:PartyState,seat:number,expected:number,a:PlayerCommand,random=Math.random):PartyState {
  checkRevision(p,expected);active(p);
  if(p.combat){if(a.type!=='attack')throw Error('Combattimento in corso');const actor=p.combat.fighters[p.combat.index];if(actor.seat!==seat)throw Error('Non è il tuo turno di combattimento');const combat=attackCombat(p.combat,actor.id,a.target,random);return update(p,{combat,health:p.sheets.map((s,i)=>combat.fighters.find(f=>f.seat===i)?.hp??maxHealth(s)),session:apply(p.session,{type:'note',text:combat.log[0]})});}
  if(a.type==='attack')throw Error('Nessun combattimento');
  const sheet=p.sheets[seat];if(!sheet||seat!==p.session.turn%p.sheets.length)throw Error('Non è il tuo turno');
  const pending=p.pendingCheck;
  if(pending&&(a.type!=='roll'||a.sides!==20||a.ability!==pending.ability||seat!==pending.seat))throw Error('Completa la prova richiesta');
  if(a.type==='intent'){
    if(typeof a.text!=='string'||!a.text.trim()||a.text.length>500)throw Error('Descrivi un’azione da 1 a 500 caratteri');
    return update(p,{dmWork:{action:sheet.characterName+' vuole: '+a.text.trim()},session:apply(p.session,{type:'note',text:sheet.characterName+' vuole: '+a.text.trim()})});
  }
  if(a.type!=='roll'||![4,6,8,10,12,20].includes(a.sides)||!(a.ability===null||(Number.isInteger(a.ability)&&a.ability>=0&&a.ability<6)))throw Error('Tiro non valido');
  const mode=sheet.dice;
  if(mode==='digital'&&a.physical!==undefined)throw Error('Il dado digitale viene estratto dal motore');
  if(mode==='physical'&&(!Number.isInteger(a.physical)||a.physical!<1||a.physical!>a.sides))throw Error('Risultato fisico non valido');
  const value=mode==='digital'?roll(1,a.sides,0,random).total:a.physical!;
  const bonus=a.ability===null?0:Math.floor((sheet.scores[a.ability]-10)/2);
  const lastRoll:RollResult={seat,sides:a.sides,value,bonus,total:value+bonus,mode,ability:a.ability,...(pending?{dc:pending.dc,success:value+bonus>=pending.dc}:{})};
  return update(p,{session:apply(p.session,{type:'roll',sides:a.sides,n:value,bonus,dc:pending?.dc??null}),lastRoll,pendingCheck:undefined,...(pending?{dmWork:{action:pending.reason+' · '+sheet.characterName+' ha ottenuto '+lastRoll.total+' contro CD '+pending.dc,outcome:lastRoll.success}}:{})});
}
