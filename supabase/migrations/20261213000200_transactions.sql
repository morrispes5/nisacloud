-- All service mutations acquire the singleton first, then session and target locks.
create function private.lock_workspace(actor uuid) returns void language plpgsql set search_path='' as $$
begin
 perform 1 from public.profiles where id=actor and active and role='admin' for share;
 if not found then raise exception 'FORBIDDEN'; end if;
 perform 1 from public.workspace_quota where id=1 for update;
 if not found then raise exception 'QUOTA_UNAVAILABLE'; end if;
end $$;
grant usage on schema private to service_role;
revoke all on function private.lock_workspace from public,anon,authenticated;
grant execute on function private.lock_workspace to service_role;

create function public.reserve_upload(actor uuid,bucket uuid,folder uuid,filename text,bytes bigint,mime text,idem uuid,overwrite_id uuid default null)
returns public.upload_sessions language plpgsql set search_path='' as $$
declare
 s public.upload_sessions;
 target public.files;
 sid uuid:=gen_random_uuid();
 clean_name public.entry_name:=normalize(btrim(filename),NFC);
 ext text:=lower(substring(clean_name from '[.]([A-Za-z]+)$'));
begin
 perform private.lock_workspace(actor);
 select * into s from public.upload_sessions where actor_id=actor and idempotency_key=idem;
 if found then
 if (s.bucket_id,s.folder_id,s.name,s.expected_bytes,s.mime_type,s.overwrite_file_id)
 is distinct from (bucket,folder,clean_name,bytes,mime,overwrite_id) then raise exception 'STATE_CONFLICT'; end if;
 return s;
 end if;
 if bytes not between 1 and 50000000 or ext is null or mime is distinct from
 (case ext when 'pdf' then 'application/pdf' when 'jpg' then 'image/jpeg' when 'jpeg' then 'image/jpeg'
 when 'xlsx' then 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
 when 'docx' then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' end)
 then raise exception 'INVALID_FILE'; end if;
 perform 1 from public.buckets where id=bucket and state='ready' for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if folder is not null then
 perform 1 from public.folders where id=folder and bucket_id=bucket for share;
 if not found then raise exception 'NOT_FOUND'; end if;
 end if;
 select * into target from public.files where bucket_id=bucket and folder_id is not distinct from folder and name_key=lower(clean_name) for update;
 if target.id is distinct from overwrite_id or target.state<>'ready' then raise exception 'NAME_CONFLICT'; end if;
 if (select count(*) from public.upload_sessions where actor_id=actor and state in ('reserved','uploading','verifying','error'))>=5 then raise exception 'ACTIVE_UPLOAD'; end if;
 update public.workspace_quota set reserved_bytes=reserved_bytes+2*bytes,revision=revision+1 where id=1 and used_bytes+reserved_bytes+cleanup_bytes+2*bytes<=limit_bytes;
 if not found then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into public.upload_sessions(id,actor_id,bucket_id,folder_id,name,expected_bytes,mime_type,idempotency_key,overwrite_file_id,candidate_key,final_key)
 values(sid,actor,bucket,folder,clean_name,bytes,mime,idem,overwrite_id,
 'staging/'||sid||'/'||gen_random_uuid()||'.'||ext,'objects/'||coalesce(folder::text,'root')||'/'||gen_random_uuid()||'.'||ext)
 returning * into s;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'reserve','upload',sid,'success',idem);
 return s;
end $$;

create function public.finalize_upload(actor uuid,sid uuid,verified_bytes bigint,verified_key text,verified_etag text)
returns uuid language plpgsql set search_path='' as $$
declare s public.upload_sessions; previous public.files; published uuid; old_bytes bigint:=0;
begin
 perform private.lock_workspace(actor);
 select * into strict s from public.upload_sessions where id=sid and actor_id=actor for update;
 if verified_bytes is distinct from s.expected_bytes or verified_key is distinct from s.final_key or coalesce(verified_etag,'')='' then raise exception 'UNVERIFIED'; end if;
 if s.state='completed' then
 select target_id into strict published from public.operations where actor_id=actor and kind='publish' and idempotency_key=sid;
 return published;
 end if;
 if s.state<>'verifying' then raise exception 'STATE_CONFLICT'; end if;
 perform 1 from public.buckets where id=s.bucket_id and state='ready' for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if s.overwrite_file_id is not null then
 select * into strict previous from public.files where id=s.overwrite_file_id and bucket_id=s.bucket_id and folder_id is not distinct from s.folder_id and name_key=s.name_key and state='ready' for update;
 old_bytes:=previous.size_bytes;
 published:=previous.id;
 update public.files set object_key=s.final_key,size_bytes=verified_bytes,mime_type=s.mime_type,name=s.name,etag=verified_etag,updated_at=now() where id=published;
 insert into public.operations(actor_id,kind,target_id,provider_ref,idempotency_key,cleanup_bytes)
 values(actor,'cleanup_old',sid,previous.object_key,sid,old_bytes);
 else
 insert into public.files(bucket_id,folder_id,name,object_key,size_bytes,mime_type,etag,created_by)
 values(s.bucket_id,s.folder_id,s.name,s.final_key,verified_bytes,s.mime_type,verified_etag,actor) returning id into published;
 end if;
 update public.workspace_quota set reserved_bytes=reserved_bytes-2*verified_bytes,used_bytes=used_bytes+verified_bytes-old_bytes,
 cleanup_bytes=cleanup_bytes+verified_bytes+old_bytes,revision=revision+1 where id=1;
 update public.upload_sessions set state='completed',updated_at=now() where id=sid;
 insert into public.operations(actor_id,kind,target_id,provider_ref,idempotency_key,cleanup_bytes,state)
 values(actor,'cleanup_stage',sid,s.candidate_key,sid,verified_bytes,'pending'),(actor,'publish',published,s.final_key,sid,0,'done');
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'publish','file',published,'success',sid);
 return published;
end $$;

create function public.finish_cleanup(actor uuid,operation uuid,confirmed boolean) returns void language plpgsql set search_path='' as $$
declare op public.operations;
begin
 perform private.lock_workspace(actor);
 select * into strict op from public.operations where id=operation and actor_id=actor and kind in ('cleanup_stage','cleanup_old') for update;
 if op.state='done' then return; end if;
 if confirmed is not true or (op.kind='cleanup_stage' and exists(select 1 from public.upload_sessions where id=op.target_id and max_write_signature_expires_at>now())) then raise exception 'CLEANUP_PENDING'; end if;
 update public.workspace_quota set cleanup_bytes=cleanup_bytes-op.cleanup_bytes,revision=revision+1 where id=1;
 update public.operations set state='done',updated_at=now() where id=operation;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,op.kind,'upload',op.target_id,'success',operation);
end $$;

create function public.abort_upload(actor uuid,sid uuid,confirmed boolean) returns void language plpgsql set search_path='' as $$
declare s public.upload_sessions;
begin
 perform private.lock_workspace(actor);
 select * into strict s from public.upload_sessions where id=sid and actor_id=actor for update;
 if s.state in ('aborted','expired') then return; end if;
 if s.state='completed' then raise exception 'STATE_CONFLICT'; end if;
 if confirmed is not true or s.max_write_signature_expires_at>now() then raise exception 'CLEANUP_PENDING'; end if;
 update public.workspace_quota set reserved_bytes=reserved_bytes-2*s.expected_bytes,revision=revision+1 where id=1;
 update public.upload_sessions set state=case when expires_at<=now() then 'expired' else 'aborted' end,updated_at=now() where id=sid;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'abort','upload',sid,'success',sid);
end $$;

create function public.begin_delete(actor uuid,file_id uuid,idem uuid) returns uuid language plpgsql set search_path='' as $$
declare f public.files;op public.operations;
begin
 perform private.lock_workspace(actor);
 select * into op from public.operations where actor_id=actor and kind='delete_file' and idempotency_key=idem;
 if found then
 if op.target_id is distinct from file_id then raise exception 'STATE_CONFLICT'; end if;
 return op.id;
 end if;
 select * into strict f from public.files where id=file_id and state='ready' for update;
 if exists(select 1 from public.upload_sessions where overwrite_file_id=file_id and state in ('reserved','uploading','verifying','error')) then raise exception 'ACTIVE_UPLOAD'; end if;
 update public.files set state='deleting',updated_at=now() where id=file_id;
 insert into public.operations(actor_id,kind,target_id,provider_ref,idempotency_key) values(actor,'delete_file',file_id,f.object_key,idem) returning * into op;
 update public.workspace_quota set revision=revision+1 where id=1;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'delete','file',file_id,'pending',idem);
 return op.id;
end $$;
create function public.finish_delete(actor uuid,operation uuid,confirmed boolean) returns void language plpgsql set search_path='' as $$
declare op public.operations; bytes bigint;
begin
 perform private.lock_workspace(actor);
 select * into strict op from public.operations where id=operation and actor_id=actor and kind='delete_file' for update;
 if op.state='done' then return; end if;
 if confirmed is not true then raise exception 'DELETE_PENDING'; end if;
 delete from public.files where id=op.target_id and state='deleting' and object_key=op.provider_ref returning size_bytes into strict bytes;
 update public.workspace_quota set used_bytes=used_bytes-bytes,revision=revision+1 where id=1;
 update public.operations set state='done',updated_at=now() where id=operation;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'delete','file',op.target_id,'success',op.idempotency_key);
end $$;
do $$
declare proc regprocedure;
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname in ('reserve_upload','finalize_upload','abort_upload','begin_delete','finish_delete','finish_cleanup') loop
 execute format('revoke all on function %s from public,anon,authenticated',proc);
 execute format('grant execute on function %s to service_role',proc);
 end loop;
end $$;