-- Defense in depth: app roles get only what the policies need.
revoke all on public.profiles, public.user_roles, public.audit_log, public.login_attempts, public.action_failures from anon;
revoke insert, update, delete, truncate, references, trigger on public.profiles, public.user_roles, public.audit_log from authenticated;
revoke all on public.login_attempts, public.action_failures from authenticated;
grant select on public.profiles, public.user_roles, public.audit_log to authenticated;
revoke execute on function public.has_role(uuid, public.app_role) from anon;
revoke execute on function public.is_active_session() from anon;
revoke execute on function public.is_owner() from anon;