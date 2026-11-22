begin;

create table public.portfolio_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.portfolio_owners enable row level security;
revoke all on public.portfolio_owners from anon, authenticated;

create function public.is_portfolio_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
    and exists (select 1 from public.portfolio_owners where user_id = auth.uid());
$$;
revoke all on function public.is_portfolio_owner() from public;
grant execute on function public.is_portfolio_owner() to anon, authenticated;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  publication_status text not null default 'draft' check (publication_status in ('draft','published')),
  lifecycle text not null default 'unknown' check (lifecycle in ('unknown','planned','active','completed','archived')),
  project_type text not null check (project_type in ('desktop','web','design','mobile','developer-tools','experiments')),
  open_source boolean,
  featured boolean not null default false,
  position integer not null default 0 check (position >= 0),
  year integer check (year between 1900 and 2200),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
create index projects_public_order on public.projects(position, id) where publication_status = 'published';

create table public.project_translations (
  project_id uuid references public.projects on delete cascade,
  locale text check (locale in ('ro','en','ru')),
  title text not null check (length(title) between 1 and 200),
  summary text not null check (length(summary) between 1 and 600),
  description text not null check (length(description) between 1 and 50000),
  features text[] not null default '{}',
  specifications jsonb not null default '{}' check (jsonb_typeof(specifications) = 'object'),
  primary key(project_id, locale)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique
);
create table public.project_categories (
  project_id uuid references public.projects on delete cascade,
  category_id uuid references public.categories on delete restrict,
  primary key(project_id, category_id)
);
create index project_categories_category on public.project_categories(category_id);
create table public.technologies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table public.project_technologies (
  project_id uuid references public.projects on delete cascade,
  technology_id uuid references public.technologies on delete restrict,
  position integer not null default 0,
  primary key(project_id, technology_id)
);
create index project_technologies_technology on public.project_technologies(technology_id);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('image','video','installer')),
  url text check (url ~ '^https?://'),
  object_path text unique,
  mime text,
  bytes bigint check (bytes > 0),
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  alt text not null default '',
  poster text check (poster ~ '^https?://'),
  created_at timestamptz not null default now(),
  check ((url is null) <> (object_path is null))
);
create table public.project_media (
  project_id uuid references public.projects on delete cascade,
  asset_id uuid references public.media_assets on delete restrict,
  position integer not null default 0 check (position >= 0),
  cover boolean not null default false,
  primary key(project_id, asset_id)
);
create unique index project_media_one_cover on public.project_media(project_id) where cover;
create index project_media_by_asset on public.project_media(asset_id);

create table public.project_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  kind text not null check (kind in ('website','github','figma','documentation','download','external','releases','changelog','gallery')),
  label text,
  url text not null check (url ~ '^https?://'),
  position integer not null default 0,
  unique(project_id, kind, url)
);
create table public.project_releases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  version text not null,
  released_on date not null,
  notes text not null default '',
  unique(project_id, version)
);
create table public.release_assets (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.project_releases on delete cascade,
  asset_id uuid references public.media_assets on delete restrict,
  os text not null check (os in ('windows','linux','macos','android')),
  architecture text not null,
  format text not null,
  bytes bigint not null check (bytes > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  url text check (url ~ '^https?://'),
  check ((url is null) <> (asset_id is null)),
  unique(release_id, os, architecture, format)
);
create index release_assets_by_asset on public.release_assets(asset_id);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('home','about','contact'))
);
create table public.page_translations (
  page_id uuid references public.pages on delete cascade,
  locale text check (locale in ('ro','en','ru')),
  content jsonb not null default '{}' check (jsonb_typeof(content) = 'object'),
  primary key(page_id, locale)
);
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('site')),
  value jsonb not null default '{}' check (jsonb_typeof(value) = 'object'),
  portrait_asset_id uuid references public.media_assets on delete restrict
);
create table public.redirects (
  id uuid primary key default gen_random_uuid(),
  legacy_id text not null unique,
  project_id uuid not null references public.projects on delete cascade
);
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users on delete set null,
  entity text not null,
  operation text not null,
  record jsonb not null,
  created_at timestamptz not null default now()
);
create index audit_events_recent on public.audit_events(created_at desc);

create function public.audit_portfolio() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_events(actor_id, entity, operation, record)
  values(auth.uid(), tg_table_name, tg_op, jsonb_build_object(
    'id', coalesce(to_jsonb(new)->'id', to_jsonb(old)->'id'),
    'project_id', coalesce(to_jsonb(new)->'project_id', to_jsonb(old)->'project_id'),
    'release_id', coalesce(to_jsonb(new)->'release_id', to_jsonb(old)->'release_id'),
    'locale', coalesce(to_jsonb(new)->'locale', to_jsonb(old)->'locale')));
  return null;
end;
$$;
revoke all on function public.audit_portfolio() from public;

do $$
declare name text;
begin
  foreach name in array array['projects','project_translations','categories','project_categories','technologies','project_technologies','media_assets','project_media','project_links','project_releases','release_assets','pages','page_translations','site_settings','redirects']
  loop
    execute format('alter table public.%I enable row level security', name);
    execute format('revoke all on public.%I from anon, authenticated', name);
    execute format('grant select on public.%I to anon, authenticated', name);
    execute format('grant insert, update, delete on public.%I to authenticated', name);
    execute format('create policy owner_write on public.%I for all to authenticated using ((select public.is_portfolio_owner())) with check ((select public.is_portfolio_owner()))', name);
    execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.audit_portfolio()', name);
  end loop;
end;
$$;
alter table public.audit_events enable row level security;
revoke all on public.audit_events from anon, authenticated;
grant select on public.audit_events to authenticated;
create policy owner_audit on public.audit_events for select to authenticated using ((select public.is_portfolio_owner()));

create policy public_projects on public.projects for select using (publication_status = 'published');
create policy public_categories on public.categories for select using (true);
create policy public_technologies on public.technologies for select using (true);
create policy public_pages on public.pages for select using (true);
create policy public_pages_text on public.page_translations for select using (true);
create policy public_settings on public.site_settings for select using (true);

do $$
declare name text;
begin
  foreach name in array array['project_translations','project_categories','project_technologies','project_media','project_links','project_releases','redirects']
  loop
    execute format('create policy published_parent on public.%I for select using (exists (select 1 from public.projects p where p.id = project_id and p.publication_status = ''published''))', name);
  end loop;
end;
$$;
create policy public_release_assets on public.release_assets for select using (
  exists (select 1 from public.project_releases r join public.projects p on p.id = r.project_id where r.id = release_id and p.publication_status = 'published')
);

create policy public_attached_media on public.media_assets for select using (
  exists (select 1 from public.project_media m join public.projects p on p.id = m.project_id where m.asset_id = media_assets.id and p.publication_status = 'published')
  or exists (select 1 from public.release_assets a join public.project_releases r on r.id = a.release_id join public.projects p on p.id = r.project_id where a.asset_id = media_assets.id and p.publication_status = 'published')
  or exists (select 1 from public.site_settings where portrait_asset_id = media_assets.id)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', false, 8388608, array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm','application/zip','application/octet-stream'])
on conflict (id) do nothing;
create policy portfolio_objects_visible on storage.objects for select to anon, authenticated using (
  bucket_id = 'portfolio' and exists (select 1 from public.media_assets m where m.object_path = name)
);
create policy portfolio_objects_owner on storage.objects for all to authenticated
using (bucket_id = 'portfolio' and (select public.is_portfolio_owner()))
with check (bucket_id = 'portfolio' and (select public.is_portfolio_owner()));

insert into public.categories (slug,name) values
('web','Web'),('desktop','Desktop'),('mobile','Mobile'),('design','Design'),('developer-tools','Developer Tools'),('experiments','Experiments');
insert into public.pages (slug) values ('home'),('about'),('contact');
insert into public.site_settings(key,value) values ('site', '{"email":"esanu.cristian@elev.cihcahul.md","phone":"+37376822760","github":"https://github.com/Cr1sN1ce","telegram":"https://t.me/N1ceChan","instagram":"https://www.instagram.com/cr1sn1ce/"}');

commit;
