begin;
alter table public.project_releases add column channel text not null default 'stable' check (channel in ('stable','beta'));
alter table public.release_assets add column external_verified boolean not null default false;

create or replace function public.save_portfolio_release(payload jsonb, target uuid default null)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare release uuid;
begin
  if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
  if target is null then
    insert into public.project_releases(project_id,version,channel,released_on,notes)
    values((payload->>'project_id')::uuid,payload->>'version',payload->>'channel',(payload->>'released_on')::date,payload->>'notes')
    returning id into release;
  else
    update public.project_releases set project_id=(payload->>'project_id')::uuid, version=payload->>'version', channel=payload->>'channel',
      released_on=(payload->>'released_on')::date, notes=payload->>'notes'
      where id=target returning id into release;
    if release is null then raise exception 'Release missing'; end if;
  end if;
  delete from public.release_assets where release_id=release;
  insert into public.release_assets(release_id,asset_id,os,architecture,format,bytes,sha256,url,external_verified)
  select release, a.asset_id, a.os, a.architecture, a.format, coalesce(m.bytes,a.bytes), coalesce(m.sha256,a.sha256), a.url, coalesce(a.external_verified,false)
  from jsonb_to_recordset(payload->'assets') as a(asset_id uuid,os text,architecture text,format text,bytes bigint,sha256 text,url text,external_verified boolean)
  left join public.media_assets m on a.asset_id=m.id and m.kind='installer'
  where a.asset_id is null or m.id is not null;
  if (select count(*) from public.release_assets where release_id=release) <> jsonb_array_length(payload->'assets') then
    raise exception 'Invalid installer asset';
  end if;
  return release;
end;
$$;
revoke all on function public.save_portfolio_release(jsonb,uuid) from public;
grant execute on function public.save_portfolio_release(jsonb,uuid) to authenticated;
drop policy public_release_assets on public.release_assets;
create policy public_release_assets on public.release_assets for select using (
  (asset_id is not null or external_verified) and exists (
    select 1 from public.project_releases r join public.projects p on p.id = r.project_id
    where r.id = release_id and p.publication_status = 'published'
  )
);
commit;
