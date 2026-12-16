begin;

alter table public.contact_messages
  alter column name drop not null,
  alter column email drop not null,
  add column feedback_subject text check (length(feedback_subject) between 3 and 120),
  add column project_slug text check (project_slug is null or project_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add column feedback_kind text check (feedback_kind in ('bug','idea','general','installation','compatibility','other')),
  add column feedback_key uuid unique;

create table public.project_feedback_delivery (
  message_id uuid not null references public.contact_messages(id) on delete cascade,
  channel text not null check (channel in ('telegram','email')),
  state text not null default 'pending' check (state in ('pending','sending','sent','failed','unknown')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (message_id, channel)
);
create index project_feedback_ready on public.project_feedback_delivery (channel,next_attempt_at)
  where state in ('pending','failed');
alter table public.project_feedback_delivery enable row level security;
revoke all on public.project_feedback_delivery from public, anon, authenticated;
grant select on public.project_feedback_delivery to authenticated;
grant select, update on public.project_feedback_delivery to service_role;
create policy feedback_owner_read on public.project_feedback_delivery for select to authenticated
  using ((select public.is_portfolio_owner()));

create function public.submit_project_feedback(
  project text, kind text, sender_name text, sender_email text,
  message_subject text, message text, request_key uuid, request_bucket text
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
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_key::text,0));
  if exists(select 1 from public.contact_messages c where c.feedback_key=request_key
    and c.project_slug=project and c.email is not distinct from sender_email and c.name is not distinct from sender_name and c.feedback_subject=message_subject and c.body=message and c.feedback_kind=kind)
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
  insert into public.contact_messages (name,email,body,project_slug,feedback_kind,feedback_key,feedback_subject)
    values (sender_name,sender_email,message,project,kind,request_key,message_subject) returning id into new_id;
  insert into public.project_feedback_delivery(message_id,channel) values (new_id,'telegram'),(new_id,'email');
  return true;
end;
$$;
revoke all on function public.submit_project_feedback(text,text,text,text,text,text,uuid,text) from public, anon, authenticated;
grant execute on function public.submit_project_feedback(text,text,text,text,text,text,uuid,text) to service_role;

create function public.claim_project_feedback(target_channel text)
returns table(message_id uuid, attempts integer, project_slug text, feedback_kind text, subject text, body text)
language sql security definer set search_path='' as $$
  with expired as (
    update public.project_feedback_delivery d set state='unknown',updated_at=now()
      where d.state='sending' and d.channel=target_channel and d.updated_at<now()-interval '5 minutes'
    returning d.message_id
  ), selected as (
    select d.message_id,d.channel from public.project_feedback_delivery d
    where d.channel=target_channel and d.state in ('pending','failed') and d.attempts<5 and d.next_attempt_at<=now()
    order by d.next_attempt_at,d.message_id for update skip locked limit 8
  ), claimed as (
    update public.project_feedback_delivery d set state='sending',attempts=d.attempts+1,updated_at=now()
    from selected s where s.message_id=d.message_id and s.channel=d.channel
    returning d.message_id,d.attempts
  )
  select d.message_id,d.attempts,c.project_slug,c.feedback_kind,c.feedback_subject,c.body
    from claimed d join public.contact_messages c on c.id=d.message_id;
$$;
revoke all on function public.claim_project_feedback(text) from public, anon, authenticated;
grant execute on function public.claim_project_feedback(text) to service_role;
commit;
