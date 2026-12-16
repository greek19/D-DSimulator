-- Upgrade after shared-game-server.sql. Old rooms keep their original deadline.
alter table dd_private.dd_lobbies add column if not exists expires_at timestamptz;
update dd_private.dd_lobbies set expires_at=created_at+interval '24 hours' where expires_at is null;
alter table dd_private.dd_lobbies alter column expires_at set default now()+interval '24 hours',
  alter column expires_at set not null;

create or replace function public.dd_room_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(68423017);
  delete from dd_private.dd_lobbies where expires_at<=now();
  if (select count(*) from dd_private.dd_lobbies where created_at>now()-interval '1 hour')>=20
     or (select count(*) from dd_private.dd_lobbies)>=100 then raise exception 'Room creation limit'; end if;
  return public.dd_lobby_create(p_id,p_secret,p_invites,p_names);
end; $$;

create or replace function dd_private.dd_room_auth(p_id text,p_seat integer,p_token text) returns boolean
language sql stable security invoker set search_path='' as $$
select exists(select 1 from dd_private.dd_lobbies l where l.id=p_id and l.expires_at>now()
  and (case when p_seat=-1 then l.secret=encode(sha256(convert_to(p_token,'UTF8')),'hex')
    else exists(select 1 from dd_private.dd_lobby_seats s where s.lobby_id=l.id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex')) end));
$$;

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
  update dd_private.dd_lobbies set party=p_party,version=version+1,
    expires_at=case when p_party#>>'{session,duration}'='multi-session'
      and p_party#>>'{session,ended}'='false' then now()+interval '90 days'
      when p_party#>>'{session,ended}'='true' then now()+interval '24 hours'
      else expires_at end where id=p_id;
  return true;
end; $$;

-- Invalidate an invite under the same row lock as commands, including in-flight saves.
create or replace function public.dd_rotate(p_id text,p_token text,p_seat integer,p_new text) returns boolean
language plpgsql security invoker set search_path='' as $$
declare h text:=encode(sha256(convert_to(p_new,'UTF8')),'hex');
begin
  perform 1 from dd_private.dd_lobbies where id=p_id for update;
  if not found or not dd_private.dd_room_auth(p_id,-1,p_token) then raise exception 'Invalid or expired invitation'; end if;
  if p_new is null or p_new !~ '^[a-f0-9]{32}$' or p_new=p_token
     or exists(select from dd_private.dd_lobby_seats where lobby_id=p_id and token=h) then raise exception 'Invalid replacement'; end if;
  perform dd_private.dd_room_write_limit(p_id);
  update dd_private.dd_lobby_seats set token=h where lobby_id=p_id and seat=p_seat;
  if not found then raise exception 'Invalid seat'; end if;
  update dd_private.dd_lobbies set version=version+1 where id=p_id;
  return true;
end; $$;

-- Bound server work even on rejected invitations. No IPs or credentials stored.
create table if not exists dd_private.dd_requests (
  id integer primary key check(id=1), window_start timestamptz not null, used int not null
);
alter table dd_private.dd_requests enable row level security;
revoke all on dd_private.dd_requests from public,anon,authenticated;
grant select,insert,update on dd_private.dd_requests to service_role;
create or replace function public.dd_admit() returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  insert into dd_private.dd_requests as r values(1,now(),1)
  on conflict(id) do update set
    window_start=case when r.window_start<=now()-interval '1 minute' then now() else r.window_start end,
    used=case when r.window_start<=now()-interval '1 minute' then 1 else r.used+1 end
  where r.used<480 or r.window_start<=now()-interval '1 minute';
  return found;
end; $$;
revoke all on function public.dd_rotate(text,text,integer,text),public.dd_admit() from public,anon,authenticated;
grant execute on function public.dd_rotate(text,text,integer,text),public.dd_admit() to service_role;
