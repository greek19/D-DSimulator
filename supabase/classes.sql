-- Extend only the allowed class names. Keep the existing signature, checks and grants.
create or replace function public.dd_lobby_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  perform public.dd_lobby_player(p_id,p_seat,p_token);
  if p_sheet is null or jsonb_typeof(p_sheet) is distinct from 'object' or octet_length(p_sheet::text)>5000
    or coalesce(jsonb_typeof(p_sheet->'playerName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'playerName')),0) not between 1 and 40
    or coalesce(jsonb_typeof(p_sheet->'characterName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'characterName')),0) not between 1 and 40
    or coalesce(p_sheet->>'className','') not in ('Guerriero','Ladro','Mago','Chierico','Ranger','Bardo','Barbaro','Druido','Monaco','Paladino','Stregone','Warlock')
    or coalesce(p_sheet->>'species','') not in ('Umano','Elfo','Nano','Halfling','Gnome','Dragonide')
    or coalesce(p_sheet->>'background','') not in ('Viandante','Artigiano','Studioso','Soldato','Criminale','Accolito')
    or coalesce(p_sheet->>'dice','') not in ('digital','physical')
    or coalesce(jsonb_typeof(p_sheet->'inventory'),'')<>'string' or length(p_sheet->>'inventory')>1000
    or coalesce(jsonb_typeof(p_sheet->'ready'),'')<>'boolean'
    or coalesce(jsonb_typeof(p_sheet->'scores'),'')<>'array'
  then raise exception 'Invalid character'; end if;
  if jsonb_array_length(p_sheet->'scores')<>6 or not (p_sheet->'scores' @> '[15,14,13,12,10,8]'::jsonb)
  then raise exception 'Invalid scores'; end if;
  result:=jsonb_build_object('playerName',btrim(p_sheet->>'playerName'),'characterName',btrim(p_sheet->>'characterName'),
    'className',p_sheet->>'className','species',p_sheet->>'species','background',p_sheet->>'background','scores',p_sheet->'scores',
    'dice',p_sheet->>'dice','inventory',btrim(p_sheet->>'inventory'),'ready',p_sheet->'ready');
  update dd_private.dd_lobby_seats s set sheet=result where s.lobby_id=p_id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex')
    and exists(select 1 from dd_private.dd_lobbies l where l.id=p_id and l.created_at>now()-interval '24 hours');
  if not found then raise exception 'Invalid or expired invitation'; end if;
  return result;
end;
$$;
revoke all on function public.dd_lobby_save(text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.dd_lobby_save(text,integer,text,jsonb) to service_role;
