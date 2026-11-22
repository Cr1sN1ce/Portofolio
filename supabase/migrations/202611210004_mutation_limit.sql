begin;
create table public.portfolio_mutation_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null
);
alter table public.portfolio_mutation_limits enable row level security;
revoke all on public.portfolio_mutation_limits from anon, authenticated;
create function public.allow_portfolio_mutation() returns boolean
language plpgsql security definer set search_path = ''
as $$
declare count integer;
begin
  if not public.is_portfolio_owner() then return false; end if;
  insert into public.portfolio_mutation_limits as limit_record values(auth.uid(),date_trunc('minute',now()),1)
  on conflict(user_id) do update set
    window_start = excluded.window_start,
    attempts = case when limit_record.window_start = excluded.window_start then least(limit_record.attempts + 1, 61) else 1 end
  returning attempts into count;
  return count <= 60;
end;
$$;
revoke all on function public.allow_portfolio_mutation() from public;
grant execute on function public.allow_portfolio_mutation() to authenticated;
commit;
