begin;

update storage.buckets set file_size_limit = 50000000 where id = 'portfolio';

create table public.portfolio_uploads (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  object_path text not null unique check (object_path ~ '^incoming/[a-f0-9-]+/asset\.[a-z0-9]+$'),
  bytes bigint not null check (bytes between 1 and 50000000),
  mime text not null,
  kind text not null check (kind in ('image','video','installer')),
  alt text not null default '',
  poster text,
  discarded boolean not null default false,
  expires_at timestamptz not null default now() + interval '26 hours'
);
alter table public.portfolio_uploads enable row level security;
revoke all on public.portfolio_uploads from anon, authenticated;
grant select, insert, delete on public.portfolio_uploads to authenticated;
grant update(discarded) on public.portfolio_uploads to authenticated;
create policy upload_owner on public.portfolio_uploads for all to authenticated
using (owner_id = auth.uid() and (select public.is_portfolio_owner()))
with check (owner_id = auth.uid() and (select public.is_portfolio_owner()));

drop policy portfolio_objects_owner on storage.objects;
create policy portfolio_owner_read on storage.objects for select to authenticated
using (bucket_id = 'portfolio' and (select public.is_portfolio_owner()));
create policy portfolio_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'portfolio' and (select public.is_portfolio_owner()) and exists (
  select 1 from public.portfolio_uploads
  where object_path = name and not discarded and expires_at > now()
));
create policy portfolio_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'portfolio' and (select public.is_portfolio_owner()) and not exists (
  select 1 from public.media_assets where object_path = name
));

create function public.finalize_portfolio_upload(upload_id uuid, digest text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare ticket public.portfolio_uploads%rowtype;
begin
  if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
  if exists (select 1 from public.media_assets where id = upload_id) then return true; end if;
  select * into ticket from public.portfolio_uploads
    where id = upload_id and not discarded and expires_at > now() for update;
  if not found then
    return exists (select 1 from public.media_assets where id = upload_id);
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'portfolio' and name = ticket.object_path) then
    return false;
  end if;
  insert into public.media_assets(id,kind,object_path,mime,bytes,sha256,alt,poster)
    values(ticket.id,ticket.kind,ticket.object_path,ticket.mime,ticket.bytes,digest,ticket.alt,ticket.poster);
  delete from public.portfolio_uploads where id = ticket.id;
  return true;
end;
$$;
revoke all on function public.finalize_portfolio_upload(uuid,text) from public;
grant execute on function public.finalize_portfolio_upload(uuid,text) to authenticated;

alter table public.contact_messages add column status text not null default 'new'
  check (status in ('new','read','archived'));
grant update(status) on public.contact_messages to authenticated;
drop policy contact_owner on public.contact_messages;
create policy inbox_read on public.contact_messages for select to authenticated
using ((select public.is_portfolio_owner()));
create policy inbox_status on public.contact_messages for update to authenticated
using ((select public.is_portfolio_owner())) with check ((select public.is_portfolio_owner()));
create policy inbox_delete on public.contact_messages for delete to authenticated
using (status = 'archived' and (select public.is_portfolio_owner()));
create index contact_messages_status_recent on public.contact_messages(status, received_at desc);
create trigger audit_inbox after update or delete on public.contact_messages
  for each row execute function public.audit_portfolio();

commit;
