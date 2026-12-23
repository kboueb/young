-- Les formules d'un resto (seafood, gastronomique, buffet à volonté, brunch, bar & chicha) :
-- plusieurs possibles par lieu, choisies à sa création. Le fast-food reste une cuisine (cuisine_type).

alter table public.restaurants
  add column if not exists styles text[] not null default '{}'
  check (styles <@ array['seafood', 'gastro', 'buffet', 'brunch', 'bar_chicha']::text[]);

create index if not exists restaurants_styles on public.restaurants using gin (styles);

-- La carte est collaborative : tout utilisateur connecté peut corriger les formules d'un resto.
-- Le droit de modification est limité à cette seule colonne ; le nom, la position et le reste ne bougent pas.
revoke update on public.restaurants from authenticated, anon;
grant update (styles) on public.restaurants to authenticated;

drop policy if exists "formules modifiables par un utilisateur connecté" on public.restaurants;
create policy "formules modifiables par un utilisateur connecté"
  on public.restaurants for update to authenticated
  using (true) with check (true);
