-- Let server code and database admins (SQL editor, migrations) set staff roles.
create or replace function public.profiles_guard_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or auth.uid() is null and session_user in ('postgres', 'supabase_admin') then
    return new;
  end if;
  if not public.is_admin() and (new.role is distinct from old.role or new.is_customer is distinct from old.is_customer or new.muted_until is distinct from old.muted_until) then
    raise exception 'Not allowed.';
  end if;
  return new;
end;
$$;
revoke execute on function public.profiles_guard_role() from public, anon, authenticated;
