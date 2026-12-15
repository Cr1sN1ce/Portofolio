begin;
alter table public.project_releases
 add column title text not null default '' check(length(title)<=200),
 add column requirements text not null default '' check(length(requirements)<=4000),
 add column github_url text check(github_url ~ '^https://github[.]com/[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+/releases(/.*)?$'),
 add column recommended boolean not null default false,
 add column archived boolean not null default false,
 add constraint archive_private check(not archived or publication_status='draft');
create unique index one_recommended on public.project_releases(project_id) where recommended;
alter table public.release_assets add column distribution text check(distribution in ('installer','portable','archive','package','source','other'));
create function public.save_studio_release(payload jsonb,target uuid default null) returns uuid
language plpgsql security invoker set search_path='' as $$
declare rid uuid;pid uuid:=(payload->>'project_id')::uuid;
begin
 if not public.is_portfolio_owner() then raise exception 'unauthorized';end if;
 perform 1 from public.projects where id=pid for update;
 if target is not null then update public.project_releases set archived=false,recommended=false where id=target; end if;
 rid:=public.save_portfolio_release(payload,target);
 if (payload->>'recommended')::boolean and payload->>'publication_status'='published' then
 update public.project_releases set recommended=false where project_id=pid and recommended;
 end if;
 update public.project_releases set title=coalesce(payload->>'title',''),requirements=coalesce(payload->>'requirements',''),github_url=nullif(payload->>'github_url',''),
 recommended=coalesce((payload->>'recommended')::boolean,false) and publication_status='published',archived=coalesce((payload->>'archived')::boolean,false) where id=rid;
 update public.release_assets a set distribution=coalesce(x.distribution,case when a.portable then 'portable' else 'installer' end)
 from jsonb_to_recordset(payload->'assets') as x(os text,architecture text,format text,distribution text)
 where a.release_id=rid and (a.os,a.architecture,a.format)=(x.os,x.architecture,x.format);
 return rid;
end $$;
revoke all on function public.save_studio_release(jsonb,uuid) from public,anon;
grant execute on function public.save_studio_release(jsonb,uuid) to authenticated;
commit;
