-- Recovery for an interrupted promotion. The row lock serializes this with publication.
create function public.fail_upload(actor uuid,sid uuid,rid uuid)
returns void language plpgsql set search_path='' as $$
begin
 perform private.lock_workspace(actor);
 update public.upload_sessions set state='error',updated_at=now()
 where id=sid and actor_id=actor and state='verifying';
 if found then
 insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id)
 values(actor,'upload_verify','upload',sid,'failed',rid);
 end if;
end $$;
revoke all on function public.fail_upload from public,anon,authenticated;
grant execute on function public.fail_upload to service_role;