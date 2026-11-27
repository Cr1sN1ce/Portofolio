begin;

alter table public.media_assets
  add column provider text not null default 'supabase',
  add column delivery_url text generated always as
    (case when object_path is not null then '/api/media/' || id::text || '/' || regexp_replace(object_path, '^.*/', '') else url end) stored,
  add constraint media_assets_provider_check check (provider in ('supabase', 'cloudflare_r2', 'external')),
  add constraint media_assets_r2_metadata check (
    provider <> 'cloudflare_r2' or (object_path is not null and file_name is not null and bytes is not null and mime is not null and sha256 is not null)
  );
update public.media_assets set provider = 'external' where object_path is null;
create index media_assets_r2_digest on public.media_assets(kind, sha256, bytes) where provider = 'cloudflare_r2';

-- Existing project IDs remain in project_media and project_releases.
create table public.portfolio_r2_uploads (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  object_key text not null unique,
  upload_id text,
  bytes bigint not null check (bytes > 0),
  mime text not null,
  kind text not null check (kind in ('image', 'video', 'installer', 'document')),
  file_name text not null,
  digest text not null check (digest ~ '^[0-9a-f]{64}$'),
  alt text not null,
  poster text,
  replacement_id uuid,
  replacement_path text,
  asset_id uuid,
  discarded boolean not null default false,
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index portfolio_r2_uploads_expiry on public.portfolio_r2_uploads(expires_at);
alter table public.portfolio_r2_uploads enable row level security;
revoke all on public.portfolio_r2_uploads from anon, authenticated;
grant select, insert, update, delete on public.portfolio_r2_uploads to service_role;

create table public.portfolio_r2_deletions (
  object_key text primary key,
  created_at timestamptz not null default now()
);
alter table public.portfolio_r2_deletions enable row level security;
revoke all on public.portfolio_r2_deletions from anon, authenticated;
grant select, insert, delete on public.portfolio_r2_deletions to service_role;

create function public.queue_portfolio_r2_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.provider = 'cloudflare_r2' and (tg_op = 'DELETE' or new.object_path is distinct from old.object_path) then
    insert into public.portfolio_r2_deletions(object_key) values (old.object_path) on conflict do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.queue_portfolio_r2_deletion() from public;
create trigger queue_portfolio_r2_deletion after delete or update of object_path on public.media_assets
for each row execute function public.queue_portfolio_r2_deletion();

create function public.finish_portfolio_r2_upload(ticket_id uuid, ticket_owner uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  ticket public.portfolio_r2_uploads%rowtype;
  saved uuid;
begin
  select * into ticket from public.portfolio_r2_uploads
  where id = ticket_id and owner_id = ticket_owner for update;
  if not found or ticket.discarded or ticket.expires_at <= now() then return null; end if;
  if ticket.asset_id is not null then return ticket.asset_id; end if;
  perform set_config('request.jwt.claim.sub', ticket_owner::text, true);

  perform pg_advisory_xact_lock(hashtextextended(ticket.kind || ticket.mime || ticket.digest, 0));
  select id into saved from public.media_assets
  where provider = 'cloudflare_r2' and sha256 = ticket.digest and bytes = ticket.bytes and kind = ticket.kind and mime = ticket.mime
  order by created_at, id limit 1 for share;

  if ticket.replacement_id is not null then
    if saved is not null then return null; end if;
    update public.media_assets set object_path = ticket.object_key, provider = 'cloudflare_r2', url = null,
      bytes = ticket.bytes, sha256 = ticket.digest, file_name = ticket.file_name, created_at = now()
    where id = ticket.replacement_id and object_path = ticket.replacement_path and mime = ticket.mime and kind = ticket.kind
    returning id into saved;
    if saved is null then return null; end if;
    update public.release_assets set bytes = ticket.bytes, sha256 = ticket.digest where asset_id = saved;
  else
    if saved is null then
      insert into public.media_assets(id, kind, object_path, provider, mime, bytes, sha256, alt, poster, file_name)
      values(ticket.id, ticket.kind, ticket.object_key, 'cloudflare_r2', ticket.mime, ticket.bytes, ticket.digest, ticket.alt, ticket.poster, ticket.file_name)
      returning id into saved;
    else
      insert into public.portfolio_r2_deletions(object_key) values (ticket.object_key) on conflict do nothing;
    end if;
  end if;
  update public.portfolio_r2_uploads set asset_id = saved where id = ticket.id;
  return saved;
end;
$$;
revoke all on function public.finish_portfolio_r2_upload(uuid,uuid) from public, anon, authenticated;
grant execute on function public.finish_portfolio_r2_upload(uuid,uuid) to service_role;

drop policy portfolio_owner_insert on storage.objects;
commit;
