-- likes reliait spots et profiles des deux côtés : l'API y voyait un second chemin de spots vers profiles,
-- et la lecture « une note avec le profil de son auteur » devenait ambiguë (HTTP 300).
-- Le j'aime pointe désormais vers le compte, pas vers le profil : il ne reste qu'un chemin, l'auteur.
alter table public.likes drop constraint if exists likes_user_id_fkey;
alter table public.likes
  add constraint likes_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

notify pgrst, 'reload schema';
