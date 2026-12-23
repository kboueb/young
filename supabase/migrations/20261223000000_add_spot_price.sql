-- Prix du plat sur chaque note (optionnel), avec sa devise ISO 4217.
alter table public.spots
  add column if not exists price numeric(12, 2),
  add column if not exists currency text;

alter table public.spots
  add constraint spots_price_positive check (price is null or price > 0),
  add constraint spots_price_currency check (
    (price is null and currency is null)
    or (price is not null and currency ~ '^[A-Z]{3}$')
  );
