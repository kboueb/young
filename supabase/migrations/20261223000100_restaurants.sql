-- Le restaurant devient une entité : chaque note (spot) pointe vers un restaurant.
-- Source des restaurants : OpenStreetMap (osm_type + osm_id), ou création à la main.

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  lat double precision not null,
  lng double precision not null,
  address text,
  osm_type text check (osm_type in ('node', 'way', 'relation')),
  osm_id bigint,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint restaurants_osm_pair check ((osm_type is null) = (osm_id is null))
);

-- Un lieu OpenStreetMap n'existe qu'une fois dans ForkMap.
create unique index if not exists restaurants_osm_unique
  on public.restaurants (osm_type, osm_id) where osm_id is not null;

create index if not exists restaurants_position on public.restaurants (lat, lng);

alter table public.restaurants enable row level security;

drop policy if exists "restaurants lisibles par tous" on public.restaurants;
create policy "restaurants lisibles par tous"
  on public.restaurants for select using (true);

drop policy if exists "restaurants créés par un utilisateur connecté" on public.restaurants;
create policy "restaurants créés par un utilisateur connecté"
  on public.restaurants for insert to authenticated
  with check (created_by = auth.uid());

alter table public.spots
  add column if not exists restaurant_id uuid references public.restaurants (id) on delete set null;

create index if not exists spots_restaurant on public.spots (restaurant_id);

-- Reprise des notes existantes : un restaurant par nom (sans casse ni espaces)
-- et par position arrondie à ~100 m, placé au centre des notes concernées.
do $$
declare
  g record;
  rid uuid;
begin
  for g in
    select lower(trim(restaurant_name)) as key_name,
           round(lat::numeric, 3) as key_lat,
           round(lng::numeric, 3) as key_lng,
           min(restaurant_name) as name,
           avg(lat) as lat,
           avg(lng) as lng
    from public.spots
    where restaurant_id is null
    group by 1, 2, 3
  loop
    insert into public.restaurants (name, lat, lng, created_by)
    values (g.name, g.lat, g.lng, null)
    returning id into rid;

    update public.spots
    set restaurant_id = rid
    where restaurant_id is null
      and lower(trim(restaurant_name)) = g.key_name
      and round(lat::numeric, 3) = g.key_lat
      and round(lng::numeric, 3) = g.key_lng;
  end loop;
end $$;
