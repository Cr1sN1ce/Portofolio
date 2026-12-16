begin;

alter table public.contact_messages
  add column feedback_version text check (length(feedback_version) between 1 and 200),
  add column feedback_os text check (feedback_os in ('windows','macos','linux','android','ios','web','other'));

create index contact_feedback_project_filter on public.contact_messages (project_slug,received_at desc)
  where project_slug is not null;

-- No recipient, verification code, token or cleartext email is persisted.
create table public.project_feedback_recipients (
  channel text primary key check (channel in ('telegram','email')),
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  challenge_hash text check (challenge_hash ~ '^[0-9a-f]{64}$'),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  verification_attempts smallint not null default 0 check (verification_attempts between 0 and 5)
);
alter table public.project_feedback_recipients enable row level security;
revoke all on public.project_feedback_recipients from public, anon, authenticated;
grant select on public.project_feedback_recipients to service_role;

create function public.submit_project_feedback_v2(
  project text, kind text, sender_name text, sender_email text,
  message_subject text, message text, request_key uuid, request_bucket text, app_version text, app_os text
)
returns boolean
language plpgsql security definer set search_path=''
as $$
declare
  new_id uuid;
  used integer;
  k text;
  bucket timestamptz := date_trunc('hour',now());
begin
  sender_name := nullif(trim(sender_name),'');
  sender_email := nullif(lower(trim(sender_email)),'');
  message_subject := trim(message_subject);
  message := trim(message);
  app_version := nullif(trim(app_version),'');
  app_os := nullif(trim(app_os),'');
  if app_os is not null and app_os not in ('windows','macos','linux','android','ios','web','other') then return false; end if;
  if length(app_version)>200 then return false; end if;
  if project is null or length(project)>100 or project !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or kind is null or kind not in ('bug','idea','general','installation','compatibility','other') or request_key is null
    or request_bucket is null or request_bucket !~ '^[0-9a-f]{64}$'
    or length(sender_name)>100
    or message_subject is null or length(message_subject) not between 3 and 120
    or (sender_email is not null and (length(sender_email) not between 3 and 254
    or sender_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or message is null or length(message) not between 10 and 4000 then return false;
  end if;
  if not exists (select 1 from public.projects p join public.project_translations t on t.project_id=p.id
    where p.slug=project and p.publication_status='published' and t.localized->'feedbackEnabled'='true'::jsonb)
    then return false;
  end if;
  if app_version is not null and not exists (
    select 1 from public.project_releases r join public.projects p on p.id=r.project_id
    where p.slug=project and p.publication_status='published' and r.version=app_version
      and r.publication_status='published' and not r.archived
  ) then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_key::text,0));
  if exists(select 1 from public.contact_messages c where c.feedback_key=request_key
    and c.project_slug=project and c.email is not distinct from sender_email and c.name is not distinct from sender_name and c.feedback_subject=message_subject and c.body=message and c.feedback_kind=kind
    and c.feedback_version is not distinct from app_version and c.feedback_os is not distinct from app_os)
    then return true;
  end if;
  if exists(select 1 from public.contact_messages c where c.feedback_key=request_key) then return false; end if;
  delete from public.contact_limits where window_start < bucket - interval '1 day';
  foreach k in array ARRAY['feedback:global','feedback:client:'||request_bucket,'feedback:sender:'||
    encode(sha256(convert_to(coalesce(sender_email,request_bucket),'UTF8')),'hex')] loop
    insert into public.contact_limits as limits (subject, window_start, attempts) values (k,bucket,1)
    on conflict(subject) do update set window_start=excluded.window_start,
      attempts=case when limits.window_start=excluded.window_start then least(limits.attempts+1,61) else 1 end
    returning limits.attempts into used;
    if used > (case k when 'feedback:global' then 60 else 3 end) then return false; end if;
  end loop;
  insert into public.contact_messages (name,email,body,project_slug,feedback_kind,feedback_key,feedback_subject,feedback_version,feedback_os)
    values (sender_name,sender_email,message,project,kind,request_key,message_subject,app_version,app_os) returning id into new_id;
  insert into public.project_feedback_delivery(message_id,channel) values (new_id,'telegram'),(new_id,'email');
  return true;
end;
$$;
revoke all on function public.submit_project_feedback_v2(text,text,text,text,text,text,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_project_feedback_v2(text,text,text,text,text,text,uuid,text,text,text) to service_role;

create function public.request_project_feedback_recipient(target_channel text, target_fingerprint text, code_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if target_channel is null or target_channel not in ('telegram','email')
    or target_fingerprint is null or target_fingerprint !~ '^[0-9a-f]{64}$'
    or code_hash is null or code_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  insert into public.project_feedback_recipients as recipient
    (channel,fingerprint,challenge_hash,requested_at,expires_at,verification_attempts,confirmed_at)
    values(target_channel,target_fingerprint,code_hash,now(),now()+interval '10 minutes',0,null)
  on conflict(channel) do update set fingerprint=excluded.fingerprint,challenge_hash=excluded.challenge_hash,
    requested_at=excluded.requested_at,expires_at=excluded.expires_at,verification_attempts=0,confirmed_at=null
  where recipient.requested_at <= now()-interval '1 minute'
    and (recipient.fingerprint<>excluded.fingerprint or recipient.confirmed_at is null);
  return found;
end;
$$;

create function public.verify_project_feedback_recipient(target_channel text, target_fingerprint text, code_hash text)
returns boolean language sql security definer set search_path='' as $$
  with checked as (
    update public.project_feedback_recipients r set verification_attempts=r.verification_attempts+1,
      confirmed_at=case when r.challenge_hash=code_hash then now() end,
      challenge_hash=case when r.challenge_hash=code_hash then null else r.challenge_hash end
    where r.channel=target_channel and r.fingerprint=target_fingerprint and r.confirmed_at is null
      and r.expires_at>now() and r.verification_attempts<5 and r.challenge_hash is not null
    returning r.confirmed_at
  ) select coalesce((select confirmed_at is not null from checked),false);
$$;

create function public.claim_project_feedback_v2(target_channel text, target_fingerprint text, target_message uuid default null)
returns table(message_id uuid, attempts integer, project_slug text, feedback_kind text, subject text, body text, app_version text, app_os text)
language sql security definer set search_path='' as $$
  with confirmed as materialized (
    select r.channel from public.project_feedback_recipients r
      where r.channel=target_channel and r.fingerprint=target_fingerprint and r.confirmed_at is not null
      for share
  ), expired as (
    update public.project_feedback_delivery d set state='unknown',updated_at=now()
      where d.state='sending' and d.channel in (select channel from confirmed)
        and d.updated_at<now()-interval '5 minutes'
    returning d.message_id
  ), selected as (
    select d.message_id,d.channel from public.project_feedback_delivery d
      where d.channel in (select channel from confirmed) and d.state in ('pending','failed')
        and d.attempts<5 and d.next_attempt_at<=now()
        and (target_message is null or d.message_id=target_message)
      order by d.next_attempt_at,d.message_id
      limit (case when target_message is null then 8 else 1 end)
      for update skip locked
  ), claimed as (
    update public.project_feedback_delivery d set state='sending',attempts=d.attempts+1,updated_at=now()
    from selected s where s.message_id=d.message_id and s.channel=d.channel
    returning d.message_id,d.attempts
  )
  select d.message_id,d.attempts,c.project_slug,c.feedback_kind,c.feedback_subject,c.body,c.feedback_version,c.feedback_os
    from claimed d join public.contact_messages c on c.id=d.message_id;
$$;

revoke all on function public.request_project_feedback_recipient(text,text,text),
  public.verify_project_feedback_recipient(text,text,text),
  public.claim_project_feedback_v2(text,text,uuid) from public,anon,authenticated;
grant execute on function public.request_project_feedback_recipient(text,text,text),
  public.verify_project_feedback_recipient(text,text,text),
  public.claim_project_feedback_v2(text,text,uuid) to service_role;


create function public.filter_project_feedback_inbox(
  inbox_status text, target_project text, target_kind text, target_os text, target_version text,
  target_channel text, target_delivery_state text, delivery_availability jsonb,
  received_from timestamptz, received_through timestamptz, search_text text, at_page integer
)
returns setof public.contact_messages
language sql stable security invoker set search_path='' as $$
  select c.* from public.contact_messages c
  where (select public.is_portfolio_owner())
    and (inbox_status='all' or c.status=inbox_status)
    and (target_project is null or c.project_slug=target_project)
    and (target_kind is null or c.feedback_kind=target_kind)
    and (target_os is null or c.feedback_os=target_os)
    and (target_version is null or c.feedback_version=target_version)
    and (received_from is null or c.received_at>=received_from)
    and (received_through is null or c.received_at<received_through)
    and (search_text is null or strpos(lower(coalesce(c.feedback_subject,'')),lower(left(search_text,100)))>0
      or strpos(lower(c.body),lower(left(search_text,100)))>0)
    and ((target_channel is null and target_delivery_state is null) or exists (
      select 1 from public.project_feedback_delivery d where d.message_id=c.id
        and (target_channel is null or d.channel=target_channel)
        and (target_delivery_state is null or target_delivery_state=(
          case when d.state in ('pending','failed') and delivery_availability->>d.channel in ('disabled','not_configured','verification_required')
          then delivery_availability->>d.channel else d.state end
        ))
    ))
  order by c.received_at desc,c.id
  limit 31 offset (least(999,greatest(1,coalesce(at_page,1)))-1)*30;
$$;
revoke all on function public.filter_project_feedback_inbox(text,text,text,text,text,text,text,jsonb,timestamptz,timestamptz,text,integer) from public,anon;
grant execute on function public.filter_project_feedback_inbox(text,text,text,text,text,text,text,jsonb,timestamptz,timestamptz,text,integer) to authenticated;

commit;
