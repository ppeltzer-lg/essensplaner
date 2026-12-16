-- =====================================================================
-- Unser Essensplaner – Wochenplaner (Modul 2)
-- Einmal im Supabase SQL Editor ausführen (nach 0003).
--
-- Die Tabelle plan_eintraege gibt es seit 0001. Neu sind:
--   * doppelt    – „heute doppelt kochen“: am Folgetag gibt es Reste
--   * reste_von  – dieser Tag isst die Reste eines anderen Plan-Eintrags
-- Aufwand und Umfang bleiben leer, solange die Vorauswahl der Schicht gilt;
-- erst wenn ihr sie selbst ändert, wird der Wert gespeichert.
-- =====================================================================

alter table public.plan_eintraege
  add column if not exists doppelt   boolean not null default false,
  add column if not exists reste_von uuid references public.plan_eintraege(id) on delete set null;

-- Schnelles Laden eines Zeitraums
create index if not exists plan_eintraege_datum on public.plan_eintraege (haushalt_id, datum);

-- Ein Reste-Tag gehört zum selben Haushalt wie der Kochtag
create or replace function public.pruefe_reste() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.reste_von is not null and not exists (
    select 1 from public.plan_eintraege p where p.id = new.reste_von and p.haushalt_id = new.haushalt_id
  ) then
    raise exception 'Reste-Eintrag gehört nicht zum Haushalt';
  end if;
  return new;
end $$;

drop trigger if exists plan_reste_pruefen on public.plan_eintraege;
create trigger plan_reste_pruefen before insert or update on public.plan_eintraege
  for each row execute function public.pruefe_reste();
