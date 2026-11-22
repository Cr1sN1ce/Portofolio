begin;

alter table public.media_assets drop constraint media_assets_kind_check;
alter table public.media_assets add check (kind in ('image','video','installer','document'));
alter table public.media_assets add column file_name text;
alter table public.portfolio_uploads drop constraint portfolio_uploads_kind_check;
alter table public.portfolio_uploads add check (kind in ('image','video','installer','document'));
alter table public.portfolio_uploads add column file_name text;
update storage.buckets
set allowed_mime_types = allowed_mime_types || array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
where id = 'portfolio';

create table public.cv_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  locale text not null check (locale in ('ro','en','ru')),
  document_type text not null check (length(btrim(document_type)) between 1 and 80),
  media_asset_id uuid not null references public.media_assets on delete restrict,
  publication_status text not null default 'draft' check (publication_status in ('draft','published')),
  is_default boolean not null default false check (not is_default or publication_status = 'published'),
  sort_order integer not null default 0 check (sort_order between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index cv_default_locale on public.cv_documents(locale) where is_default;
create index cv_media_asset on public.cv_documents(media_asset_id);
alter table public.cv_documents enable row level security;
revoke all on public.cv_documents from anon, authenticated;
grant select on public.cv_documents to anon, authenticated;
grant insert, update, delete on public.cv_documents to authenticated;
create policy cv_public on public.cv_documents for select using (publication_status = 'published');
create policy cv_owner on public.cv_documents for all to authenticated
using ((select public.is_portfolio_owner()))
with check ((select public.is_portfolio_owner()) and exists (
  select 1 from public.media_assets m where m.id = media_asset_id
  and m.kind = 'document' and m.object_path is not null and m.file_name is not null
  and m.mime in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  and m.bytes between 1 and 15000000 and m.sha256 is not null
));
create policy cv_public_media on public.media_assets for select using (
  kind = 'document' and exists (
    select 1 from public.cv_documents cv where cv.media_asset_id = media_assets.id and cv.publication_status = 'published'
  )
);
create trigger audit_cv after insert or update or delete on public.cv_documents
  for each row execute function public.audit_portfolio();

alter table public.project_releases add column publication_status text not null default 'published'
  check (publication_status in ('draft','published'));
alter table public.project_releases alter column publication_status set default 'draft';
alter table public.project_releases add column notes_locale text check (notes_locale in ('ro','en','ru'));
alter table public.release_assets add column publication_status text not null default 'published'
  check (publication_status in ('draft','published'));
alter table public.release_assets add column portable boolean not null default false;
alter table public.release_assets add column signature_info text check (length(signature_info) <= 300);
alter table public.release_assets add column source text generated always as (
  case when asset_id is not null then 'supabase'
    when lower(url) like 'https://github.com/%' then 'github' else 'external' end
) stored;
drop policy published_parent on public.project_releases;
create policy release_public on public.project_releases for select using (
  publication_status = 'published' and exists (
    select 1 from public.projects p where p.id = project_id and p.publication_status = 'published'
  )
);
drop policy public_release_assets on public.release_assets;
create policy public_release_assets on public.release_assets for select using (
  publication_status = 'published' and (asset_id is not null or external_verified) and exists (
    select 1 from public.project_releases r join public.projects p on p.id = r.project_id
    where r.id = release_id and r.publication_status = 'published' and p.publication_status = 'published'
  )
);

create or replace function public.finalize_portfolio_upload(upload_id uuid, digest text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare ticket public.portfolio_uploads%rowtype;
begin
  if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
  if exists (select 1 from public.media_assets where id = upload_id) then return true; end if;
  select * into ticket from public.portfolio_uploads where id = upload_id and not discarded and expires_at > now() for update;
  if not found then return exists (select 1 from public.media_assets where id = upload_id); end if;
  if not exists (select 1 from storage.objects where bucket_id = 'portfolio' and name = ticket.object_path) then return false; end if;
  insert into public.media_assets(id,kind,object_path,mime,bytes,sha256,alt,poster,file_name)
    values(ticket.id,ticket.kind,ticket.object_path,ticket.mime,ticket.bytes,digest,ticket.alt,ticket.poster,ticket.file_name);
  delete from public.portfolio_uploads where id = ticket.id;
  return true;
end;
$$;
create or replace function public.save_portfolio_release(payload jsonb, target uuid default null)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare release uuid; saved_count integer;
begin
  if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
  if target is null then
    insert into public.project_releases(project_id,version,channel,released_on,notes,publication_status,notes_locale)
    values((payload->>'project_id')::uuid,payload->>'version',payload->>'channel',(payload->>'released_on')::date,payload->>'notes',coalesce(payload->>'publication_status','published'),payload->>'notes_locale')
    returning id into release;
  else
    update public.project_releases set project_id=(payload->>'project_id')::uuid, version=payload->>'version', channel=payload->>'channel',
      released_on=(payload->>'released_on')::date, notes=payload->>'notes', publication_status=coalesce(payload->>'publication_status',publication_status),
      notes_locale=case when payload ? 'notes_locale' then payload->>'notes_locale' else notes_locale end
      where id=target returning id into release;
    if release is null then raise exception 'Release missing'; end if;
  end if;
  delete from public.release_assets current_asset where current_asset.release_id=release and not exists (
    select 1 from jsonb_to_recordset(payload->'assets') as incoming(os text,architecture text,format text)
    where (incoming.os,incoming.architecture,incoming.format)=(current_asset.os,current_asset.architecture,current_asset.format)
  );
  insert into public.release_assets(release_id,asset_id,os,architecture,format,bytes,sha256,url,external_verified,publication_status,portable,signature_info)
  select release, a.asset_id, a.os, a.architecture, a.format, coalesce(m.bytes,a.bytes), coalesce(m.sha256,a.sha256), a.url, coalesce(a.external_verified,false), coalesce(a.publication_status,'published'), coalesce(a.portable,false),nullif(a.signature_info,'')
  from jsonb_to_recordset(payload->'assets') as a(asset_id uuid,os text,architecture text,format text,bytes bigint,sha256 text,url text,external_verified boolean,publication_status text,portable boolean,signature_info text)
  left join public.media_assets m on a.asset_id=m.id and m.kind='installer'
  where a.asset_id is null or m.id is not null
  on conflict (release_id,os,architecture,format) do update set
    asset_id=excluded.asset_id, url=excluded.url, bytes=excluded.bytes, sha256=excluded.sha256,
    external_verified=excluded.external_verified, publication_status=excluded.publication_status, portable=excluded.portable, signature_info=excluded.signature_info;
  get diagnostics saved_count = row_count;
  if saved_count <> jsonb_array_length(payload->'assets') then
    raise exception 'Invalid installer asset';
  end if;
  return release;
end;
$$;
commit;
