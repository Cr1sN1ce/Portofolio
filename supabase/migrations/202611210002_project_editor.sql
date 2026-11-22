begin;
create function public.save_portfolio_project(payload jsonb, target uuid default null, expected timestamptz default null)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  project uuid;
  item jsonb;
  tech text;
  technology uuid;
  position_index integer := 0;
  category uuid;
begin
  if not public.is_portfolio_owner() then raise insufficient_privilege; end if;
  if target is null then
    insert into public.projects(slug, project_type)
    values(payload->>'slug', payload->>'project_type') returning id into project;
  else
    select id into project from public.projects where id = target and updated_at = expected for update;
    if project is null then raise exception 'Concurrent edit or missing project'; end if;
  end if;

  if jsonb_array_length(payload->'translations') = 0 then raise exception 'Translation required'; end if;
  if jsonb_array_length(payload->'categories') = 0 then raise exception 'Category required'; end if;

  update public.projects set
    slug = payload->>'slug', project_type = payload->>'project_type', lifecycle = payload->>'lifecycle',
    year = (payload->>'year')::integer, open_source = (payload->>'open_source')::boolean,
    featured = (payload->>'featured')::boolean, position = (payload->>'position')::integer,
    publication_status = payload->>'publication_status',
    published_at = case when payload->>'publication_status' = 'published' then coalesce(published_at, now()) else null end,
    updated_at = clock_timestamp()
  where id = project;

  delete from public.project_translations where project_id = project;
  insert into public.project_translations(project_id,locale,title,summary,description,features,specifications)
  select project,t.locale,t.title,t.summary,t.description,
    array(select jsonb_array_elements_text(coalesce(t.features,'[]'))),coalesce(t.specifications,'{}')
  from jsonb_to_recordset(payload->'translations') as t(locale text,title text,summary text,description text,features jsonb,specifications jsonb);

  delete from public.project_categories where project_id = project;
  for category in select value::uuid from jsonb_array_elements_text(payload->'categories')
  loop
    insert into public.project_categories values(project, category);
  end loop;

  delete from public.project_technologies where project_id = project;
  for tech in select value from jsonb_array_elements_text(payload->'technologies')
  loop
    insert into public.technologies(name) values(tech) on conflict(name) do update set name = excluded.name returning id into technology;
    insert into public.project_technologies values(project, technology, position_index);
    position_index := position_index + 1;
  end loop;

  delete from public.project_links where project_id = project;
  position_index := 0;
  for item in select value from jsonb_array_elements(payload->'links')
  loop
    insert into public.project_links(project_id,kind,label,url,position)
    values(project,item->>'kind',item->>'label',item->>'url',position_index);
    position_index := position_index + 1;
  end loop;

  delete from public.project_media where project_id = project;
  position_index := 0;
  for item in select value from jsonb_array_elements(payload->'media')
  loop
    insert into public.project_media(project_id,asset_id,position,cover)
    select project, id, position_index, coalesce((item->>'cover')::boolean,false)
    from public.media_assets where id = (item->>'id')::uuid and kind in ('image','video') and (kind = 'image' or not coalesce((item->>'cover')::boolean,false));
    if not found then raise exception 'Invalid project asset'; end if;
    position_index := position_index + 1;
  end loop;
  return project;
end;
$$;
revoke all on function public.save_portfolio_project(jsonb,uuid,timestamptz) from public;
grant execute on function public.save_portfolio_project(jsonb,uuid,timestamptz) to authenticated;
commit;
