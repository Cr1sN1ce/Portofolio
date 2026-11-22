begin;
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  email text not null check (length(email) between 3 and 254),
  body text not null check (length(body) between 10 and 4000),
  received_at timestamptz not null default now()
);
create index contact_messages_recent on public.contact_messages(received_at desc);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select,delete on public.contact_messages to authenticated;
create policy contact_owner on public.contact_messages for all to authenticated using ((select public.is_portfolio_owner()));

create table public.contact_limits (
  subject text primary key,
  window_start timestamptz not null,
  attempts integer not null
);
alter table public.contact_limits enable row level security;
revoke all on public.contact_limits from anon, authenticated;

create function public.submit_portfolio_contact(sender_name text,sender_email text,message text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  attempts integer;
  bucket timestamptz := date_trunc('hour',now());
begin
  sender_name := trim(sender_name);
  sender_email := lower(trim(sender_email));
  message := trim(message);
  if sender_name is null or sender_email is null or message is null
    or length(sender_name) not between 1 and 100 or length(sender_email) not between 3 and 254
    or sender_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(message) not between 10 and 4000 then return false;
  end if;

  insert into public.contact_limits as limits values ('global',bucket,1)
  on conflict(subject) do update set window_start=excluded.window_start,
    attempts=case when limits.window_start=excluded.window_start then least(limits.attempts+1,61) else 1 end
  returning limits.attempts into attempts;
  if attempts > 60 then return false; end if;

  delete from public.contact_limits where window_start < bucket - interval '1 day';

  insert into public.contact_limits as limits values ('sender:' || encode(sha256(convert_to(sender_email,'UTF8')),'hex'),bucket,1)
  on conflict(subject) do update set window_start=excluded.window_start,
    attempts=case when limits.window_start=excluded.window_start then least(limits.attempts+1,4) else 1 end
  returning limits.attempts into attempts;
  if attempts > 3 then return false; end if;

  insert into public.contact_messages(name,email,body) values(sender_name,sender_email,message);
  return true;
end;
$$;
revoke all on function public.submit_portfolio_contact(text,text,text) from public;
grant execute on function public.submit_portfolio_contact(text,text,text) to anon,authenticated;
commit;
