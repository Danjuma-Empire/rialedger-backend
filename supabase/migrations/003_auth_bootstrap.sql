create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create policy profiles_insert_self on public.profiles
for insert with check (id = auth.uid());

drop policy if exists members_owner_write on public.workspace_members;
create policy members_owner_write on public.workspace_members
for all using (
  public.is_workspace_owner(workspace_id)
  or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
)
with check (
  public.is_workspace_owner(workspace_id)
  or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
);
