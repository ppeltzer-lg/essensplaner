-- =====================================================================
-- Unser Essensplaner – Einkaufsliste (Modul 3)
-- Einmal im Supabase SQL Editor ausführen (nach 0004).
--
-- Die Liste selbst wird nicht gespeichert, sondern immer frisch aus dem
-- Plan der nächsten 5 Tage berechnet. Gespeichert wird nur, was ihr damit
-- macht:
--   * Haken („im Wagen“) und „haben wir schon“ – je Plan-Tag und Zutat.
--     Tauscht ihr ein Gericht oder ändert die Personen, merkt die App das.
--   * eigene Zusätze wie „Klopapier“ und Vorrat, der leer ist.
--   * eure Beilagensalat-Mischung (Mengen für 2 Personen).
-- =====================================================================

-- ---------- Einkaufsposten erweitern ---------------------------------

alter table public.einkaufsposten
  add column if not exists quelle     text check (quelle in ('rezept', 'salat')),  -- leer = eigener Zusatz
  add column if not exists rezept_id  uuid references public.rezepte(id) on delete cascade,
  add column if not exists mengen     jsonb not null default '{}',                -- {"g": 450, "Stück": 2}
  add column if not exists vorhanden  boolean not null default false;             -- „haben wir schon“

-- Pro Plan-Tag, Zutat und Herkunft genau ein Haken
create unique index if not exists einkaufsposten_haken
  on public.einkaufsposten (plan_eintrag_id, zutat_id, quelle);

-- ---------- Beilagensalat-Mischung -----------------------------------

create table if not exists public.salat_zutaten (
  id           uuid primary key default gen_random_uuid(),
  haushalt_id  uuid not null references public.haushalte(id) on delete cascade,
  zutat_id     uuid not null references public.zutaten(id) on delete cascade,
  menge        numeric check (menge is null or menge > 0),   -- für 2 Personen
  einheit      text,
  position     int not null default 0,
  unique (haushalt_id, zutat_id)
);

alter table public.salat_zutaten enable row level security;
drop policy if exists "Nur eigener Haushalt" on public.salat_zutaten;
create policy "Nur eigener Haushalt" on public.salat_zutaten
  for all to authenticated
  using (public.ist_mitglied(haushalt_id)) with check (public.ist_mitglied(haushalt_id));
grant select, insert, update, delete on public.salat_zutaten to authenticated;
revoke all on public.salat_zutaten from anon;

-- Standard-Mischung für jeden Haushalt, der noch keine hat
-- (Blattsalat, Gurke, Cherrytomaten – in der App unter „Mehr“ anpassbar)
do $$
declare
  h uuid; zid uuid; aid uuid; z record;
begin
  for h in select id from public.haushalte
           where not exists (select 1 from public.salat_zutaten s where s.haushalt_id = haushalte.id) loop
    select id into aid from public.abteilungen where haushalt_id = h and name = 'Obst & Gemüse';
    for z in select * from (values
      ('Blattsalat (gemischt)', 0.5::numeric, 'Packung', 1),
      ('Salatgurke',            0.5::numeric, 'Stück',   2),
      ('Cherrytomaten',         125::numeric, 'g',       3)
    ) as t(name, menge, einheit, pos) loop
      select id into zid from public.zutaten where haushalt_id = h and lower(name) = lower(z.name);
      if zid is null then
        insert into public.zutaten (haushalt_id, name, einheit, abteilung_id)
          values (h, z.name, z.einheit, aid) returning id into zid;
      end if;
      insert into public.salat_zutaten (haushalt_id, zutat_id, menge, einheit, position)
        values (h, zid, z.menge, z.einheit, z.pos) on conflict do nothing;
    end loop;
  end loop;
end $$;

-- ---------- Haken setzen und lösen (auch gesammelt nach Offline) -----
-- p = [ { "plan_eintrag_id", "zutat_id", "quelle", "rezept_id", "mengen",
--         "status": "gekauft" | "vorhanden" | null } ]   null = Haken weg

create or replace function public.einkauf_markieren(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  x jsonb;
  h uuid := public.mein_haushalt();
begin
  if h is null then raise exception 'Kein Haushalt'; end if;
  for x in select * from jsonb_array_elements(coalesce(p, '[]')) loop
    if x->>'status' is null then
      delete from public.einkaufsposten
       where plan_eintrag_id = (x->>'plan_eintrag_id')::uuid
         and zutat_id = (x->>'zutat_id')::uuid
         and quelle = x->>'quelle';
    else
      insert into public.einkaufsposten
        (haushalt_id, plan_eintrag_id, zutat_id, quelle, rezept_id, mengen, abgehakt, abgehakt_am, vorhanden)
      values
        (h, (x->>'plan_eintrag_id')::uuid, (x->>'zutat_id')::uuid, x->>'quelle',
         nullif(x->>'rezept_id', '')::uuid, coalesce(x->'mengen', '{}'), true, now(), x->>'status' = 'vorhanden')
      on conflict (plan_eintrag_id, zutat_id, quelle) do update set
        rezept_id = excluded.rezept_id, mengen = excluded.mengen, abgehakt = true,
        abgehakt_am = now(), vorhanden = excluded.vorhanden;
    end if;
  end loop;
end $$;

revoke execute on function public.einkauf_markieren(jsonb) from public, anon;
grant execute on function public.einkauf_markieren(jsonb) to authenticated;

-- ---------- Live-Abgleich zwischen euren Handys ----------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'einkaufsposten') then
      alter publication supabase_realtime add table public.einkaufsposten;
    end if;
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'plan_eintraege') then
      alter publication supabase_realtime add table public.plan_eintraege;
    end if;
  end if;
end $$;
