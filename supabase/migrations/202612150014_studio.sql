begin;
alter table public.project_links drop constraint project_links_kind_check, add constraint project_links_kind_check check(kind in ('website','github','figma','documentation','download','external','releases','changelog','gallery','telegram','github-releases','demo'));
alter table public.release_assets drop constraint release_assets_os_check, add constraint release_assets_os_check check(os in ('windows','linux','macos','android','cross','other'));
alter table public.project_releases drop constraint project_releases_channel_check, add constraint project_releases_channel_check check(channel in ('stable','beta','alpha','rc'));
create table public.studio_versions(
 id bigint generated always as identity primary key, project_id uuid not null references public.projects on delete cascade,
 created_at timestamptz not null default now(), actor uuid not null default auth.uid(), content jsonb not null check(jsonb_typeof(content)='object'));
create index studio_history on public.studio_versions(project_id,id desc);
alter table public.studio_versions enable row level security;
revoke all on public.studio_versions from anon,authenticated;
grant select on public.studio_versions to authenticated;
create policy owner_read on public.studio_versions for select to authenticated using ((select public.is_portfolio_owner()));
create function public.capture_studio_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_portfolio_owner() then return new; end if;
 insert into public.studio_versions(project_id,content) values(old.id,
 jsonb_build_object('slug',old.slug,'project_type',old.project_type,'lifecycle',old.lifecycle,'featured',old.featured,'open_source',old.open_source,'position',old.position,'year',old.year,'publication_status','draft',
 'categories',coalesce((select jsonb_agg(category_id) from public.project_categories where project_id=old.id),'[]'),
 'translations',coalesce((select jsonb_agg(to_jsonb(t)-'project_id') from public.project_translations t where project_id=old.id),'[]'),
 'technologies',coalesce((select jsonb_agg(t.name order by pt.position) from public.project_technologies pt join public.technologies t on t.id=pt.technology_id where project_id=old.id),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'label',coalesce(label,''),'url',url) order by position) from public.project_links where project_id=old.id),'[]'),
 'media',coalesce((select jsonb_agg(jsonb_build_object('id',asset_id,'cover',cover) order by position) from public.project_media where project_id=old.id),'[]')));
 delete from public.studio_versions where id in (select id from public.studio_versions where project_id=old.id order by id desc offset 30);
 return new;
end $$;
revoke all on function public.capture_studio_version() from public;
create trigger capture_content before update on public.projects for each row execute function public.capture_studio_version();

create table public.studio_posts(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 title text not null check(length(title) between 1 and 150),body text not null check(length(body) between 1 and 8000),
 status text not null check(status in ('draft','published','archived')),publish_at timestamptz not null default now());
create index studio_news on public.studio_posts(project_id,publish_at desc);
create table public.studio_sync(
 project_id uuid primary key references public.projects on delete cascade, metadata jsonb not null,checked_at timestamptz not null default now());
create table public.studio_delivery(
 release_id uuid references public.project_releases on delete cascade,channel text not null check(channel ~ '^@[A-Za-z0-9_]{5,32}$'),status text not null check(status in ('pending','sent','failed','unknown')),updated_at timestamptz not null default now(),primary key(release_id,channel));
do $$ declare n text;begin
 foreach n in array array['studio_posts','studio_sync','studio_delivery'] loop
 execute format('alter table public.%I enable row level security',n);
 execute format('revoke all on public.%I from anon,authenticated',n);
 execute format('grant select,insert,update on public.%I to authenticated',n);
 execute format('create policy manage on public.%I to authenticated using ((select public.is_portfolio_owner())) with check ((select public.is_portfolio_owner()))',n);
 end loop;
end $$;
grant select on public.studio_posts to anon;
create policy visible on public.studio_posts for select using(status='published' and publish_at<=now() and exists(select 1 from public.projects where id=project_id and publication_status='published'));

create function public.studio_stats() returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.is_portfolio_owner() then jsonb_build_object(
 'files',(select count(*) from public.media_assets where provider='cloudflare_r2'),
 'bytes',(select coalesce(sum(bytes),0) from public.media_assets where provider='cloudflare_r2'),
 'pending',(select count(*) from public.portfolio_r2_uploads where asset_id is null and not discarded),
 'expired',(select count(*) from public.portfolio_r2_uploads where asset_id is null and not discarded and expires_at<now()),
 'projects',(select count(*) from public.projects),
 'published',(select count(*) from public.projects where publication_status='published'),
 'draft',(select count(*) from public.projects where publication_status='draft' and lifecycle<>'archived'),
 'archived',(select count(*) from public.projects where lifecycle='archived'),
 'releases',(select count(*) from public.project_releases)) end
$$;
revoke all on function public.studio_stats() from public;
grant execute on function public.studio_stats() to authenticated;
create table public.studio_counts(
 day date not null default current_date,kind text not null check(kind in ('view','release','download','github','telegram','website','cv')),
 subject uuid not null, hits integer not null default 1 check(hits>0),primary key(day,kind,subject));
alter table public.studio_counts enable row level security;
revoke all on public.studio_counts from anon,authenticated;
grant select on public.studio_counts to authenticated;
create policy stats_owner on public.studio_counts for select to authenticated using((select public.is_portfolio_owner()));
create function public.count_studio_event(event_kind text,target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if event_kind in ('view','github','telegram','website') then
 if not exists(select 1 from public.projects where id=target and publication_status='published') then return;end if;
 elsif event_kind in ('download','release') then
 if not exists(select 1 from public.project_releases r join public.projects p on p.id=r.project_id where r.id=target and r.publication_status='published' and p.publication_status='published') then return;end if;
 elsif event_kind='cv' then
 if not exists(select 1 from public.cv_documents where id=target and publication_status='published') then return;end if;
 else return;end if;
 insert into public.studio_counts(kind,subject) values(event_kind,target) on conflict(day,kind,subject) do update set hits=public.studio_counts.hits+1;
 if random()<0.02 then delete from public.studio_counts where day<current_date-365;end if;
end $$;
revoke all on function public.count_studio_event(text,uuid) from public,anon,authenticated;
grant execute on function public.count_studio_event(text,uuid) to service_role;
commit;
