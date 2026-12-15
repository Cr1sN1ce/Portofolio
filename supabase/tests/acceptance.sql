\set ON_ERROR_STOP on
-- Run against an isolated test instance with its privileged PostgreSQL connection.
begin;

insert into auth.users(id) values
  ('c4ca4238-a0b9-4382-8dcc-509a6f75849b'),
  ('c81e728d-9d4c-4f63-af06-7f89cc14862c');
insert into public.portfolio_owners(user_id) values ('c4ca4238-a0b9-4382-8dcc-509a6f75849b');
insert into auth.sessions(id,user_id,aal) values ('3a104580-2155-42b1-9b92-4231a0d1ea87','c4ca4238-a0b9-4382-8dcc-509a6f75849b','aal2');
insert into public.projects(id,slug,project_type,publication_status) values
  ('eccbc87e-4b5c-42f8-8ad5-7e3425f31577','acceptance-draft','desktop','draft'),
  ('a87ff679-a2f3-471d-9181-a67b7542122c','acceptance-published','desktop','published');
insert into public.project_translations(project_id,locale,title,summary,description)
values ('eccbc87e-4b5c-42f8-8ad5-7e3425f31577','ro','Test draft','Test draft','Temporary RLS fixture');
insert into public.media_assets(id,kind,object_path) values ('e4da3b7f-bbce-4345-9777-2b0674a318d5','image','acceptance/asset.jpg');
insert into public.project_media(project_id,asset_id)
values ('eccbc87e-4b5c-42f8-8ad5-7e3425f31577','e4da3b7f-bbce-4345-9777-2b0674a318d5');

set local role anon;
do $$
begin
  if not exists (select from public.projects where slug='acceptance-published') then
    raise exception 'Anonymous should read published fixtures';
  end if;
  if exists (select from public.projects where slug='acceptance-draft')
     or exists (select from public.project_translations where title='Test draft')
     or exists (select from public.media_assets where object_path='acceptance/asset.jpg') then
    raise exception 'Draft exposed';
  end if;
  if has_table_privilege(current_user,'public.portfolio_uploads','SELECT')
     or has_table_privilege(current_user,'public.contact_messages','SELECT') then
    raise exception 'Private records are readable';
  end if;
  if not public.submit_portfolio_contact('Test visitor','acceptance-portfolio@example.test','Message saved to a test database.') then
    raise exception 'Valid contact rejected';
  end if;
  if public.submit_portfolio_contact('Test visitor','invalid','Message in a test database.') then
    raise exception 'Invalid contact accepted';
  end if;
end;
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c81e728d-9d4c-4f63-af06-7f89cc14862c","role":"authenticated","aal":"aal2"}',true);
do $$
begin
  if public.is_portfolio_owner() or public.allow_portfolio_mutation() then
    raise exception 'Authenticated non-owner accepted';
  end if;
  update public.projects set featured=true where slug='acceptance-published';
  if found then raise exception 'Non-owner modified a project'; end if;
end;
$$;

select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c4ca4238-a0b9-4382-8dcc-509a6f75849b","role":"authenticated","aal":"aal1"}',true);
do $$
begin
  if public.is_portfolio_owner() or public.allow_portfolio_mutation()
     or exists(select from public.projects where slug='acceptance-draft') then
    raise exception 'Owner without MFA received privileged access';
  end if;
end;
$$;

select set_config('request.jwt.claims','{"session_id":"3a104580-2155-42b1-9b92-4231a0d1ea87","sub":"c4ca4238-a0b9-4382-8dcc-509a6f75849b","role":"authenticated","aal":"aal2"}',true);
do $$
begin
  if not public.is_portfolio_owner() or not public.allow_portfolio_mutation() then
    raise exception 'Owner with MFA denied';
  end if;
  update public.projects set publication_status='published' where slug='acceptance-draft';
  if not found then raise exception 'Owner cannot publish'; end if;
  update public.contact_messages set status='archived' where email='acceptance-portfolio@example.test' and status='new';
  if not found then raise exception 'Saved contact missing'; end if;
  delete from public.contact_messages where email='acceptance-portfolio@example.test' and status='archived';
  if not found then raise exception 'Owner cannot delete archived fixture'; end if;
end;
$$;

reset role;
set local role anon;
do $$
begin
  if not exists (select from public.projects where slug='acceptance-draft')
     or not exists (select from public.media_assets where object_path='acceptance/asset.jpg') then
    raise exception 'Publication did not expose intended data';
  end if;
end;
$$;
reset role;
rollback;
