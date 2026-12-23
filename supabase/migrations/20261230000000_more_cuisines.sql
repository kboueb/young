-- Plus de cuisines : « Africain » et « Asiatique » couvraient des continents entiers.
-- Les anciennes valeurs restent valides ('african', 'asian' deviennent les choix « autre » de leur région).

-- Les contraintes d'origine n'ont pas de nom choisi : on retire celles qui portent sur cuisine_type, quel que soit leur nom.
do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.spots'::regclass, 'public.restaurants'::regclass)
      and pg_get_constraintdef(oid) ilike '%cuisine_type%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;

alter table public.spots add constraint spots_cuisine_type_check check (cuisine_type in (
  'senegalese', 'ivorian', 'west_african', 'central_african', 'maghreb', 'ethiopian', 'african',
  'lebanese', 'french', 'italian', 'mediterranean',
  'chinese', 'japanese', 'korean', 'thai_viet', 'indian', 'asian',
  'american', 'latin', 'grill', 'fast-food', 'other'
));

alter table public.restaurants add constraint restaurants_cuisine_type_check check (cuisine_type in (
  'senegalese', 'ivorian', 'west_african', 'central_african', 'maghreb', 'ethiopian', 'african',
  'lebanese', 'french', 'italian', 'mediterranean',
  'chinese', 'japanese', 'korean', 'thai_viet', 'indian', 'asian',
  'american', 'latin', 'grill', 'fast-food', 'other'
));

-- Comme les formules, la cuisine d'un resto peut être corrigée par tout utilisateur connecté.
grant update (cuisine_type) on public.restaurants to authenticated;
