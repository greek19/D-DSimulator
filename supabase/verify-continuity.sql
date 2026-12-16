begin;
do $$
declare
  room text:=substr(md5(random()::text),1,12);
  hostkey text:=md5(random()::text);
  oldkey text:=md5(random()::text);
  newkey text:=md5(random()::text);
begin
  if has_function_privilege('anon','public.dd_rotate(text,text,integer,text)','execute')
    or has_function_privilege('authenticated','public.dd_admit()','execute') then raise exception 'grant'; end if;
  perform public.dd_lobby_create(room,hostkey,array[oldkey],array['Test']);
  if not public.dd_room_commit(room,-1,hostkey,0,'{"session":{"duration":"multi-session","ended":false}}') then raise exception 'commit'; end if;
  if (select expires_at from dd_private.dd_lobbies where id=room)<now()+interval '89 days' then raise exception 'duration'; end if;
  update dd_private.dd_lobbies set created_at=now()-interval '2 days' where id=room;
  if not dd_private.dd_room_auth(room,0,oldkey) then raise exception 'resume'; end if;
  perform public.dd_rotate(room,hostkey,0,newkey);
  if dd_private.dd_room_auth(room,0,oldkey) or not dd_private.dd_room_auth(room,0,newkey)
    or public.dd_room_commit(room,0,newkey,1,'{}') then raise exception 'revocation'; end if;
  update dd_private.dd_lobbies set expires_at=now()-interval '1 minute' where id=room;
  if dd_private.dd_room_auth(room,-1,hostkey) then raise exception 'expired'; end if;
  perform public.dd_admit();
  update dd_private.dd_requests set used=480,window_start=now() where id=1;
  if public.dd_admit() then raise exception 'limit'; end if;
end $$;
rollback;
