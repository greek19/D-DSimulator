import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaignPrompt, parseCampaign, ImportedCampaignGenerator, type CampaignSettings } from './campaignGenerator.ts';
const settings: CampaignSettings = { rules: '5e', duration: 'multi-session', hours: 3, narration: 'voice', assistance: 'guided', dice: 'physical', players: ['Ada', 'Leo'], theme: 'Montagne' };
const payload = { title: 'Test', goal: 'Obiettivo', opening: 'Inizio', masterNotes: 'Segreto', zones: [{name:'A',description:'Prima',parent:-1},{name:'B',description:'Seconda',parent:0},{name:'C',description:'Terza',parent:1}] };
test('prompt includes choices and beginner guidance', () => { const p = campaignPrompt(settings); assert.match(p, /multi-session/); assert.match(p, /principianti/); assert.match(p, /Montagne/); assert.match(p, /guided/); assert.match(p, /physical/); });
test('imports valid AI response and preserves settings and player names', () => { const g = parseCampaign(JSON.stringify({...payload,players:['wrong']}), settings); assert.deepEqual(g.campaign.players, settings.players); assert.deepEqual(g.settings, settings); assert.equal(g.masterNotes, 'Segreto'); assert.equal(g.campaign.zones[2].parent, 1); });
test('accepts fenced JSON', () => { assert.equal(parseCampaign('```json\n'+JSON.stringify(payload)+'\n```',settings).campaign.title,'Test'); });
test('rejects invalid JSON and forward or cyclic links', () => { assert.throws(()=>parseCampaign('not json',settings)); assert.throws(()=>parseCampaign(JSON.stringify({...payload,zones:payload.zones.map((z,i)=>i===1?{...z,parent:2}:z)}),settings)); });
test('rejects duplicate zones and players', () => { assert.throws(()=>parseCampaign(JSON.stringify({...payload,zones:payload.zones.map(z=>({...z,name:'A'}))}),settings)); assert.throws(()=>campaignPrompt({...settings,players:['Ada',' ada ']})); });
test('adapter returns validated campaign', async () => { const g = await new ImportedCampaignGenerator(async p=>{assert.match(p,/Dungeon Master/);return JSON.stringify(payload);}).generate(settings); assert.equal(g.opening,'Inizio'); });
test('adapter respects cancellation before requesting', async () => { const c = new AbortController(); c.abort(); await assert.rejects(new ImportedCampaignGenerator(async()=>{assert.fail('request called');}).generate(settings,c.signal)); });

test('rejects unknown assistance and dice modes', () => { assert.throws(()=>campaignPrompt({...settings, assistance:'unknown' as CampaignSettings['assistance']})); assert.throws(()=>campaignPrompt({...settings,dice:'unknown' as CampaignSettings['dice']})); });
