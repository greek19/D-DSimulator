begin;
do $$
declare
  room text:=substr(md5(random()::text),1,12);
  hostkey text:=md5(random()::text);
  playerkey text:=md5(random()::text);
  sheet jsonb;
  kind text;
begin
  if has_function_privilege('anon','public.dd_lobby_save(text,integer,text,jsonb)','execute')
    or has_function_privilege('authenticated','public.dd_lobby_save(text,integer,text,jsonb)','execute') then raise exception 'grant'; end if;
  perform public.dd_lobby_create(room,hostkey,array[playerkey],array['Test']);
  sheet:=public.dd_lobby_player(room,0,playerkey)||'{"characterName":"Ada","ready":true,"boosts":[2,2]}'::jsonb;
  foreach kind in array array['Guerriero','Ladro','Mago','Chierico','Ranger','Bardo','Barbaro','Druido','Monaco','Paladino','Stregone','Warlock']
  loop
    if public.dd_room_save(room,0,playerkey,sheet||jsonb_build_object('className',kind)) ? 'boosts' then raise exception 'unexpected field'; end if;
    if public.dd_lobby_player(room,0,playerkey)->>'className' is distinct from kind then raise exception 'wrong class'; end if;
  end loop;
  begin
    perform public.dd_room_save(room,0,playerkey,sheet||'{"className":"unknown"}'::jsonb);
    raise exception 'unknown class accepted';
  exception when others then
    if sqlerrm<>'Invalid character' then raise; end if;
  end;
end $$;
rollback;
