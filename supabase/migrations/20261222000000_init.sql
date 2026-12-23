-- Schéma de départ : profils, notes (spots), j'aime et stockage des photos.
-- Les migrations suivantes ajoutent le prix, les lieux, les univers, la cuisine et les formules.

-- ---------- Profils ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (length(trim(username)) between 2 and 30),
  avatar_url text,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  created_at timestamptz not null default now()
);

create index if not exists profiles_xp on public.profiles (xp desc);

alter table public.profiles enable row level security;

drop policy if exists "profils lisibles par tous" on public.profiles;
create policy "profils lisibles par tous"
  on public.profiles for select using (true);

drop policy if exists "chacun crée son profil" on public.profiles;
create policy "chacun crée son profil"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "chacun modifie son profil" on public.profiles;
create policy "chacun modifie son profil"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Le profil naît avec le compte, à partir du pseudo envoyé à l'inscription :
-- pas besoin d'être déjà connecté (confirmation par e-mail) pour qu'il existe.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := trim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    case when length(wanted) between 2 and 30 then wanted else 'Gourmand' || substr(new.id::text, 1, 4) end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Notes ----------

create table if not exists public.spots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  restaurant_name text not null check (length(trim(restaurant_name)) between 1 and 120),
  dish_name text not null check (length(dish_name) <= 120),
  description text check (description is null or length(description) <= 280),
  photo_url text,
  score numeric(3, 1) not null check (score between 1 and 10),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  cuisine_type text not null default 'other'
    check (cuisine_type in ('senegalese', 'french', 'asian', 'african', 'fast-food', 'other')),
  created_at timestamptz not null default now()
);

create index if not exists spots_created on public.spots (created_at desc);
create index if not exists spots_user on public.spots (user_id);

alter table public.spots enable row level security;

drop policy if exists "notes lisibles par tous" on public.spots;
create policy "notes lisibles par tous"
  on public.spots for select using (true);

drop policy if exists "chacun publie ses notes" on public.spots;
create policy "chacun publie ses notes"
  on public.spots for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "chacun modifie ses notes" on public.spots;
create policy "chacun modifie ses notes"
  on public.spots for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "chacun supprime ses notes" on public.spots;
create policy "chacun supprime ses notes"
  on public.spots for delete to authenticated
  using (user_id = auth.uid());

-- ---------- J'aime ----------

create table if not exists public.likes (
  spot_id uuid not null references public.spots (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (spot_id, user_id)
);

create index if not exists likes_user on public.likes (user_id);

alter table public.likes enable row level security;

drop policy if exists "j'aime lisibles par tous" on public.likes;
create policy "j'aime lisibles par tous"
  on public.likes for select using (true);

drop policy if exists "chacun pose ses j'aime" on public.likes;
create policy "chacun pose ses j'aime"
  on public.likes for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "chacun retire ses j'aime" on public.likes;
create policy "chacun retire ses j'aime"
  on public.likes for delete to authenticated
  using (user_id = auth.uid());

-- ---------- Photos ----------

-- Lecture publique par l'URL de la photo ; chacun n'écrit que dans son dossier spots/<son id>/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "chacun envoie ses photos" on storage.objects;
create policy "chacun envoie ses photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'spots'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "chacun supprime ses photos" on storage.objects;
create policy "chacun supprime ses photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and owner = auth.uid());
