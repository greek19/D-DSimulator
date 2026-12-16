-- Global AI request budget, independent of the public browser key.
create table if not exists dd_private.dd_ai_budget (
  id integer primary key check(id=1),
  day date not null,
  used integer not null check(used between 0 and 30),
  last_request timestamptz not null
);
alter table dd_private.dd_ai_budget enable row level security;
revoke all on dd_private.dd_ai_budget from public,anon,authenticated;
grant select,insert,update on dd_private.dd_ai_budget to service_role;
create or replace function public.dd_ai_reserve() returns boolean
language plpgsql security invoker set search_path='' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  insert into dd_private.dd_ai_budget(id,day,used,last_request) values(1,today,1,now())
  on conflict(id) do update set day=today,
    used=case when dd_ai_budget.day=today then dd_ai_budget.used+1 else 1 end,
    last_request=now()
  where dd_ai_budget.last_request<=now()-interval '15 seconds'
    and (dd_ai_budget.day<>today or dd_ai_budget.used<30);
  return found;
end; $$;
revoke all on function public.dd_ai_reserve() from public,anon,authenticated;
grant execute on function public.dd_ai_reserve() to service_role;
