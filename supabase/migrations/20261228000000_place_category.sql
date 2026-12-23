-- Le type d'un club ou d'une activité (boîte de nuit, bar à chicha, plage, sport…) :
-- l'équivalent de la cuisine pour un resto. Il donne son icône au lieu sur la carte.
alter table public.restaurants
  add column if not exists category text
  check (category in (
    'nightclub', 'bar', 'lounge', 'chicha', 'live', 'pub',
    'beach', 'sport', 'culture', 'nature', 'show', 'games'
  ));

notify pgrst, 'reload schema';
