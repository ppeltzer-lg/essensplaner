-- =====================================================================
-- Küchenwichtel – Rezept-Entwürfe nach dem Import
-- Einmal im Supabase SQL Editor ausführen (nach 0006).
--
-- Importierte Rezepte landen sofort als Entwurf in der Sammlung.
--   * entwurf  – true, bis jemand auf „Fertig geprüft“ tippt
--   * unsicher – was der Import nur geraten hat und gelb markiert wird,
--                z. B. {aufwand, kategorien, zutat:3, neu:<zutat-id>}.
--                Wer einen Abschnitt bearbeitet, nimmt seine Marker weg.
-- Bestehende Rezepte bleiben, wie sie sind (kein Entwurf).
-- =====================================================================

alter table public.rezepte add column if not exists entwurf  boolean not null default false;
alter table public.rezepte add column if not exists unsicher text[]  not null default '{}';

create index if not exists rezepte_entwurf on public.rezepte (haushalt_id) where entwurf;
