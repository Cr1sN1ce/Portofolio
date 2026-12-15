begin;
-- A valid JWT alone must not authorize a session after sign-out.
create or replace function public.is_portfolio_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2',false)
    and exists (
      select 1 from public.portfolio_owners o join auth.sessions s on s.user_id=o.user_id
      where o.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
        and s.aal='aal2' and (s.not_after is null or s.not_after>now())
    );
$$;
alter table public.studio_counts add column window_at timestamptz not null default '-infinity',
 add column window_hits smallint not null default 0;
create or replace function public.count_studio_event(event_kind text,target uuid)
returns void language plpgsql security definer set search_path='' as $$
declare stamp timestamptz := date_trunc('minute',statement_timestamp());
begin
 if event_kind in ('view','github','telegram','website') then
   if not exists(select 1 from public.projects where id=target and publication_status='published') then return;end if;
 elsif event_kind in ('download','release') then
   if not exists(select 1 from public.project_releases r join public.projects p on p.id=r.project_id where r.id=target and r.publication_status='published' and p.publication_status='published') then return;end if;
 elsif event_kind='cv' then
   if not exists(select 1 from public.cv_documents where id=target and publication_status='published') then return;end if;
 else return;end if;
 insert into public.studio_counts as c(kind,subject,window_at,window_hits) values(event_kind,target,stamp,1)
 on conflict(day,kind,subject) do update set hits=c.hits+1,
 window_hits=case when stamp>c.window_at then 1 else c.window_hits+1 end,
 window_at=greatest(c.window_at,stamp)
 where c.window_at<stamp or c.window_hits<60;
 if random()<0.02 then delete from public.studio_counts where day<current_date-365;end if;
end $$;
revoke all on function public.count_studio_event(text,uuid) from public,anon,authenticated;
grant execute on function public.count_studio_event(text,uuid) to service_role;
commit;
