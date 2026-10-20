-- DayDay Phase A: identity, roles, preferences, audit, login lockout
create type public.app_role as enum ('owner', 'staff');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._-]{3,32}$'),
  display_name text not null check (length(trim(display_name)) between 1 and 80),
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  language text not null default 'ar' check (language in ('ar','fr','en')),
  theme text not null default 'system' check (theme in ('system','light','dark')),
  walkthrough_completed boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  disabled_at timestamptz,
  disabled_by uuid
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  assigned_by uuid,
  assigned_at timestamptz not null default now(),
  unique (user_id, role)
);
-- exactly one owner account
create unique index user_roles_single_owner on public.user_roles (role) where role = 'owner';
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create table public.login_attempts (
  username text primary key,
  consecutive_failures integer not null default 0,
  locked_until timestamptz,
  last_failed_at timestamptz,
  updated_at timestamptz not null default now()
);
grant all on public.login_attempts to service_role;
alter table public.login_attempts enable row level security;
-- no policies: only trusted server code (service role) can read/write

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  category text not null check (category in ('security','account','financial','catalogue','approval','system')),
  action text not null,
  entity_type text,
  entity_id text,
  summary text not null,
  before_data jsonb,
  after_data jsonb,
  reason text,
  metadata jsonb
);
create index audit_log_occurred_idx on public.audit_log (occurred_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id);
create index audit_log_action_idx on public.audit_log (action);
grant select on public.audit_log to authenticated;
grant select, insert on public.audit_log to service_role;
alter table public.audit_log enable row level security;

create table public.action_failures (
  user_id uuid not null,
  action text not null,
  consecutive_failures integer not null default 0,
  last_failed_at timestamptz not null default now(),
  primary key (user_id, action)
);
grant all on public.action_failures to service_role;
alter table public.action_failures enable row level security;

-- Audit records can never be changed or removed, by anyone, through any role.
create or replace function public.audit_log_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'audit_log records are immutable';
end $$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function public.audit_log_immutable();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function public.audit_log_immutable();

-- Role check (security definer, avoids RLS recursion)
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- True only when the caller's account is active AND the session in their token still exists.
-- Used by every protected policy so disabling an account or revoking a session stops access at the next request.
create or replace function public.is_active_session()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select auth.uid() is not null
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
    and exists (
      select 1 from auth.sessions s
      where s.user_id = auth.uid()
        and s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
    )
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_session() and public.has_role(auth.uid(), 'owner')
$$;

-- Policies
create policy "Own profile or owner reads all" on public.profiles for select to authenticated
  using (public.is_active_session() and (id = auth.uid() or public.has_role(auth.uid(), 'owner')));
create policy "Own role or owner reads all" on public.user_roles for select to authenticated
  using (public.is_active_session() and (user_id = auth.uid() or public.has_role(auth.uid(), 'owner')));
create policy "Owner reads audit log" on public.audit_log for select to authenticated
  using (public.is_owner());

-- Append an audit entry. Server-only (service role).
create or replace function public.write_audit(
  _actor uuid, _category text, _action text, _entity_type text, _entity_id text,
  _summary text, _before jsonb default null, _after jsonb default null,
  _reason text default null, _metadata jsonb default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare _id bigint;
begin
  insert into public.audit_log (actor_id, category, action, entity_type, entity_id, summary, before_data, after_data, reason, metadata)
  values (_actor, _category, _action, _entity_type, _entity_id, _summary, _before, _after, _reason, _metadata)
  returning id into _id;
  return _id;
end $$;
revoke execute on function public.write_audit(uuid,text,text,text,text,text,jsonb,jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.write_audit(uuid,text,text,text,text,text,jsonb,jsonb,text,jsonb) to service_role;

-- Users change only their own preferences; never role, status or attribution.
create or replace function public.update_my_preferences(_language text default null, _theme text default null, _walkthrough_completed boolean default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_active_session() then raise exception 'not allowed'; end if;
  update public.profiles set
    language = coalesce(_language, language),
    theme = coalesce(_theme, theme),
    walkthrough_completed = coalesce(_walkthrough_completed, walkthrough_completed),
    updated_at = now()
  where id = auth.uid();
end $$;
revoke execute on function public.update_my_preferences(text,text,boolean) from public, anon;
grant execute on function public.update_my_preferences(text,text,boolean) to authenticated;

-- Repeated failure tracking: 3 consecutive failures of the same action by the same user -> audit entry.
create or replace function public.record_action_result(_action text, _success boolean, _detail text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare _n integer;
begin
  if not public.is_active_session() then raise exception 'not allowed'; end if;
  if _action !~ '^[a-z0-9_.:-]{1,64}$' then raise exception 'invalid action'; end if;
  if _success then
    delete from public.action_failures where user_id = auth.uid() and action = _action;
    return 0;
  end if;
  insert into public.action_failures (user_id, action, consecutive_failures, last_failed_at)
  values (auth.uid(), _action, 1, now())
  on conflict (user_id, action) do update
    set consecutive_failures = public.action_failures.consecutive_failures + 1, last_failed_at = now()
  returning consecutive_failures into _n;
  if _n = 3 then
    perform public.write_audit(auth.uid(), 'security', 'repeated_failure', 'action', _action,
      'Three consecutive failures of the same action', null, null, null,
      jsonb_build_object('detail', left(coalesce(_detail, ''), 500)));
  end if;
  return _n;
end $$;
revoke execute on function public.record_action_result(text,boolean,text) from public, anon;
grant execute on function public.record_action_result(text,boolean,text) to authenticated;

-- Owner: list active sessions
create or replace function public.owner_list_sessions()
returns table (session_id uuid, user_id uuid, username text, display_name text, user_agent text, ip text,
               created_at timestamptz, last_refreshed_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
  return query
    select s.id, s.user_id, p.username, p.display_name, s.user_agent, host(s.ip)::text,
           s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at)
    from auth.sessions s join public.profiles p on p.id = s.user_id
    where s.not_after is null or s.not_after > now()
    order by coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) desc;
end $$;
revoke execute on function public.owner_list_sessions() from public, anon;
grant execute on function public.owner_list_sessions() to authenticated;

-- Owner: revoke one session
create or replace function public.owner_revoke_session(_session_id uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare _uid uuid;
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
  delete from auth.sessions where id = _session_id returning user_id into _uid;
  if _uid is null then raise exception 'session not found'; end if;
  perform public.write_audit(auth.uid(), 'security', 'session_revoked', 'user', _uid::text,
    'Session revoked by owner', null, null, null, jsonb_build_object('session_id', _session_id));
end $$;
revoke execute on function public.owner_revoke_session(uuid) from public, anon;
grant execute on function public.owner_revoke_session(uuid) to authenticated;

-- Server-only: revoke every session of a user (used when disabling)
create or replace function public.revoke_all_sessions(_user_id uuid)
returns integer language plpgsql security definer set search_path = public, auth as $$
declare _n integer;
begin
  delete from auth.sessions where user_id = _user_id;
  get diagnostics _n = row_count;
  return _n;
end $$;
revoke execute on function public.revoke_all_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_all_sessions(uuid) to service_role;