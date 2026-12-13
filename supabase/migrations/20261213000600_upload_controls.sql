-- Control-plane transitions share the quota lock with reserve, finalize and abort.
create function public.upload_transition(actor uuid,sid uuid,step text,remote text,rid uuid)
returns public.upload_sessions language plpgsql set search_path='' as $$
declare s public.upload_sessions;
begin
 perform private.lock_workspace(actor);
 select * into s from public.upload_sessions where id=sid and actor_id=actor for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if step='cancel' then
   if s.state in ('aborted','expired') then return s; end if;
   if s.state in ('completed','verifying') then raise exception 'STATE_CONFLICT'; end if;
   update public.upload_sessions set state='error',updated_at=now() where id=sid returning * into s;
 elsif step='verify' and s.state='completed' then return s;
 elsif s.expires_at<=now() or s.state not in ('reserved','uploading') then raise exception 'STATE_CONFLICT';
 elsif step='bind' then
   if s.state<>'uploading' or s.expected_bytes<10485760 or length(remote) not between 1 and 1024 or remote is null or
      (s.provider_upload_id is not null and s.provider_upload_id<>remote) then raise exception 'STATE_CONFLICT'; end if;
   update public.upload_sessions set provider_upload_id=remote,updated_at=now() where id=sid returning * into s;
 elsif step='verify' then
   if s.state<>'uploading' or (s.expected_bytes>=10485760 and s.provider_upload_id is null) then raise exception 'STATE_CONFLICT'; end if;
   update public.upload_sessions set state='verifying',updated_at=now() where id=sid returning * into s;
 elsif step in ('single','init','part','complete','abort','list') then
   if (step='init' and (s.state<>'reserved' or s.expected_bytes<10485760)) or
      (step='single' and s.expected_bytes>=10485760) or
      (step not in ('single','init') and (s.provider_upload_id is null or s.provider_upload_id is distinct from remote))
      then raise exception 'STATE_CONFLICT'; end if;
   update public.upload_sessions set state='uploading',updated_at=now(),
    max_write_signature_expires_at=case when step='list' then max_write_signature_expires_at
    else greatest(max_write_signature_expires_at,now()+interval '305 seconds') end
    where id=sid returning * into s;
 else raise exception 'STATE_CONFLICT'; end if;
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id)
 values(actor,'upload_'||step,'upload',sid,'success',rid);
 return s;
end $$;
revoke all on function public.upload_transition from public,anon,authenticated;
grant execute on function public.upload_transition to service_role;