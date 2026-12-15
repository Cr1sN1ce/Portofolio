begin;
create table public.studio_links(
 position smallint primary key check(position between 0 and 23),
 platform text not null check(platform in ('github','telegram','linkedin','website','email','documentation','other')),
 label text not null check(length(label) between 1 and 80),
 url text not null check(length(url) between 1 and 2048),
 places text[] not null check(places <@ array['home','footer','contact']::text[]),
 visible boolean not null);
alter table public.studio_links enable row level security;
revoke all on public.studio_links from anon,authenticated;
grant select on public.studio_links to anon,authenticated;
grant insert,delete on public.studio_links to authenticated;
create policy published_link on public.studio_links for select using(visible);
create policy links_owner on public.studio_links to authenticated using((select public.is_portfolio_owner())) with check((select public.is_portfolio_owner()));
create function public.replace_studio_links(items jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.is_portfolio_owner() or jsonb_typeof(items)<>'array' then raise exception 'denied';end if;
 perform pg_advisory_xact_lock(310016);
 delete from public.studio_links;
 insert into public.studio_links select * from jsonb_to_recordset(items) x(position smallint,platform text,label text,url text,places text[],visible boolean);
end $$;
revoke all on function public.replace_studio_links(jsonb) from public,anon;
grant execute on function public.replace_studio_links(jsonb) to authenticated;
create table public.studio_alerts(
 id bigint generated always as identity primary key,
 topic text not null check(topic in ('github','telegram','upload','translation','draft','storage')),
 entity uuid not null, created_at timestamptz not null default now(), seen boolean not null default false);
create index recent_alert on public.studio_alerts(created_at desc);
create unique index pending_alert on public.studio_alerts(topic,entity) where not seen;
alter table public.studio_alerts enable row level security;
revoke all on public.studio_alerts from anon,authenticated;
grant select,update(seen) on public.studio_alerts to authenticated;
create policy owner_alerts on public.studio_alerts to authenticated using((select public.is_portfolio_owner())) with check((select public.is_portfolio_owner()));
create function public.studio_notify() returns trigger language plpgsql security definer set search_path='' as $$
declare item uuid; subject text;
begin
 if tg_table_name='studio_sync' then
  if new.metadata->'release'->>'version' is null or (tg_op='UPDATE' and old.metadata->'release'->>'version'=new.metadata->'release'->>'version') then return new;end if;
  item:=new.project_id; subject:='github';
 elsif tg_table_name='studio_delivery' then
  if new.status not in ('unknown','failed') then return new;end if;
  item:=new.release_id; subject:='telegram';
 elsif tg_table_name='projects' then
  if new.publication_status<>'draft' or new.lifecycle='archived' then return new;end if;
  item:=new.id;subject:='draft';
 else return new;end if;
 insert into public.studio_alerts(topic,entity) values(subject,item) on conflict do nothing;
 delete from public.studio_alerts where created_at<now()-interval '180 days';
 return new;
end $$;
revoke all on function public.studio_notify() from public;
create trigger github_alert after insert or update on public.studio_sync for each row execute function public.studio_notify();
create trigger telegram_alert after insert or update on public.studio_delivery for each row execute function public.studio_notify();
create trigger draft_alert after insert or update on public.projects for each row execute function public.studio_notify();
commit;
