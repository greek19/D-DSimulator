-- Server-only lobby foundation. No browser role can execute these RPCs.
create schema if not exists dd_private;
revoke all on schema dd_private from public, anon, authenticated;
grant usage on schema dd_private to service_role;
create table if not exists dd_private.dd_lobbies (
  id text primary key check (id ~ '^[a-f0-9]{12}$'),
  secret text not null check (secret ~ '^[a-f0-9]{64},
  created_at timestamptz not null default now()
);
create table if not exists dd_private.dd_lobby_seats (
  lobby_id text not null references dd_private.dd_lobbies(id) on delete cascade,
  seat integer not null check (seat between 0 and 11),
  token text not null check (token ~ '^[a-f0-9]{64},
  sheet jsonb not null,
  primary key (lobby_id, seat)
);
alter table dd_private.dd_lobbies enable row level security;
alter table dd_private.dd_lobby_seats enable row level security;
revoke all on dd_private.dd_lobbies, dd_private.dd_lobby_seats from public, anon, authenticated;

create or replace function dd_private.dd_lobby_snapshot(p_id text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',p_id,'seats',coalesce(jsonb_agg(
    jsonb_build_object('seat',seat,'playerName',sheet->>'playerName','characterName',sheet->>'characterName',
      'className',sheet->>'className','ready',sheet->'ready') order by seat),'[]'::jsonb))
  from dd_private.dd_lobby_seats where lobby_id=p_id;
$$;

create or replace function public.dd_lobby_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare i integer;
begin
  if p_id is null or p_id !~ '^[a-f0-9]{12}$' or p_secret is null or p_secret !~ '^[a-f0-9]{32}$'
    or coalesce(cardinality(p_names),0) not between 1 and 12 or cardinality(p_invites) is distinct from cardinality(p_names)
    or exists(select 1 from unnest(p_names) n where n is null or length(btrim(n)) not between 1 and 40)
    or exists(select 1 from unnest(p_invites) t where t is null or t !~ '^[a-f0-9]{32}$' or t=p_secret)
    or (select count(distinct t) from unnest(p_invites) t) <> cardinality(p_invites)
  then raise exception 'Invalid lobby'; end if;
  insert into dd_private.dd_lobbies(id,secret) values(p_id,encode(sha256(convert_to(p_secret,'UTF8')),'hex'));
  for i in 1..cardinality(p_names) loop
    insert into dd_private.dd_lobby_seats(lobby_id,seat,token,sheet) values(p_id,i-1,encode(sha256(convert_to(p_invites[i],'UTF8')),'hex'),
      jsonb_build_object('playerName',btrim(p_names[i]),'characterName','','className','Guerriero','species','Umano','background','Viandante',
      'scores',jsonb_build_array(15,14,13,12,10,8),'dice','digital','inventory','','ready',false));
  end loop;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_host(p_id text,p_secret text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists(select 1 from dd_private.dd_lobbies where id=p_id and secret=encode(sha256(convert_to(p_secret,'UTF8')),'hex') and created_at>now()-interval '24 hours')
  then raise exception 'Invalid or expired lobby'; end if;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_player(p_id text,p_seat integer,p_token text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  select s.sheet into result from dd_private.dd_lobby_seats s join dd_private.dd_lobbies l on l.id=s.lobby_id
    where s.lobby_id=p_id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex') and l.created_at>now()-interval '24 hours';
  if result is null then raise exception 'Invalid or expired invitation'; end if;
  return result;
end;
$$;

create or replace function public.dd_lobby_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  perform public.dd_lobby_player(p_id,p_seat,p_token);
  if p_sheet is null or jsonb_typeof(p_sheet) is distinct from 'object' or octet_length(p_sheet::text)>5000
    or coalesce(jsonb_typeof(p_sheet->'playerName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'playerName')),0) not between 1 and 40
    or coalesce(jsonb_typeof(p_sheet->'characterName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'characterName')),0) not between 1 and 40
    or coalesce(p_sheet->>'className','') not in ('Guerriero','Ladro','Mago','Chierico','Ranger','Bardo')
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

revoke all on function dd_private.dd_lobby_snapshot(text) from public, anon, authenticated;
revoke all on function public.dd_lobby_create(text,text,text[],text[]) from public, anon, authenticated;
revoke all on function public.dd_lobby_host(text,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_player(text,integer,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_save(text,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.dd_lobby_create(text,text,text[],text[]), public.dd_lobby_host(text,text),
  public.dd_lobby_player(text,integer,text), public.dd_lobby_save(text,integer,text,jsonb) to service_role;),
  created_at timestamptz not null default now()
);
create table if not exists dd_private.dd_lobby_seats (
  lobby_id text not null references dd_private.dd_lobbies(id) on delete cascade,
  seat integer not null check (seat between 0 and 11),
  token text not null check (token ~ '^[a-f0-9]{32}$'),
  sheet jsonb not null,
  primary key (lobby_id, seat)
);
alter table dd_private.dd_lobbies enable row level security;
alter table dd_private.dd_lobby_seats enable row level security;
revoke all on dd_private.dd_lobbies, dd_private.dd_lobby_seats from anon, authenticated;

create or replace function dd_private.dd_lobby_snapshot(p_id text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',p_id,'seats',coalesce(jsonb_agg(
    jsonb_build_object('seat',seat,'playerName',sheet->>'playerName','characterName',sheet->>'characterName',
      'className',sheet->>'className','ready',sheet->'ready') order by seat),'[]'::jsonb))
  from dd_private.dd_lobby_seats where lobby_id=p_id;
$$;

create or replace function public.dd_lobby_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare i integer;
begin
  if p_id is null or p_id !~ '^[a-f0-9]{12}$' or p_secret is null or p_secret !~ '^[a-f0-9]{32}$'
    or coalesce(cardinality(p_names),0) not between 1 and 12 or cardinality(p_invites) is distinct from cardinality(p_names)
    or exists(select 1 from unnest(p_names) n where n is null or length(btrim(n)) not between 1 and 40)
    or exists(select 1 from unnest(p_invites) t where t is null or t !~ '^[a-f0-9]{32}$' or t=p_secret)
    or (select count(distinct t) from unnest(p_invites) t) <> cardinality(p_invites)
  then raise exception 'Invalid lobby'; end if;
  insert into dd_private.dd_lobbies(id,secret) values(p_id,p_secret);
  for i in 1..cardinality(p_names) loop
    insert into dd_private.dd_lobby_seats(lobby_id,seat,token,sheet) values(p_id,i-1,p_invites[i],
      jsonb_build_object('playerName',btrim(p_names[i]),'characterName','','className','Guerriero','species','Umano','background','Viandante',
      'scores',jsonb_build_array(15,14,13,12,10,8),'dice','digital','inventory','','ready',false));
  end loop;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_host(p_id text,p_secret text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists(select 1 from dd_private.dd_lobbies where id=p_id and secret=encode(sha256(convert_to(p_secret,'UTF8')),'hex') and created_at>now()-interval '24 hours')
  then raise exception 'Invalid or expired lobby'; end if;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_player(p_id text,p_seat integer,p_token text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  select s.sheet into result from dd_private.dd_lobby_seats s join dd_private.dd_lobbies l on l.id=s.lobby_id
    where s.lobby_id=p_id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex') and l.created_at>now()-interval '24 hours';
  if result is null then raise exception 'Invalid or expired invitation'; end if;
  return result;
end;
$$;

create or replace function public.dd_lobby_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  perform public.dd_lobby_player(p_id,p_seat,p_token);
  if p_sheet is null or jsonb_typeof(p_sheet) is distinct from 'object' or octet_length(p_sheet::text)>5000
    or coalesce(jsonb_typeof(p_sheet->'playerName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'playerName')),0) not between 1 and 40
    or coalesce(jsonb_typeof(p_sheet->'characterName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'characterName')),0) not between 1 and 40
    or coalesce(p_sheet->>'className','') not in ('Guerriero','Ladro','Mago','Chierico','Ranger','Bardo')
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

revoke all on function dd_private.dd_lobby_snapshot(text) from public, anon, authenticated;
revoke all on function public.dd_lobby_create(text,text,text[],text[]) from public, anon, authenticated;
revoke all on function public.dd_lobby_host(text,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_player(text,integer,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_save(text,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.dd_lobby_create(text,text,text[],text[]), public.dd_lobby_host(text,text),
  public.dd_lobby_player(text,integer,text), public.dd_lobby_save(text,integer,text,jsonb) to anon;),
  sheet jsonb not null,
  primary key (lobby_id, seat)
);
alter table dd_private.dd_lobbies enable row level security;
alter table dd_private.dd_lobby_seats enable row level security;
revoke all on dd_private.dd_lobbies, dd_private.dd_lobby_seats from anon, authenticated;

create or replace function dd_private.dd_lobby_snapshot(p_id text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',p_id,'seats',coalesce(jsonb_agg(
    jsonb_build_object('seat',seat,'playerName',sheet->>'playerName','characterName',sheet->>'characterName',
      'className',sheet->>'className','ready',sheet->'ready') order by seat),'[]'::jsonb))
  from dd_private.dd_lobby_seats where lobby_id=p_id;
$$;

create or replace function public.dd_lobby_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare i integer;
begin
  if p_id is null or p_id !~ '^[a-f0-9]{12}$' or p_secret is null or p_secret !~ '^[a-f0-9]{32}$'
    or coalesce(cardinality(p_names),0) not between 1 and 12 or cardinality(p_invites) is distinct from cardinality(p_names)
    or exists(select 1 from unnest(p_names) n where n is null or length(btrim(n)) not between 1 and 40)
    or exists(select 1 from unnest(p_invites) t where t is null or t !~ '^[a-f0-9]{32}$' or t=p_secret)
    or (select count(distinct t) from unnest(p_invites) t) <> cardinality(p_invites)
  then raise exception 'Invalid lobby'; end if;
  insert into dd_private.dd_lobbies(id,secret) values(p_id,p_secret);
  for i in 1..cardinality(p_names) loop
    insert into dd_private.dd_lobby_seats(lobby_id,seat,token,sheet) values(p_id,i-1,p_invites[i],
      jsonb_build_object('playerName',btrim(p_names[i]),'characterName','','className','Guerriero','species','Umano','background','Viandante',
      'scores',jsonb_build_array(15,14,13,12,10,8),'dice','digital','inventory','','ready',false));
  end loop;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_host(p_id text,p_secret text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists(select 1 from dd_private.dd_lobbies where id=p_id and secret=encode(sha256(convert_to(p_secret,'UTF8')),'hex') and created_at>now()-interval '24 hours')
  then raise exception 'Invalid or expired lobby'; end if;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_player(p_id text,p_seat integer,p_token text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  select s.sheet into result from dd_private.dd_lobby_seats s join dd_private.dd_lobbies l on l.id=s.lobby_id
    where s.lobby_id=p_id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex') and l.created_at>now()-interval '24 hours';
  if result is null then raise exception 'Invalid or expired invitation'; end if;
  return result;
end;
$$;

create or replace function public.dd_lobby_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  perform public.dd_lobby_player(p_id,p_seat,p_token);
  if p_sheet is null or jsonb_typeof(p_sheet) is distinct from 'object' or octet_length(p_sheet::text)>5000
    or coalesce(jsonb_typeof(p_sheet->'playerName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'playerName')),0) not between 1 and 40
    or coalesce(jsonb_typeof(p_sheet->'characterName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'characterName')),0) not between 1 and 40
    or coalesce(p_sheet->>'className','') not in ('Guerriero','Ladro','Mago','Chierico','Ranger','Bardo')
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

revoke all on function dd_private.dd_lobby_snapshot(text) from public, anon, authenticated;
revoke all on function public.dd_lobby_create(text,text,text[],text[]) from public, anon, authenticated;
revoke all on function public.dd_lobby_host(text,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_player(text,integer,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_save(text,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.dd_lobby_create(text,text,text[],text[]), public.dd_lobby_host(text,text),
  public.dd_lobby_player(text,integer,text), public.dd_lobby_save(text,integer,text,jsonb) to anon;),
  created_at timestamptz not null default now()
);
create table if not exists dd_private.dd_lobby_seats (
  lobby_id text not null references dd_private.dd_lobbies(id) on delete cascade,
  seat integer not null check (seat between 0 and 11),
  token text not null check (token ~ '^[a-f0-9]{32}$'),
  sheet jsonb not null,
  primary key (lobby_id, seat)
);
alter table dd_private.dd_lobbies enable row level security;
alter table dd_private.dd_lobby_seats enable row level security;
revoke all on dd_private.dd_lobbies, dd_private.dd_lobby_seats from anon, authenticated;

create or replace function dd_private.dd_lobby_snapshot(p_id text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',p_id,'seats',coalesce(jsonb_agg(
    jsonb_build_object('seat',seat,'playerName',sheet->>'playerName','characterName',sheet->>'characterName',
      'className',sheet->>'className','ready',sheet->'ready') order by seat),'[]'::jsonb))
  from dd_private.dd_lobby_seats where lobby_id=p_id;
$$;

create or replace function public.dd_lobby_create(p_id text,p_secret text,p_invites text[],p_names text[]) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare i integer;
begin
  if p_id is null or p_id !~ '^[a-f0-9]{12}$' or p_secret is null or p_secret !~ '^[a-f0-9]{32}$'
    or coalesce(cardinality(p_names),0) not between 1 and 12 or cardinality(p_invites) is distinct from cardinality(p_names)
    or exists(select 1 from unnest(p_names) n where n is null or length(btrim(n)) not between 1 and 40)
    or exists(select 1 from unnest(p_invites) t where t is null or t !~ '^[a-f0-9]{32}$' or t=p_secret)
    or (select count(distinct t) from unnest(p_invites) t) <> cardinality(p_invites)
  then raise exception 'Invalid lobby'; end if;
  insert into dd_private.dd_lobbies(id,secret) values(p_id,p_secret);
  for i in 1..cardinality(p_names) loop
    insert into dd_private.dd_lobby_seats(lobby_id,seat,token,sheet) values(p_id,i-1,p_invites[i],
      jsonb_build_object('playerName',btrim(p_names[i]),'characterName','','className','Guerriero','species','Umano','background','Viandante',
      'scores',jsonb_build_array(15,14,13,12,10,8),'dice','digital','inventory','','ready',false));
  end loop;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_host(p_id text,p_secret text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not exists(select 1 from dd_private.dd_lobbies where id=p_id and secret=encode(sha256(convert_to(p_secret,'UTF8')),'hex') and created_at>now()-interval '24 hours')
  then raise exception 'Invalid or expired lobby'; end if;
  return dd_private.dd_lobby_snapshot(p_id);
end;
$$;

create or replace function public.dd_lobby_player(p_id text,p_seat integer,p_token text) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare result jsonb;
begin
  select s.sheet into result from dd_private.dd_lobby_seats s join dd_private.dd_lobbies l on l.id=s.lobby_id
    where s.lobby_id=p_id and s.seat=p_seat and s.token=encode(sha256(convert_to(p_token,'UTF8')),'hex') and l.created_at>now()-interval '24 hours';
  if result is null then raise exception 'Invalid or expired invitation'; end if;
  return result;
end;
$$;

create or replace function public.dd_lobby_save(p_id text,p_seat integer,p_token text,p_sheet jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  perform public.dd_lobby_player(p_id,p_seat,p_token);
  if p_sheet is null or jsonb_typeof(p_sheet) is distinct from 'object' or octet_length(p_sheet::text)>5000
    or coalesce(jsonb_typeof(p_sheet->'playerName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'playerName')),0) not between 1 and 40
    or coalesce(jsonb_typeof(p_sheet->'characterName'),'')<>'string' or coalesce(length(btrim(p_sheet->>'characterName')),0) not between 1 and 40
    or coalesce(p_sheet->>'className','') not in ('Guerriero','Ladro','Mago','Chierico','Ranger','Bardo')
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

revoke all on function dd_private.dd_lobby_snapshot(text) from public, anon, authenticated;
revoke all on function public.dd_lobby_create(text,text,text[],text[]) from public, anon, authenticated;
revoke all on function public.dd_lobby_host(text,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_player(text,integer,text) from public, anon, authenticated;
revoke all on function public.dd_lobby_save(text,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.dd_lobby_create(text,text,text[],text[]), public.dd_lobby_host(text,text),
  public.dd_lobby_player(text,integer,text), public.dd_lobby_save(text,integer,text,jsonb) to anon;
grant select,insert,update,delete on dd_private.dd_lobbies,dd_private.dd_lobby_seats to service_role;
grant execute on function dd_private.dd_lobby_snapshot(text) to service_role;
