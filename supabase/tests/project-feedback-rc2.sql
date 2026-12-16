\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('8a209680-a1b2-4a20-8e5b-dd9247d909d5');
insert into public.portfolio_owners(user_id) values ('8a209680-a1b2-4a20-8e5b-dd9247d909d5');
insert into auth.sessions(id,user_id,aal) values ('3d540542-6fd3-441f-a426-c0fe174360db','8a209680-a1b2-4a20-8e5b-dd9247d909d5','aal2');
insert into public.projects(id,slug,project_type,publication_status) values
  ('f705224f-0f45-412a-92a9-ad022df590ef','feedback-rc2','desktop','published');
insert into public.project_translations(project_id,locale,title,summary,description,localized) values
  ('f705224f-0f45-412a-92a9-ad022df590ef','en','Example','Example','Example','{"feedbackEnabled":true}');
insert into public.project_releases(project_id,version,released_on,publication_status,archived) values
  ('f705224f-0f45-412a-92a9-ad022df590ef','3.2.0',current_date,'published',false),
  ('f705224f-0f45-412a-92a9-ad022df590ef','3.3.0',current_date,'draft',false),
  ('f705224f-0f45-412a-92a9-ad022df590ef','3.1.0',current_date,'draft',true);

set local role anon;
do $$ begin
  if has_function_privilege(current_user,'public.filter_project_feedback_inbox(text,text,text,text,text,text,text,jsonb,timestamptz,timestamptz,text,integer)','execute')
    or has_table_privilege(current_user,'public.project_feedback_recipients','select')
  then raise exception 'anonymous has recipient or inbox privilege'; end if;
end $$;

reset role;
do $$ declare
  req uuid:='87027cdf-a23a-4b03-be7d-34e2fc3efc89';
  second_req uuid:='87027cdf-a23a-4b03-be7d-34e2fc3efc90';
  message_id uuid;
  second_message uuid;
  bucket text:=repeat('a',64);
  f text:=repeat('b',64);
  changed text:=repeat('c',64);
  proof text:=repeat('d',64);
  wrong text:=repeat('e',64);
begin
  if not public.submit_project_feedback_v2('feedback-rc2','bug','','','Linux window','The window is not visible.',req,bucket,'3.2.0','linux')
    or not public.submit_project_feedback_v2('feedback-rc2','bug','','','Linux window','The window is not visible.',req,bucket,'3.2.0','linux')
    or not public.submit_project_feedback_v2('feedback-rc2','idea','','','Other item','An example unrelated message.',second_req,bucket,null,'windows')
    or public.submit_project_feedback_v2('feedback-rc2','bug','','','Linux window','The window is not visible.',req,bucket,'3.2.0','macos')
    or public.submit_project_feedback_v2('feedback-rc2','bug','','','Draft version','The window is not visible.',gen_random_uuid(),bucket,'3.3.0','linux')
    or public.submit_project_feedback_v2('feedback-rc2','bug','','','Archived version','The window is not visible.',gen_random_uuid(),bucket,'3.1.0','linux')
    or public.submit_project_feedback_v2('feedback-rc2','bug','','','Invalid platform','The window is not visible.',gen_random_uuid(),bucket,'3.2.0','nonsense')
  then raise exception 'published metadata or idempotency validation failed'; end if;
  select c.id into message_id from public.contact_messages c where c.feedback_key=req;
  select c.id into second_message from public.contact_messages c where c.feedback_key=second_req;
  if (select count(*) from public.claim_project_feedback_v2('telegram',f,message_id))<>0
    or not public.request_project_feedback_recipient('telegram',f,proof)
    or public.request_project_feedback_recipient('telegram',f,proof)
    or public.verify_project_feedback_recipient('telegram',f,wrong)
    or public.verify_project_feedback_recipient('telegram',changed,proof)
    or not public.verify_project_feedback_recipient('telegram',f,proof)
    or public.verify_project_feedback_recipient('telegram',f,proof)
  then raise exception 'recipient challenge or replay handling failed'; end if;
  if (select count(*) from public.claim_project_feedback_v2('email',f,message_id))<>0
    or (select count(*) from public.claim_project_feedback_v2('telegram',changed,message_id))<>0
    or (select count(*) from public.claim_project_feedback_v2('telegram',f,message_id) j where j.app_version='3.2.0' and j.app_os='linux' and j.attempts=1)<>1
    or (select count(*) from public.claim_project_feedback_v2('telegram',f,message_id))<>0
    or (select count(*) from public.claim_project_feedback_v2('telegram',f,second_message))<>1
  then raise exception 'fingerprint, independent channels, or targeted claims failed'; end if;
  if not public.request_project_feedback_recipient('email',f,proof) then raise exception 'email proof setup'; end if;
  for i in 1..5 loop
    if public.verify_project_feedback_recipient('email',f,wrong) then raise exception 'wrong proof accepted'; end if;
  end loop;
  if public.verify_project_feedback_recipient('email',f,proof) then raise exception 'proof tries not capped'; end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"session_id":"3d540542-6fd3-441f-a426-c0fe174360db","sub":"8a209680-a1b2-4a20-8e5b-dd9247d909d5","role":"authenticated","aal":"aal1"}',true);
do $$ begin
  if exists(select 1 from public.filter_project_feedback_inbox('all',null,null,null,null,null,null,'{}',null,null,null,1))
    or has_table_privilege(current_user,'public.project_feedback_recipients','select')
    or has_function_privilege(current_user,'public.verify_project_feedback_recipient(text,text,text)','execute')
  then raise exception 'AAL1 or direct recipient access was not rejected'; end if;
end $$;
select set_config('request.jwt.claims','{"session_id":"3d540542-6fd3-441f-a426-c0fe174360db","sub":"8a209680-a1b2-4a20-8e5b-dd9247d909d5","role":"authenticated","aal":"aal2"}',true);
do $$ begin
  if (select count(*) from public.filter_project_feedback_inbox('new','feedback-rc2','bug','linux','3.2.0','email','not_configured','{"email":"not_configured"}',now()-interval '1 hour',now()+interval '1 hour','WINDOW',1))<>1
    or (select count(*) from public.filter_project_feedback_inbox('new','feedback-rc2',null,null,null,'telegram','sending','{"telegram":"disabled"}',null,null,null,1))<>2
    or (select count(*) from public.filter_project_feedback_inbox('read','feedback-rc2',null,null,null,null,null,'{}',null,null,null,1))<>0
  then raise exception 'inbox filtering did not match scoped/effective states'; end if;
end $$;
rollback;
