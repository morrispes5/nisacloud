-- ADR-11. An operator can opt a dedicated workspace into physical B2 names.
-- Logical UAS names and the deletion policy remain unchanged.
create table private.b2_namespace (
  id integer primary key check (id=1),
  suffix text not null check (suffix ~ '^[a-f0-9]{8}$')
);
revoke all on private.b2_namespace from public,anon,authenticated,service_role;
grant select on private.b2_namespace to service_role;
create function private.bind_b2_name() returns trigger language plpgsql set search_path='' as $$
declare tag text;
begin
 if new.required and new.name in ('bucket-akademik','bucket-dosen','bucket-materi','bucket-administrasi','bucket-arsip') then
   select suffix into tag from private.b2_namespace where id=1;
   if tag is not null then new.provider_name:=new.name||'-nc-'||tag; end if;
 end if;
 return new;
end $$;
revoke all on function private.bind_b2_name() from public,anon,authenticated;
grant execute on function private.bind_b2_name() to service_role;
create trigger bind_b2_name before insert on public.buckets for each row execute function private.bind_b2_name();
