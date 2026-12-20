-- =====================================================================
-- Küchenwichtel – Entdecken (neue Rezepte im Netz finden)
-- Einmal im Supabase SQL Editor ausführen (nach 0007). Mehrfach ausführen
-- schadet nicht.
--
--   * entdecken_kategorien – die Kacheln beim Entdecken (in den
--     Einstellungen änderbar). Startet mit euren fünf Richtungen.
--   * ki_kosten – was jede Suche und jedes Auslesen mit Claude ungefähr
--     gekostet hat (US-Dollar), für die Monatssumme in den Einstellungen.
-- =====================================================================

create table if not exists public.entdecken_kategorien (
  id            uuid primary key default gen_random_uuid(),
  haushalt_id   uuid not null references public.haushalte(id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 60),
  beschreibung  text not null default '' check (length(beschreibung) <= 300),
  emoji         text not null default '✨' check (length(emoji) <= 8),
  position      int  not null default 0,
  erstellt_am   timestamptz not null default now()
);
create index if not exists entdecken_kategorien_haushalt on public.entdecken_kategorien (haushalt_id, position);

create table if not exists public.ki_kosten (
  id           uuid primary key default gen_random_uuid(),
  haushalt_id  uuid not null references public.haushalte(id) on delete cascade,
  art          text not null check (art in ('entdecken', 'import')),
  usd          numeric(10, 4) not null check (usd >= 0),
  details      jsonb not null default '{}',
  von          uuid default auth.uid() references auth.users(id) on delete set null,
  erstellt_am  timestamptz not null default now()
);
create index if not exists ki_kosten_monat on public.ki_kosten (haushalt_id, erstellt_am);

-- Zugriff: nur der eigene Haushalt
do $$
declare t text;
begin
  foreach t in array array['entdecken_kategorien', 'ki_kosten'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Nur eigener Haushalt" on public.%I', t);
    execute format(
      'create policy "Nur eigener Haushalt" on public.%I for all to authenticated
         using (public.ist_mitglied(haushalt_id)) with check (public.ist_mitglied(haushalt_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Startwerte: eure fünf Richtungen (nur wenn der Haushalt noch keine hat)
insert into public.entdecken_kategorien (haushalt_id, name, beschreibung, emoji, position)
select h.id, k.name, k.beschreibung, k.emoji, k.position
from public.haushalte h
cross join (values
  ('Raffinierte Salate mit Topping', 'Sättigende Salate als Hauptgericht mit Topping wie Lachs, Steak oder Pute, gern auch warm', '🥗', 0),
  ('Leicht, aber vollwertig', 'Leichte Hauptgerichte, die trotzdem richtig satt machen', '🌿', 1),
  ('Vegetarisch', 'Vegetarische Hauptgerichte ohne Fleisch und Fisch, mit genug Eiweiß', '🥕', 2),
  ('Superfood', 'Gerichte mit besonders nährstoffreichen Zutaten wie Quinoa, Linsen, Grünkohl, Süßkartoffel, Avocado, Nüssen oder Beeren', '💪', 3),
  ('Einfache Alltagsküche', 'Unkomplizierte Feierabendgerichte mit wenig Abwasch', '🍳', 4)
) as k(name, beschreibung, emoji, position)
where not exists (select 1 from public.entdecken_kategorien e where e.haushalt_id = h.id);
