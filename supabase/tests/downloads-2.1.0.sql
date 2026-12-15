\set ON_ERROR_STOP on
-- Isolated test Supabase only. All fixtures are rolled back.
begin;
insert into auth.users(id) values ('d0000000-0000-4000-8000-000000000001'),('d0000000-0000-4000-8000-000000000002');
insert into public.portfolio_owners(user_id) values ('d0000000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id,aal) values ('3a104580-2155-42b1-9b92-4231a0d1ea87','d0000000-0000-4000-8000-000000000001','aal2');
insert into public.media_assets(id,kind,object_path,mime,bytes,sha256,file_name)
values ('d0000000-0000-4000-8000-000000000003','document','acceptance/cv.pdf','application/pdf',250,repeat('a',64),'CV.pdf');
insert into public.cv_documents(id,title,locale,document_type,media_asset_id)
values ('d0000000-0000-4000-8000-000000000004','Acceptance CV','en','Developer','d0000000-0000-4000-8000-000000000003');
insert into public.projects(id,slug,project_type,publication_status)
values ('d0000000-0000-4000-8000-000000000005','acceptance-downloads','desktop','published');
insert into public.project_releases(id,project_id,version,released_on,publication_status)
values ('d0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000005','1.0','2026-11-23','draft');
insert into public.release_assets(id,release_id,os,architecture,format,bytes,sha256,url,external_verified)
values ('d0000000-0000-4000-8000-000000000007','d0000000-0000-4000-8000-000000000006','windows','x64','zip',250,repeat('a',64),'https://files.example.test/test.zip',true);

set local role anon;
do $$ begin
  if exists (select from public.cv_documents where title='Acceptance CV')
    or exists (select from public.media_assets where object_path='acceptance/cv.pdf')
    or exists (select from public.release_assets where id='d0000000-0000-4000-8000-000000000007')
  then raise exception 'Anonymous role can read a draft'; end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"d0000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
do $$ begin
  update public.cv_documents set publication_status='published' where title='Acceptance CV';
  if found then raise exception 'Non-owner modified a draft'; end if;
end $$;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
do $$ begin
  update public.cv_documents set publication_status='published' where title='Acceptance CV';
  if found then raise exception 'Owner with AAL1 modified a draft'; end if;
end $$;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$ begin
  -- An AAL2 owner still cannot link a document with incomplete metadata.
  insert into public.media_assets(id,kind,object_path,mime,bytes)
    values ('d0000000-0000-4000-8000-000000000008','document','acceptance/incomplete.pdf','application/pdf',250);
  begin
    update public.cv_documents set media_asset_id='d0000000-0000-4000-8000-000000000008' where title='Acceptance CV';
    raise exception 'CV accepted incomplete media';
  exception when insufficient_privilege then
    null;
  end;
  update public.cv_documents set publication_status='published',is_default=true where title='Acceptance CV';
  if not found then raise exception 'Owner with AAL2 could not publish'; end if;
  update public.project_releases set publication_status='published' where id='d0000000-0000-4000-8000-000000000006';
  if not found then raise exception 'Owner with AAL2 could not publish release'; end if;
end $$;
reset role;

set local role anon;
do $$ begin
  if not exists (select from public.cv_documents where title='Acceptance CV')
    or not exists (select from public.media_assets where object_path='acceptance/cv.pdf')
    or not exists (select from public.release_assets where id='d0000000-0000-4000-8000-000000000007')
  then raise exception 'Published file or metadata is unavailable'; end if;
end $$;
reset role;

set local role authenticated;
update public.cv_documents set publication_status='draft',is_default=false where title='Acceptance CV';
update public.release_assets set publication_status='draft' where id='d0000000-0000-4000-8000-000000000007';
reset role;
set local role anon;
do $$ begin
  if exists (select from public.cv_documents where title='Acceptance CV')
    or exists (select from public.media_assets where object_path='acceptance/cv.pdf')
    or exists (select from public.release_assets where id='d0000000-0000-4000-8000-000000000007')
  then raise exception 'File remains readable after removal from publication'; end if;
end $$;
reset role;
rollback;
