-- Request and response snapshots keep retries stable even after a resource is gone.
alter table public.operations add column payload jsonb, add column reply jsonb;
alter table public.buckets add column external_id text unique;

create function public.manage_entry(actor uuid, action_name text, payload_in jsonb, idem uuid, rid uuid)
returns public.operations language plpgsql set search_path='' as $$
declare
 op public.operations;
 b public.buckets;
 f public.folders;
 target uuid:=(payload_in->>'id')::uuid;
 parent uuid:=(payload_in->>'parentId')::uuid;
 label text:=payload_in->>'name';
 object_type text;
 result jsonb;
begin
 perform private.lock_workspace(actor);
 if action_name not in ('create_folder','delete_folder','create_bucket','delete_bucket') or payload_in is null then raise exception 'INVALID_ACTION'; end if;
 select * into op from public.operations where actor_id=actor and kind=action_name and idempotency_key=idem for update;
 if found then
   if op.payload is distinct from payload_in then raise exception 'STATE_CONFLICT'; end if;
   return op;
 end if;
 if action_name='create_bucket' then
   if (select count(*) from public.buckets)>=20 then raise exception 'BUCKET_LIMIT'; end if;
   insert into public.buckets(name,provider_name,description,required,created_by)
   values(label,label,coalesce(payload_in->>'description',''),label in ('bucket-akademik','bucket-dosen','bucket-materi','bucket-administrasi','bucket-arsip'),actor)
   returning * into b;
   target:=b.id;
 elsif action_name='delete_bucket' then
   select * into b from public.buckets where id=target and state='ready' for update;
   if not found then raise exception 'NOT_FOUND'; end if;
   if b.required then raise exception 'PROTECTED_BUCKET'; end if;
   if b.name is distinct from payload_in->>'confirmation' or b.external_id is null then raise exception 'STATE_CONFLICT'; end if;
   if exists(select 1 from public.folders where bucket_id=target)
     or exists(select 1 from public.files where bucket_id=target)
     or exists(select 1 from public.upload_sessions where bucket_id=target and state not in ('completed','expired','aborted'))
     or exists(select 1 from public.operations where cleanup_bytes>0 and state<>'done')
   then raise exception 'BUCKET_NOT_EMPTY'; end if;
   update public.buckets set state='deleting',updated_at=now() where id=target;
 elsif action_name='create_folder' then
   perform 1 from public.buckets where id=target and state='ready' for update;
   if not found then raise exception 'NOT_FOUND'; end if;
   if parent is not null and not exists(select 1 from public.folders where id=parent and bucket_id=target) then raise exception 'NOT_FOUND'; end if;
   insert into public.folders(bucket_id,parent_id,name,created_by) values(target,parent,label,actor) returning * into f;
   target:=f.id;
   result:=jsonb_build_object('id',target,'parentId',parent,'name',f.name,'bucketId',f.bucket_id,'createdAt',f.created_at);
 else
   select x.* into f from public.folders x join public.buckets y on y.id=x.bucket_id where x.id=target and y.state='ready' for update of x;
   if not found then raise exception 'NOT_FOUND'; end if;
   if f.name is distinct from payload_in->>'confirmation' then raise exception 'STATE_CONFLICT'; end if;
   if exists(select 1 from public.folders where parent_id=target)
     or exists(select 1 from public.files where folder_id=target)
     or exists(select 1 from public.upload_sessions where folder_id=target and state not in ('completed','expired','aborted'))
   then raise exception 'FOLDER_NOT_EMPTY'; end if;
   delete from public.folders where id=target;
   result:='{}';
 end if;
 object_type:=split_part(action_name,'_',2);
 insert into public.operations(actor_id,kind,target_id,idempotency_key,payload,state,reply)
 values(actor,action_name,target,idem,payload_in,case when result is null then 'pending' else 'done' end,result) returning * into op;
 update public.workspace_quota set revision=revision+1 where id=1;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id)
 values(actor,action_name,object_type,target,case when result is null then 'pending' else 'success' end,rid);
 return op;
end $$;

-- The service claims a short lease before calling B2. Late responses cannot overwrite a newer claim.
create function public.claim_bucket(actor uuid,operation uuid)
returns public.operations language plpgsql set search_path='' as $$
declare op public.operations;
begin
 perform private.lock_workspace(actor);
 update public.operations set attempts=attempts+1,updated_at=now()
 where id=operation and actor_id=actor and kind in ('create_bucket','delete_bucket') and state='pending'
 and (attempts=0 or updated_at<now()-interval '90 seconds') returning * into op;
 if not found then raise exception 'BUSY'; end if;
 return op;
end $$;

create function public.settle_bucket(actor uuid,operation uuid,attempt int,remote_id text,issue text,rid uuid)
returns public.operations language plpgsql set search_path='' as $$
declare op public.operations; b public.buckets; result jsonb:='{}';
begin
 perform private.lock_workspace(actor);
 select * into op from public.operations where id=operation and actor_id=actor and kind in ('create_bucket','delete_bucket') for update;
 if not found or attempt<>op.attempts or op.state<>'pending' then raise exception 'STATE_CONFLICT'; end if;
 select * into strict b from public.buckets where id=op.target_id for update;
 if op.kind='create_bucket' and b.state='pending' then
   if issue='NAME_CONFLICT' then
     delete from public.buckets where id=b.id;
   elsif issue='' and length(remote_id)>0 then
     update public.buckets set state='ready',external_id=remote_id,updated_at=now() where id=b.id;
     result:=jsonb_build_object('id',b.id,'name',b.name,'description',b.description,'required',b.required,'state','ready','createdAt',b.created_at,'fileCount',0,'sizeBytes',0);
   else raise exception 'STATE_CONFLICT'; end if;
 elsif op.kind='delete_bucket' and b.state='deleting' and not b.required and b.external_id=remote_id then
   if issue='BUCKET_NOT_EMPTY' then
     update public.buckets set state='ready',updated_at=now() where id=b.id;
   elsif issue='' then
     delete from public.buckets where id=b.id;
   else raise exception 'STATE_CONFLICT'; end if;
 else raise exception 'STATE_CONFLICT'; end if;
 update public.operations set reply=result,state=case when issue='' then 'done' else 'error' end,
 last_error_code=nullif(issue,''),updated_at=now() where id=operation returning * into op;
 update public.workspace_quota set revision=revision+1 where id=1;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id)
 values(actor,op.kind,'bucket',b.id,case when issue='' then 'success' else 'error' end,rid);
 return op;
end $$;
revoke all on function public.manage_entry,public.claim_bucket,public.settle_bucket from public,anon,authenticated;
grant execute on function public.manage_entry,public.claim_bucket,public.settle_bucket to service_role;