-- Trois univers : restos, clubs, activités. Un lieu (table restaurants) et ses notes (spots)
-- appartiennent à un seul univers. Tout ce qui existait avant est un resto.

alter table public.restaurants
  add column if not exists kind text not null default 'resto'
  check (kind in ('resto', 'club', 'activity'));

alter table public.spots
  add column if not exists kind text not null default 'resto'
  check (kind in ('resto', 'club', 'activity'));

create index if not exists restaurants_kind on public.restaurants (kind);
create index if not exists spots_kind on public.spots (kind);

-- Pour un club ou une activité, la note porte sur le lieu : il n'y a pas de plat.
alter table public.spots alter column dish_name drop not null;

alter table public.spots drop constraint if exists spots_dish_for_resto;
alter table public.spots add constraint spots_dish_for_resto
  check (kind <> 'resto' or length(trim(coalesce(dish_name, ''))) > 0) not valid;
