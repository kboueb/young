-- Un compte créé via Google n'envoie pas de pseudo : on prend alors le prénom du compte
-- (premier mot de son nom), avant de retomber sur un pseudo générique.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := trim(coalesce(meta ->> 'username', ''));
  given text := split_part(trim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), ' ', 1);
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    case
      when length(wanted) between 2 and 30 then wanted
      when length(given) between 2 and 30 then given
      else 'Gourmand' || substr(new.id::text, 1, 4)
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
