-- Literal, case-insensitive filename search. Invoker rights keep the caller's RLS view and column grants.
-- strpos avoids LIKE pattern semantics, so %, _ and backslashes in the term match themselves.
create function public.search_files(term text,scope_in jsonb,page_size int,cursor_in jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 needle text:=lower(btrim(coalesce(term,'')));
 bucket_in uuid:=(scope_in->>'bucketId')::uuid;
 entries jsonb;
begin
 if page_size is null or page_size not between 1 and 100 or length(needle) not between 1 and 128
   or jsonb_typeof(cursor_in) is distinct from 'array' then raise exception 'INVALID_PAGE'; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and active) then raise exception 'FORBIDDEN'; end if;
 if bucket_in is not null and not exists(select 1 from public.buckets where id=bucket_in and state='ready') then return 'false'; end if;
 with matches as (
   select o.id,o.bucket_id,o.folder_id,o.name,o.size_bytes,o.mime_type,o.created_at,o.updated_at,
     jsonb_build_array(lower(o.name),o.id) as position
   from public.files o join public.buckets b on b.id=o.bucket_id and b.state='ready'
   where o.state='ready' and (bucket_in is null or o.bucket_id=bucket_in) and strpos(lower(o.name),needle)>0
 ), page as (
   select * from matches where position>cursor_in order by position limit page_size+1
 )
 select coalesce(jsonb_agg(jsonb_build_object('position',p.position,'item',jsonb_build_object(
   'id',p.id,'name',p.name,'bucketId',p.bucket_id,'folderId',p.folder_id,'sizeBytes',p.size_bytes,
   'mimeType',p.mime_type,'createdAt',p.created_at,'updatedAt',p.updated_at,
   'location',jsonb_build_object('bucketName',b.name,'path',coalesce(trail.path,'[]'::jsonb))))
   order by p.position),'[]') into entries
 from page p join public.buckets b on b.id=p.bucket_id
 left join lateral (
   with recursive ancestors as (
     select f.id,f.name,f.parent_id,1 as level from public.folders f where f.id=p.folder_id and f.bucket_id=p.bucket_id
     union all select f.id,f.name,f.parent_id,a.level+1 from public.folders f join ancestors a on a.parent_id=f.id
       where f.bucket_id=p.bucket_id and a.level<10
   ) select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name) order by a.level desc) as path from ancestors a
 ) trail on true;
 return jsonb_build_object('entries',entries);
end $$;
revoke all on function public.search_files from public,anon;
grant execute on function public.search_files to authenticated;
