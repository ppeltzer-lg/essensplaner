-- =====================================================================
-- Unser Essensplaner – Bewertungen (Modul 4)
-- Einmal im Supabase SQL Editor ausführen (nach 0005).
--
-- Eine Person bewertet für den ganzen Haushalt, 1 bis 5 Sterne, nur das
-- Gericht. Jede Bewertung ist eine eigene Zeile, damit neuere Wertungen
-- mehr zählen können als alte (die Rechnung macht die App).
--   * plan_eintrag_id – zu welchem gekochten Tag die Bewertung gehört
--     (leer, wenn direkt im Rezept bewertet)
--   * sterne leer     – „nicht gekocht“: die App fragt für diesen Tag nicht mehr
-- =====================================================================

create table if not exists public.bewertungen (
  id               uuid primary key default gen_random_uuid(),
  haushalt_id      uuid not null references public.haushalte(id) on delete cascade,
  rezept_id        uuid not null references public.rezepte(id) on delete cascade,
  plan_eintrag_id  uuid unique references public.plan_eintraege(id) on delete set null,
  sterne           smallint check (sterne between 1 and 5),
  datum            date not null default current_date,
  von              uuid default auth.uid() references auth.users(id) on delete set null,
  erstellt_am      timestamptz not null default now()
);

create index if not exists bewertungen_rezept on public.bewertungen (haushalt_id, rezept_id, datum);

alter table public.bewertungen enable row level security;
drop policy if exists "Nur eigener Haushalt" on public.bewertungen;
create policy "Nur eigener Haushalt" on public.bewertungen
  for all to authenticated
  using (public.ist_mitglied(haushalt_id)) with check (public.ist_mitglied(haushalt_id));
grant select, insert, update, delete on public.bewertungen to authenticated;
revoke all on public.bewertungen from anon;

-- Rezept und Plan-Tag müssen zum selben Haushalt gehören
create or replace function public.pruefe_bewertung() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.rezepte r where r.id = new.rezept_id and r.haushalt_id = new.haushalt_id) then
    raise exception 'Rezept gehört nicht zum Haushalt';
  end if;
  if new.plan_eintrag_id is not null and not exists (
    select 1 from public.plan_eintraege p where p.id = new.plan_eintrag_id and p.haushalt_id = new.haushalt_id
  ) then
    raise exception 'Plan-Tag gehört nicht zum Haushalt';
  end if;
  return new;
end $$;

drop trigger if exists bewertung_pruefen on public.bewertungen;
create trigger bewertung_pruefen before insert or update on public.bewertungen
  for each row execute function public.pruefe_bewertung();
