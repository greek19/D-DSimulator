import type {Sheet} from './lobby.ts';
import {roll} from './dice.ts';
export type Fighter={id:string;name:string;seat:number|null;hp:number;maxHp:number;ac:number;attack:number;damage:number;initiative:number};
export type Combat={fighters:Fighter[];index:number;round:number;status:'active'|'victory'|'defeat';log:string[]};
const mod=(n:number)=>Math.floor((n-10)/2);
const die=(n:number,r:()=>number)=>roll(1,n,0,r).total;
export const maxHealth=(s:Sheet)=>Math.max(1,({Guerriero:10,Ranger:10,Ladro:8,Chierico:8,Bardo:8,Mago:6}[s.className])+mod(s.scores[2]));
export function startCombat(sheets:Sheet[],enemyCount:number,r=Math.random,health?:number[]):Combat{
 if(!Number.isInteger(enemyCount)||enemyCount<1||enemyCount>6||!sheets.length)throw Error('Incontro non valido');
 const fighters:Fighter[]=sheets.map((s,seat)=>{const hp=maxHealth(s);return {id:'p'+seat,name:s.characterName,seat,hp:Math.max(0,Math.min(hp,health?.[seat]??hp)),maxHp:hp,ac:10+mod(s.scores[1]),attack:2+Math.max(mod(s.scores[0]),mod(s.scores[1])),damage:6,initiative:die(20,r)+mod(s.scores[1])};});
 for(let i=0;i<enemyCount;i++)fighters.push({id:'e'+i,name:'Predone '+(i+1),seat:null,hp:7,maxHp:7,ac:12,attack:3,damage:6,initiative:die(20,r)+1});
 fighters.sort((a,b)=>b.initiative-a.initiative||a.id.localeCompare(b.id));if(!fighters.some(f=>f.seat!==null&&f.hp>0))throw Error('Il gruppo deve recuperare prima di combattere');return {fighters,index:fighters.findIndex(f=>f.hp>0),round:1,status:'active',log:['Inizia il combattimento']};
}
export function attackCombat(c:Combat,actorId:string,targetId:string,r=Math.random):Combat{
 if(c.status!=='active')throw Error('Combattimento concluso');
 const actor=c.fighters[c.index],target=c.fighters.find(f=>f.id===targetId);
 if(actor.id!==actorId||actor.hp<=0||!target||target.hp<=0||(actor.seat===null)===(target.seat===null))throw Error('Attacco non valido');
 const d=die(20,r),hit=d===20||(d!==1&&d+actor.attack>=target.ac),damage=hit?die(actor.damage,r)+(d===20?die(actor.damage,r):0):0;
 const fighters=c.fighters.map(f=>f.id===targetId?{...f,hp:Math.max(0,f.hp-damage)}:f);
 const status=!fighters.some(f=>f.seat===null&&f.hp>0)?'victory':!fighters.some(f=>f.seat!==null&&f.hp>0)?'defeat':'active';
 let index=c.index,round=c.round;if(status==='active'){do{index=(index+1)%fighters.length;if(index===0)round++;}while(fighters[index].hp<=0);}
 return {fighters,index,round,status,log:[actor.name+' attacca '+target.name+' · d20 '+d+' + '+actor.attack+' contro CA '+target.ac+' · '+(hit?damage+' danni':'mancato'),...c.log].slice(0,100)};
}
export function enemyAttack(c:Combat,r=Math.random):Combat{
 const actor=c.fighters[c.index];if(actor.seat!==null)throw Error('Turno del giocatore');
 const target=c.fighters.find(f=>f.seat!==null&&f.hp>0);if(!target)throw Error('Nessun bersaglio');return attackCombat(c,actor.id,target.id,r);
}
