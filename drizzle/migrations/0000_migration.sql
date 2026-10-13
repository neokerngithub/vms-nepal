create type public.app_role as enum ('admin', 'valuator', 'guest');
create type public.verification_type as enum ('NEC', 'DEAN');
create type public.verification_status as enum ('unverified', 'pending_approval', 'verified', 'rejected');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Users read own roles, admins read all" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  verification_type public.verification_type,
  registration_number text,
  passout_year int,
  verification_status public.verification_status not null default 'unverified',
  verification_submitted_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Own profile or admin can read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Own profile or admin can update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'))
  with check (id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create view public.profile_directory as
  select id, full_name, avatar_url, (verification_status = 'verified') as is_verified
  from public.profiles;
grant select on public.profile_directory to anon, authenticated;

create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null then
    return new; -- internal/system update
  end if;
  new.email := old.email;
  if public.has_role(auth.uid(), 'admin') and new.id <> auth.uid() then
    return new;
  end if;
  new.verified_at := old.verified_at;
  if new.verification_type is distinct from old.verification_type
     or new.registration_number is distinct from old.registration_number
     or new.passout_year is distinct from old.passout_year then
    if public.has_role(new.id, 'admin') and old.verification_status = 'verified' then
      new.verification_status := 'verified';
    else
      new.verification_status := 'pending_approval';
      new.verification_submitted_at := now();
      new.verified_at := null;
      delete from public.user_roles where user_id = new.id and role = 'valuator';
    end if;
  else
    new.verification_status := old.verification_status;
    new.verification_submitted_at := old.verification_submitted_at;
  end if;
  return new;
end; $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

create or replace function public.is_super_admin_email(_email text)
returns boolean language sql immutable set search_path = public as $$
  select lower(coalesce(_email, '')) in ('vms.app.nepal@gmail.com', 'neokern.np@gmail.com', 'kiran@modernedge.com.np')
$$;

create or replace function public.apply_super_admin(_id uuid, _email text, _confirmed timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _confirmed is not null and public.is_super_admin_email(_email) then
    insert into public.user_roles (user_id, role) values (_id, 'admin'), (_id, 'valuator') on conflict do nothing;
    update public.profiles set verification_status = 'verified', verified_at = now() where id = _id;
  end if;
end; $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'guest') on conflict do nothing;
  perform public.apply_super_admin(new.id, new.email, new.email_confirmed_at);
  return new;
end; $$;

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.apply_super_admin(new.id, new.email, new.email_confirmed_at);
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_user_confirmed();

create or replace function public.review_verification(_user_id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Forbidden';
  end if;
  update public.profiles
    set verification_status = case when _approve then 'verified'::public.verification_status else 'rejected'::public.verification_status end,
        verified_at = case when _approve then now() else null end
    where id = _user_id;
  if _approve then
    insert into public.user_roles (user_id, role) values (_user_id, 'valuator') on conflict do nothing;
  else
    delete from public.user_roles where user_id = _user_id and role = 'valuator';
  end if;
end; $$;
revoke execute on function public.review_verification(uuid, boolean) from anon, public;
grant execute on function public.review_verification(uuid, boolean) to authenticated;
revoke execute on function public.apply_super_admin(uuid, text, timestamptz) from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.handle_user_confirmed() from anon, authenticated, public;

create policy "Avatar public read" on storage.objects for select using (bucket_id = 'avatars');
create policy "Users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);