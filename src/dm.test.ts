import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDM,validateDM,narrate} from './dm.ts';
const input={title:'Faro',goal:'Trova la lente',zone:'Porto',description:'Un porto',history:['Arrivo'],action:'Parlo con la guardiana',assistance:'tutorial'} as const;
test('DM validates bounded checks',()=>{assert.deepEqual(parseDM({narration:'La guardiana risponde.',check:null}),{narration:'La guardiana risponde.',check:null});for(const dc of [0,31,12.5])assert.throws(()=>parseDM({narration:'Prova',check:{ability:0,dc,reason:'Porta'}}));assert.throws(()=>parseDM({narration:'Prova',check:{ability:6,dc:10,reason:'Porta'}}));});
test('DM rejects oversized context',()=>{assert.throws(()=>validateDM({...input,history:Array(13).fill('x')}));assert.throws(()=>validateDM({...input,action:'x'.repeat(501)}));});
test('DM parses provider reply without applying state changes',async()=>{const result=await narrate({...input,history:['Arrivo']},'test',async()=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({narration:'La guardiana indica la torre.',check:{ability:4,dc:12,reason:'Notare un indizio'},hp:999})}}]})));assert.equal(result.check?.dc,12);assert.equal('hp' in result,false);});
test('DM provider failure is surfaced',async()=>{await assert.rejects(narrate({...input,history:['Arrivo']},'test',async()=>new Response('{}',{status:429})),/Quota/);});

test('outcome cannot request a second check',async()=>{await assert.rejects(narrate({...input,history:[],outcome:false},'test',async()=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({narration:'Riprova',check:{ability:0,dc:12,reason:'Porta'}})}}]}))),/non valida/);});
