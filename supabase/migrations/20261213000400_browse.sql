-- Invoker rights preserve the authenticated caller's RLS view and column grants.
create function public.browse_workspace(scope_in jsonb,page_size int,sort_by text,cursor_in jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 bucket uuid:=(scope_in->>'bucketId')::uuid;
 folder uuid:=(scope_in->>'folderId')::uuid;
 trail jsonb:='[]';
 entries jsonb;
begin
 if page_size is null or page_size not between 1 and 100 or sort_by not in ('name','size','date') then raise exception 'INVALID_PAGE'; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and active) then raise exception 'FORBIDDEN'; end if;
 if bucket is not null and not exists(select 1 from public.buckets where id=bucket and state='ready') then return 'false'; end if;
 if folder is not null then
   with recursive ancestors as (
     select id,name,parent_id,1 as level from public.folders where bucket_id=bucket and id=folder
     union all select f.id,f.name,f.parent_id,a.level+1 from public.folders f join ancestors a on a.parent_id=f.id where f.bucket_id=bucket and a.level<10
   ) select jsonb_agg(jsonb_build_object('id',id,'name',name) order by level desc) into trail from ancestors;
   if trail is null then return 'false'; end if;
 end if;
 with items as (
 select 0 as category,b.id,b.name,b.created_at,coalesce(sum(f.size_bytes),0) as size,
 jsonb_build_object('id',b.id,'name',b.name,'description',b.description,'required',b.required,'state',b.state,
 'createdAt',b.created_at,'fileCount',count(f.id),'sizeBytes',coalesce(sum(f.size_bytes),0)) as item
 from public.buckets b left join public.files f on f.bucket_id=b.id and f.state='ready'
 where bucket is null and b.state='ready' group by b.id
 union all
 select 1,d.id,d.name,d.created_at,0,jsonb_build_object('id',d.id,'name',d.name,'bucketId',bucket,'parentId',d.parent_id,'createdAt',d.created_at)
 from public.folders d where d.bucket_id=bucket and d.parent_id is not distinct from folder
 union all
 select 2,o.id,o.name,o.updated_at,o.size_bytes,jsonb_build_object('id',o.id,'name',o.name,'bucketId',bucket,'folderId',o.folder_id,'createdAt',o.created_at,'updatedAt',o.updated_at,'sizeBytes',o.size_bytes,'mimeType',o.mime_type)
 from public.files o where o.bucket_id=bucket and o.folder_id is not distinct from folder and o.state='ready'
 ), ranked as (
 select item,jsonb_build_array(category,case sort_by when 'size' then to_jsonb(size) when 'date' then to_jsonb(extract(epoch from created_at)) else to_jsonb(lower(name)) end,id) as position from items
 ), page as (
 select * from ranked where position>cursor_in order by position limit page_size+1
 ) select coalesce(jsonb_agg(jsonb_build_object('item',item,'position',position) order by position),'[]') into entries from page;
 return jsonb_build_object('entries',entries,'breadcrumb',trail);
end $$;
revoke all on function public.browse_workspace from public,anon;
grant execute on function public.browse_workspace to authenticated;