import { LocalLobby, type LobbyTransport, type HostAccess, type PlayerAccess, type LobbySnapshot, type Sheet, validateSheet } from './lobby.ts';
const env = (import.meta as ImportMeta & {env?:Record<string,string|undefined>}).env;
const endpoint=env?.VITE_SUPABASE_URL?.replace(/\/$/,'');
const publicKey=env?.VITE_SUPABASE_ANON_KEY;
export const remoteAvailable=!!endpoint&&endpoint.startsWith('https://')&&!!publicKey;
export class RemoteLobby implements LobbyTransport {
  private readonly url:string;private readonly key:string;
  constructor(url:string,key:string){this.url=url;this.key=key;}
  private async rpc<T>(name:string,body:Record<string,unknown>):Promise<T>{
    const response=await fetch(this.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json',apikey:this.key,Authorization:'Bearer '+this.key},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('Lobby remota non disponibile o invito non valido ('+response.status+').');
    return await response.json() as T;
  }
  create(a:HostAccess,names:string[]){return this.rpc<LobbySnapshot>('dd_lobby_create',{p_id:a.id,p_secret:a.secret,p_invites:a.invites,p_names:names});}
  host(a:HostAccess){return this.rpc<LobbySnapshot>('dd_lobby_host',{p_id:a.id,p_secret:a.secret});}
  player(a:PlayerAccess){return this.rpc<Sheet>('dd_lobby_player',{p_id:a.id,p_seat:a.seat,p_token:a.token});}
  save(a:PlayerAccess,sheet:Sheet){return this.rpc<Sheet>('dd_lobby_save',{p_id:a.id,p_seat:a.seat,p_token:a.token,p_sheet:validateSheet(sheet)});}
}
export function transport(mode:'local'|'remote'):LobbyTransport{
  if(mode==='local')return new LocalLobby(localStorage);
  if(!remoteAvailable)throw Error('Backend remoto non configurato in questa build.');
  return new RemoteLobby(endpoint!,publicKey!);
}
