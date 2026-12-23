-- La cuisine appartient au restaurant, plus au plat : elle est choisie à la création du lieu
-- ou reprise d'OpenStreetMap. spots.cuisine_type reste, comme copie au moment de la note.

alter table public.restaurants
  add column if not exists cuisine_type text
  check (cuisine_type in ('senegalese', 'french', 'asian', 'african', 'fast-food', 'other'));

-- Reprise : chaque resto prend la cuisine la plus fréquente parmi ses plats déjà notés.
update public.restaurants r
set cuisine_type = (
  select s.cuisine_type
  from public.spots s
  where s.restaurant_id = r.id
    and s.cuisine_type in ('senegalese', 'french', 'asian', 'african', 'fast-food', 'other')
  group by s.cuisine_type
  order by count(*) desc, s.cuisine_type
  limit 1
)
where r.cuisine_type is null and r.kind = 'resto';
