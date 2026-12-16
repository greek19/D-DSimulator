-- Add server-only shared game operations to the existing private lobby.
alter table dd_private.dd_lobbies add column if not exists version integer not null default 0,
  add column if not exists party jsonb,
  add column if not exists write_window timestamptz not null default now(),
  add column if not exists write_count integer not null default 0;

create or replace function public.dd_room_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(68423017);
  delete from dd_private.dd_lobbies where created_at <= now()-interval '24 hours';
  if (select count(*) from dd_private.dd_lobbies where created_at>now()-interval '1 hour')>=20
     or (select count(*) from dd_private.dd_lobbies)>=100 then raise exception 'Room creation limit'; end if;
  return public.dd_lobby_create(p_id,p_secret,p_invites,p_names);
end; $$;

create or replace function dd_private.dd_room_auth(p_id text,p_seat integer,p_token text) returns boolean
language sql stable security invoker set search_path='' as $$
select exists(select 1 from dd_private.dd_lobbies l where l.id=p_id and l.created_at>now()-interval '24 hours'
  and (case when p_seat=-1 then l.secret=encode(sha256(convert_to(p_token,'UTF8')),'hex')
    else exists(select 1 from dd_private.dd_lobby_seats s where s.lobby_id=l.id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex')) end));
$$;

create or replace function dd_private.dd_room_write_limit(p_id text) returns void
language plpgsql security invoker set search_path='' as $$
begin
  update dd_private.dd_lobbies set write_count=case when write_window<=now()-interval '1 minute' then 1 else write_count+1 end,
    write_window=case when write_window<=now()-interval '1 minute' then now() else write_window end
  where id=p_id and (write_window<=now()-interval '1 minute' or write_count<120);
  if not found then raise exception 'Room write limit'; end if;
end; $$;

create or replace function public.dd_room_read(p_id text,p_seat integer,p_token text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare r dd_private.dd_lobbies%rowtype;
begin
  if not dd_private.dd_room_auth(p_id,p_seat,p_token) then raise exception 'Invalid or expired invitation'; end if;
  select * into r from dd_private.dd_lobbies where id=p_id;
  return jsonb_build_object('version',r.version,'party',r.party,'sheets',
    (select jsonb_agg(sheet order by seat) from dd_private.dd_lobby_seats where lobby_id=p_id));
end; $$;

create or replace function public.dd_room_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare r dd_private.dd_lobbies%rowtype; result jsonb;
begin
  select * into r from dd_private.dd_lobbies where id=p_id for update;
  if not found or p_seat<0 or not dd_private.dd_room_auth(p_id,p_seat,p_token) then raise exception 'Invalid or expired invitation'; end if;
  if r.party is not null then raise exception 'Game already started'; end if;
  perform dd_private.dd_room_write_limit(p_id);
  result:=public.dd_lobby_save(p_id,p_seat,p_token,p_sheet);
  update dd_private.dd_lobbies set version=version+1 where id=p_id;
  return result;
end; $$;

create or replace function public.dd_room_commit(p_id text,p_seat integer,p_token text,p_version integer,p_party jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare r dd_private.dd_lobbies%rowtype;
begin
  select * into r from dd_private.dd_lobbies where id=p_id for update;
  if not found or not dd_private.dd_room_auth(p_id,p_seat,p_token) then raise exception 'Invalid or expired invitation'; end if;
  if r.version<>p_version then return false; end if;
  if p_party is null or jsonb_typeof(p_party)<>'object' or octet_length(p_party::text)>400000 then raise exception 'Invalid game state'; end if;
  if r.party is null and p_seat<>-1 then raise exception 'Only host can start'; end if;
  perform dd_private.dd_room_write_limit(p_id);
  update dd_private.dd_lobbies set party=p_party,version=version+1 where id=p_id;
  return true;
end; $$;

revoke all on function public.dd_room_create(text,text,text[],text[]), public.dd_room_read(text,integer,text),
  public.dd_room_save(text,integer,text,jsonb), public.dd_room_commit(text,integer,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.dd_room_create(text,text,text[],text[]), public.dd_room_read(text,integer,text),
  public.dd_room_save(text,integer,text,jsonb), public.dd_room_commit(text,integer,text,integer,jsonb) to service_role;
revoke all on function dd_private.dd_room_auth(text,integer,text),dd_private.dd_room_write_limit(text) from public,anon,authenticated;
grant execute on function dd_private.dd_room_auth(text,integer,text),dd_private.dd_room_write_limit(text) to service_role;
