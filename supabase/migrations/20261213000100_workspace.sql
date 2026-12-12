create schema if not exists private;
create table public.profiles (
 id uuid primary key references auth.users(id), role text not null check(role in ('admin','demo')),
 display_name text not null check(length(display_name) between 1 and 128), active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.buckets (
 id uuid primary key default gen_random_uuid(), name text not null unique check(name ~ '^bucket-[a-z0-9][a-z0-9-]*$' and length(name)<=63 and right(name,1)<>'-'),
 provider_name text not null unique, description text not null default '', required boolean not null default false,
 state text not null default 'pending' check(state in ('pending','ready','deleting','error')),
 created_by uuid not null references public.profiles, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(not required or state<>'deleting'),
 check(required or name not in ('bucket-akademik','bucket-dosen','bucket-materi','bucket-administrasi','bucket-arsip'))
);
create index bucket_state on public.buckets(state,id);
create domain public.entry_name as text check(
 length(value) between 1 and 128 and value=normalize(btrim(value),NFC)
 and value not in ('.','..') and value !~ '[[:cntrl:]/]' and strpos(value,chr(92))=0
);
create table public.folders (
 id uuid primary key default gen_random_uuid(), bucket_id uuid not null references public.buckets,
 parent_id uuid, name public.entry_name not null, name_key text generated always as (lower(name)) stored,
 created_by uuid not null references public.profiles, created_at timestamptz not null default now(),
 unique(id,bucket_id), foreign key(parent_id,bucket_id) references public.folders(id,bucket_id),
 unique nulls not distinct(bucket_id,parent_id,name_key)
);
create function private.check_depth() returns trigger language plpgsql set search_path='' as $$
declare depth int;
begin
 if tg_op='UPDATE' and (new.parent_id,new.bucket_id,new.id) is distinct from (old.parent_id,old.bucket_id,old.id) then raise exception 'IMMUTABLE_PATH'; end if;
 if new.parent_id=new.id then raise exception 'INVALID_PARENT'; end if;
 with recursive ancestors as (
 select parent_id,1 as level from public.folders where id=new.parent_id
 union all select f.parent_id,a.level+1 from public.folders f join ancestors a on f.id=a.parent_id where a.level<10
 ) select max(level) into depth from ancestors;
 if depth>=10 then raise exception 'DEPTH_LIMIT'; end if;
 return new;
end $$;
create trigger folder_depth before insert or update on public.folders for each row execute function private.check_depth();
create table public.files (
 id uuid primary key default gen_random_uuid(), bucket_id uuid not null references public.buckets,folder_id uuid,
 name public.entry_name not null,name_key text generated always as (lower(name)) stored,object_key text not null,
 size_bytes bigint not null check(size_bytes between 1 and 50000000),mime_type text not null,etag text,
 state text not null default 'ready' check(state in ('ready','deleting','error')),
 created_by uuid not null references public.profiles,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(folder_id,bucket_id) references public.folders(id,bucket_id),
 unique(bucket_id,object_key),unique nulls not distinct(bucket_id,folder_id,name_key)
);
create index files_listing on public.files(bucket_id,folder_id,state,updated_at desc,id);
create index files_page on public.files(updated_at desc,id);
create table public.workspace_quota (
 id int primary key default 1 check(id=1),limit_bytes bigint not null default 1073741824 check(limit_bytes>0),
 used_bytes bigint not null default 0 check(used_bytes>=0),reserved_bytes bigint not null default 0 check(reserved_bytes>=0),
 cleanup_bytes bigint not null default 0 check(cleanup_bytes>=0),revision bigint not null default 0 check(revision>=0),
 check(used_bytes+reserved_bytes+cleanup_bytes<=limit_bytes)
);
insert into public.workspace_quota default values;
create table public.upload_sessions (
 id uuid primary key default gen_random_uuid(), actor_id uuid not null references public.profiles,
 bucket_id uuid not null,folder_id uuid,name public.entry_name not null,name_key text generated always as (lower(name)) stored,
 candidate_key text not null unique,final_key text not null unique,max_write_signature_expires_at timestamptz,
 expected_bytes bigint not null check(expected_bytes between 1 and 50000000),mime_type text not null,overwrite_file_id uuid,
 state text not null default 'reserved' check(state in ('reserved','uploading','verifying','completed','aborted','expired','error')),
 provider_upload_id text,expires_at timestamptz not null default now()+interval '60 minutes',
 idempotency_key uuid not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(actor_id,idempotency_key)
);
-- Terminal sessions keep identifiers for retries even after folders and buckets are removed.
create unique index active_target on public.upload_sessions(bucket_id,folder_id,name_key) nulls not distinct
 where state in ('reserved','uploading','verifying','error');
create index session_expiry on public.upload_sessions(state,expires_at);
create table public.operations (
 id uuid primary key default gen_random_uuid(),actor_id uuid not null references public.profiles,kind text not null,
 target_id uuid not null,provider_ref text,state text not null default 'pending' check(state in ('pending','done','error')),
 attempts int not null default 0 check(attempts>=0),last_error_code text,idempotency_key uuid not null,
 cleanup_bytes bigint not null default 0 check(cleanup_bytes>=0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(actor_id,kind,idempotency_key)
);
create index recover_operations on public.operations(state,updated_at);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(),actor_id uuid references public.profiles,action text not null,
 target_type text not null,target_id uuid,outcome text not null,request_id uuid not null,
 details jsonb not null default '{}',created_at timestamptz not null default now()
);
create index audit_page on public.audit_events(created_at desc,id);

do $$
declare item text;
begin
 foreach item in array array['profiles','buckets','folders','files','workspace_quota','upload_sessions','operations','audit_events'] loop
 execute format('alter table public.%I enable row level security',item);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',item);
 execute format('grant select,insert on public.%I to service_role',item);
 if item<>'audit_events' then execute format('grant update,delete on public.%I to service_role',item); end if;
 end loop;
end $$;
grant select on public.profiles,public.folders,public.audit_events to authenticated;
grant select(id,name,description,required,state,created_at,updated_at) on public.buckets to authenticated;
grant select(id,bucket_id,folder_id,name,size_bytes,mime_type,state,created_at,updated_at) on public.files to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()) and active);
create policy ready_buckets on public.buckets for select to authenticated using(state='ready' and exists(select 1 from public.profiles where active));
create policy visible_folders on public.folders for select to authenticated using(exists(select 1 from public.buckets b where b.id=bucket_id));
create policy visible_files on public.files for select to authenticated using(state='ready' and exists(select 1 from public.buckets b where b.id=bucket_id));
create policy admin_audit on public.audit_events for select to authenticated using(exists(select 1 from public.profiles where role='admin' and active));