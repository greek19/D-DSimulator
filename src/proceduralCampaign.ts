import { parseCampaign, validateSettings, type CampaignGenerator, type CampaignSettings } from './campaignGenerator.ts';

const adventures = [
  { title:'Il faro delle nebbie', goal:'Riaccendere il faro prima che la marea isoli il villaggio.', opening:'Una nebbia innaturale avvolge il porto. La custode del faro vi offre una lanterna e vi chiede di trovare il motivo per cui la luce si è spenta.', notes:'La lente è stata rimossa per proteggere il villaggio da un segnale ingannevole. I pescatori e il guardiano hanno indizi complementari.',
    zones:[['Porto di Brumavia','Barche ferme, pescatori preoccupati e una custode in cerca di aiuto.',-1],['Mercato coperto','Mercanti e marinai scambiano voci sulle luci notturne.',0],['Sentiero della scogliera','Un sentiero scivoloso conduce verso il faro.',0],['Caverna delle maree','Conchiglie e impronte recenti segnano due percorsi.',2],['Faro spento','La scala sale verso una lente mancante.',2],['Archivio del porto','Registri di navigazione e vecchie mappe.',1],['Molo abbandonato','Una barca senza equipaggio oscilla nella nebbia.',3],['Camera della lanterna','Il meccanismo del faro attende una decisione.',4],['Isola dei segnali','Una seconda luce lampeggia oltre le onde.',6]] },
  { title:'Il cuore del bosco', goal:'Scoprire perché il fiume si sta prosciugando e riportare l’acqua al villaggio.', opening:'Gli abitanti di Selvaluna vi accolgono presso un pozzo quasi vuoto. Una guaritrice racconta che il bosco tace da tre notti e vi indica il sentiero verso la sorgente.', notes:'Un patto dimenticato tra il villaggio e lo spirito della sorgente è stato infranto. La soluzione può essere diplomatica.',
    zones:[['Selvaluna','Un pozzo, una guaritrice e abitanti in attesa.',-1],['Ponte delle radici','Radici intrecciate attraversano un letto asciutto.',0],['Radura dei cervi','Tracce di animali conducono in più direzioni.',1],['Mulino antico','Un mulino fermo custodisce vecchi strumenti.',0],['Sorgente velata','Pietre incise circondano una pozza immobile.',2],['Casa del guardaboschi','Un diario e un focolare spento.',3],['Grotta delle radici','L’acqua gocciola dietro una parete di radici.',4],['Santuario del fiume','Un altare attende una promessa.',4],['Bosco delle lucciole','Una luce guida verso un sentiero dimenticato.',6]] },
  { title:'Le campane della città sepolta', goal:'Ritrovare il sigillo scomparso prima della prossima campana.', opening:'Nella piazza di Pietralba una campana suona da sola. L’archivista vi mostra una mappa incompleta e racconta che un sigillo è scomparso dalle rovine sotto la città.', notes:'Il sigillo mantiene chiusa una porta antica; il presunto ladro cercava di impedire un rituale. Indagare prima di agire.',
    zones:[['Piazza di Pietralba','Una campana, un archivista e una folla inquieta.',-1],['Biblioteca civica','Scaffali polverosi e cronache di una città antica.',0],['Accesso alle rovine','Una scala di pietra scende sotto la piazza.',0],['Sala dei mosaici','Figure di antichi custodi indicano un percorso.',2],['Cripta delle campane','Il suono rimbomba tra nicchie vuote.',2],['Bottega del restauratore','Frammenti di sigilli e appunti recenti.',1],['Galleria crollata','Un passaggio stretto conduce oltre le macerie.',3],['Porta del sigillo','Un meccanismo antico attende di essere compreso.',4],['Osservatorio sotterraneo','Una volta dipinta di stelle nasconde altri indizi.',6]] },
] as const;

export class ProceduralCampaignGenerator implements CampaignGenerator {
  private readonly random:()=>number;
  constructor(random:()=>number=Math.random){this.random=random;}
  async generate(input:CampaignSettings,signal?:AbortSignal){
    signal?.throwIfAborted();
    const s=validateSettings(input), theme=s.theme.toLowerCase();
    const index=/mare|porto|pirat|isola|nebbia/.test(theme)?0:/bosco|forest|natura|druid/.test(theme)?1:/rovine|città|cripta|antico/.test(theme)?2:Math.min(2,Math.max(0,Math.floor(this.random()*3)));
    const a=adventures[index], count=s.duration==='multi-session'?9:Math.min(9,Math.max(5,Math.ceil(s.hours)+3));
    const hint=s.assistance==='tutorial'?' Parlate con chi vi ha chiamati, poi scegliete un luogo collegato. Se un’azione è incerta, chiedete una prova.':s.assistance==='guided'?' Potete cercare indizi, parlare con gli abitanti o esplorare.':'';
    return parseCampaign(JSON.stringify({title:a.title,goal:a.goal,opening:a.opening+hint,masterNotes:a.notes,zones:a.zones.slice(0,count).map(([name,description,parent])=>({name,description,parent}))}),s);
  }
}
