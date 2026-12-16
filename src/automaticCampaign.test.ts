import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSettings} from './sessionSetup.ts';
import {ProceduralCampaignGenerator} from './proceduralCampaign.ts';
import {generateWithGroq,ProviderError} from './aiProvider.ts';
import {start} from './game.ts';

const valid={title:'Test',goal:'Trova la chiave',opening:'Entrate nella piazza.',masterNotes:'Segreto',zones:[{name:'Piazza',description:'Piazza',parent:-1},{name:'Torre',description:'Torre',parent:0},{name:'Porta',description:'Porta',parent:1}]};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status});
const completion=(content:unknown,finish_reason='stop')=>({choices:[{finish_reason,message:{content:JSON.stringify(content)}}]});
test('procedural scenarios are valid and preserve players',async()=>{
  for(const n of [0,.5,.99]){
    const settings=defaultSettings(),g=await new ProceduralCampaignGenerator(()=>n).generate(settings);
    assert.deepEqual(g.campaign.players,settings.players);
    assert.equal(g.campaign.zones.length,6);assert.equal(start(g.campaign).current,0);
  }
});
test('theme and duration choose an appropriate larger scenario',async()=>{
  const g=await new ProceduralCampaignGenerator(()=>0).generate({...defaultSettings(),theme:'foresta',duration:'multi-session'});
  assert.equal(g.campaign.title,'Il cuore del bosco');assert.equal(g.campaign.zones.length,9);
});
test('procedural generation rejects aborted or invalid settings',async()=>{
  const g=new ProceduralCampaignGenerator(),a=new AbortController();a.abort();
  await assert.rejects(g.generate(defaultSettings(),a.signal));await assert.rejects(g.generate({...defaultSettings(),hours:0}));
});
test('AI sends anonymized names and validates structured response',async()=>{
  const settings={...defaultSettings(),players:['NomePrivato']};
  const fake:typeof fetch=async(url,init)=>{
    assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(new Headers(init?.headers).get('Authorization'),'Bearer test-key');
    const body=JSON.parse(String(init?.body));
    assert.equal(body.response_format.json_schema.strict,true);
    assert.ok(!JSON.stringify(body).includes('NomePrivato'));
    assert.ok(JSON.stringify(body).includes('Personaggio 1'));
    return response(completion(valid));
  };
  const g=await generateWithGroq(settings,'test-key',fake);
  assert.deepEqual(g.campaign.players,['NomePrivato']);assert.equal(g.masterNotes,'Segreto');
});
test('AI quota and invalid provider responses fail closed',async()=>{
  await assert.rejects(generateWithGroq(defaultSettings(),'test',async()=>response({},429)),(e:unknown)=>e instanceof ProviderError&&e.status===429);
  await assert.rejects(generateWithGroq(defaultSettings(),'test',async()=>response(completion({...valid,zones:[]}))),/non valida/);
  await assert.rejects(generateWithGroq(defaultSettings(),'test',async()=>response(completion(valid,'length'))),/incompleta/);
});
