\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('c4ca4238-a0b9-4382-8dcc-509a6f75849b'),('c81e728d-9d4c-4f63-af06-7f89cc14862c');
insert into public.portfolio_owners(user_id) values ('c4ca4238-a0b9-4382-8dcc-509a6f75849b');
insert into auth.sessions(id,user_id,aal) values ('3a104580-2155-42b1-9b92-4231a0d1ea87','c4ca4238-a0b9-4382-8dcc-509a6f75849b','aal2');
insert into public.projects(id,slug,project_type,publication_status) values ('eccbc87e-4b5c-42f8-8ad5-7e3425f31577','studio-check','desktop','published');
insert into public.studio_posts(project_id,title,body,status) values('eccbc87e-4b5c-42f8-8ad5-7e3425f31577','studio-invisible','test','draft');
insert into public.studio_links values (23,'website','QA hidden','https://example.org',array['home'],false);
set local role anon;
do $$ begin
 if exists(select 1 from public.studio_links where label='QA hidden') or has_table_privilege(current_user,'public.studio_alerts','select') or exists(select 1 from public.studio_posts where title='studio-invisible') or has_function_privilege(current_user,'public.count_studio_event(text,uuid)','execute') or has_table_privilege(current_user,'public.studio_versions','select') then raise exception 'anon';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c81e728d-9d4c-4f63-af06-7f89cc14862c","role":"authenticated","aal":"aal2"}',true);
do $$begin if public.studio_stats() is not null or exists(select 1 from public.studio_posts where title='studio-invisible') then raise exception 'non-owner';end if;end $$;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c4ca4238-a0b9-4382-8dcc-509a6f75849b","role":"authenticated","aal":"aal1"}',true);
do $$ begin if public.studio_stats() is not null or exists(select 1 from public.studio_posts where title='studio-invisible') then raise exception 'aal1';end if;end $$;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c4ca4238-a0b9-4382-8dcc-509a6f75849b","role":"authenticated","aal":"aal2"}',true);
do $$ declare rid uuid;begin
 if public.studio_stats() is null then raise exception 'aal2';end if;
 update public.projects set position=3 where slug='studio-check';
 perform public.replace_studio_links('[{"position":0,"platform":"website","label":"QA","url":"https://example.org","places":["home"],"visible":true}]'::jsonb);
 if not exists(select 1 from public.studio_links where label='QA') then raise exception 'links';end if;
 if not exists(select 1 from public.studio_versions where content->>'slug'='studio-check') then raise exception 'snapshot';end if;
 rid:=public.save_studio_release('{"project_id":"eccbc87e-4b5c-42f8-8ad5-7e3425f31577","title":"Local","version":"2.1.0","released_on":"2026-12-01","channel":"rc","notes":"test","publication_status":"published","assets":[],"recommended":true}'::jsonb);
 if not exists(select 1 from public.project_releases where id=rid and recommended and channel='rc' and title='Local') then raise exception 'release';end if;
 insert into public.studio_delivery(release_id,channel,status) values(rid,'@test_channel','pending');
 update public.studio_delivery set status='unknown' where release_id=rid;
 if not exists(select 1 from public.studio_alerts where entity=rid and topic='telegram') then raise exception 'alert';end if;
 update public.studio_alerts set seen=true where entity=rid;
 begin
 insert into public.studio_delivery(release_id,channel,status) values(rid,'@test_channel','pending');
 raise exception 'duplicate';
 exception when unique_violation then null; end;
end $$;
reset role;
do $$begin
 for i in 1..75 loop perform public.count_studio_event('view','eccbc87e-4b5c-42f8-8ad5-7e3425f31577');end loop;
 if (select hits from public.studio_counts where subject='eccbc87e-4b5c-42f8-8ad5-7e3425f31577' and kind='view') is distinct from 60 then raise exception 'shared limit';end if;
 update auth.sessions set not_after=now()-interval '1 minute' where id='3a104580-2155-42b1-9b92-4231a0d1ea87';
 if public.is_portfolio_owner() then raise exception 'expired';end if;
 delete from auth.sessions where id='3a104580-2155-42b1-9b92-4231a0d1ea87';
 if public.is_portfolio_owner() then raise exception 'revoked';end if;
end $$;
rollback;
