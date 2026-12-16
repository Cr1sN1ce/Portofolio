\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('8a209680-a1b2-4a20-8e5b-dd9247d909d5');
insert into public.portfolio_owners(user_id) values ('8a209680-a1b2-4a20-8e5b-dd9247d909d5');
insert into auth.sessions(id,user_id,aal) values ('3d540542-6fd3-441f-a426-c0fe174360db','8a209680-a1b2-4a20-8e5b-dd9247d909d5','aal2');
insert into public.projects(id,slug,project_type,publication_status) values
 ('f705224f-0f45-412a-92a9-ad022df590ef','feedback-check','desktop','published'),
 ('a9340d81-fee3-4770-9ae2-eb8f1e4e6a1d','feedback-hidden','desktop','draft');
insert into public.project_translations(project_id,locale,title,summary,description,localized) values
 ('f705224f-0f45-412a-92a9-ad022df590ef','en','Test','Test','Test','{"feedbackEnabled":true}'),
 ('a9340d81-fee3-4770-9ae2-eb8f1e4e6a1d','en','Hidden','Test','Test','{"feedbackEnabled":true}');
set local role anon;
do $$ begin
  if has_function_privilege(current_user,'public.submit_project_feedback(text,text,text,text,text,text,uuid,text)','execute')
    or has_table_privilege(current_user,'public.project_feedback_delivery','select')
    then raise exception 'unexpected public privileges'; end if;
end $$;
reset role;
set local role service_role;
do $$ declare
 id uuid:='87027cdf-a23a-4b03-be7d-34e2fc3efc89';
 bucket text := repeat('a',64);
begin
 if public.submit_project_feedback('feedback-hidden','idea','','','New feature','The project is still a draft.',id,bucket) then raise exception 'draft accepted'; end if;
 if not public.submit_project_feedback('feedback-check','idea','','','New feature','This feature would be valuable.',id,bucket) then raise exception 'anonymous rejected'; end if;
 if not public.submit_project_feedback('feedback-check','idea','','','New feature','This feature would be valuable.',id,bucket) then raise exception 'retry not idempotent'; end if;
 if public.submit_project_feedback('feedback-check','idea','','','Different feature','This feature would be valuable.',id,bucket) then raise exception 'different payload reused id'; end if;
 if (select count(*) from public.claim_project_feedback('telegram')) <> 1 then raise exception 'telegram claim'; end if;
 if (select count(*) from public.claim_project_feedback('telegram')) <> 0 then raise exception 'duplicate telegram claim'; end if;
 if (select count(*) from public.claim_project_feedback('email')) <> 1 then raise exception 'email claim'; end if;
 for i in 1..2 loop
  if not public.submit_project_feedback('feedback-check','general','','','Good feature','The feature works nicely.',gen_random_uuid(),bucket) then raise exception 'early rate limit'; end if;
 end loop;
 if public.submit_project_feedback('feedback-check','general','','','Good feature','The feature works nicely.',gen_random_uuid(),bucket) then raise exception 'rate limit bypassed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"session_id":"3d540542-6fd3-441f-a426-c0fe174360db","sub":"8a209680-a1b2-4a20-8e5b-dd9247d909d5","role":"authenticated","aal":"aal1"}',true);
do $$ begin
 if exists(select 1 from public.project_feedback_delivery) or exists(select 1 from public.contact_messages where project_slug='feedback-check')
 then raise exception 'low assurance can see feedback'; end if;
end $$;
select set_config('request.jwt.claims','{"session_id":"3d540542-6fd3-441f-a426-c0fe174360db","sub":"8a209680-a1b2-4a20-8e5b-dd9247d909d5","role":"authenticated","aal":"aal2"}',true);
do $$ begin
 if (select count(*) from public.project_feedback_delivery) <> 6 or
 (select count(*) from public.contact_messages where project_slug='feedback-check') <> 3 then raise exception 'owner inbox'; end if;
end $$;
rollback;
