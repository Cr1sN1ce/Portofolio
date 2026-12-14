begin;

-- Keep the media lookup in a separate, non-inlined statement. The SELECT
-- applies media RLS, including the public policy that reads cv_documents.
create function public.valid_cv_media(candidate uuid)
returns boolean language plpgsql stable security invoker set search_path = ''
as $$
begin
  return exists (
    select 1 from public.media_assets m
    where m.id = candidate and m.kind = 'document'
      and m.object_path is not null and m.file_name is not null
      and m.mime in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      and m.bytes between 1 and 15000000 and m.sha256 is not null
  );
end;
$$;
revoke all on function public.valid_cv_media(uuid) from public, anon;
grant execute on function public.valid_cv_media(uuid) to authenticated;

alter policy cv_owner on public.cv_documents
  with check ((select public.is_portfolio_owner()) and public.valid_cv_media(media_asset_id));

commit;
