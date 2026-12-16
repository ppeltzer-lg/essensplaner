-- =====================================================================
-- Unser Essensplaner – Modul 1: Rezeptsammlung
-- Einmal komplett im Supabase SQL Editor ausführen (nach 0001).
--
-- Neu:
--   • feste Kategorien (Basis, Eiweißquelle, Zubereitung, Gerichtsart),
--     pro Haushalt erweiterbar über die Einstellungen
--   • Zuordnung Rezept ↔ Kategorie
--   • Ruhezeit am Rezept (z. B. Teig gehen lassen, Salat ziehen lassen)
--   • Foto-Ablage „rezeptfotos“ (privat, nur der eigene Haushalt)
--   • rezept_speichern(): speichert ein Rezept samt Zutaten und
--     Kategorien in einem Rutsch (alles oder nichts)
-- =====================================================================

-- ---------- Kategorien -------------------------------------------------

create table public.kategorien (
  id           uuid primary key default gen_random_uuid(),
  haushalt_id  uuid not null references public.haushalte(id) on delete cascade,
  gruppe       text not null check (gruppe in ('basis', 'eiweiss', 'zubereitung', 'gerichtsart')),
  name         text not null check (length(trim(name)) between 1 and 40),
  reihenfolge  int  not null default 0
);
create unique index kategorien_name_je_gruppe on public.kategorien (haushalt_id, gruppe, lower(name));

create table public.rezept_kategorien (
  rezept_id     uuid not null references public.rezepte(id) on delete cascade,
  kategorie_id  uuid not null references public.kategorien(id) on delete cascade,
  primary key (rezept_id, kategorie_id)
);
create index rezept_kategorien_kategorie on public.rezept_kategorien (kategorie_id);

alter table public.rezepte add column ruhezeit_minuten int
  check (ruhezeit_minuten is null or ruhezeit_minuten between 1 and 4320);

alter table public.kategorien        enable row level security;
alter table public.rezept_kategorien enable row level security;

create policy "Nur eigener Haushalt" on public.kategorien
  for all to authenticated
  using (public.ist_mitglied(haushalt_id)) with check (public.ist_mitglied(haushalt_id));

create policy "Nur eigener Haushalt" on public.rezept_kategorien
  for all to authenticated
  using (exists (select 1 from public.rezepte r where r.id = rezept_id and public.ist_mitglied(r.haushalt_id)))
  with check (
    exists (select 1 from public.rezepte r where r.id = rezept_id and public.ist_mitglied(r.haushalt_id))
    and exists (select 1 from public.kategorien k where k.id = kategorie_id and public.ist_mitglied(k.haushalt_id))
  );

grant select, insert, update, delete on public.kategorien, public.rezept_kategorien to authenticated;
revoke all on public.kategorien, public.rezept_kategorien from anon;

-- Startliste der Kategorien für einen Haushalt
create function public._kategorien_anlegen(h uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.kategorien (haushalt_id, gruppe, name, reihenfolge)
  select h, k.gruppe, k.name, k.nr from (values
    ('basis', 'Nudeln', 1), ('basis', 'Reis', 2), ('basis', 'Kartoffeln', 3), ('basis', 'Brot', 4),
    ('basis', 'Couscous/Bulgur', 5), ('basis', 'Quinoa', 6), ('basis', 'Gnocchi', 7), ('basis', 'Spätzle', 8),
    ('basis', 'Wraps/Tortilla', 9), ('basis', 'ohne Beilage', 10),
    ('eiweiss', 'Rind', 1), ('eiweiss', 'Schwein', 2), ('eiweiss', 'Geflügel', 3), ('eiweiss', 'Hack', 4),
    ('eiweiss', 'Wurst', 5), ('eiweiss', 'Fisch', 6), ('eiweiss', 'Meeresfrüchte', 7), ('eiweiss', 'Ei', 8),
    ('eiweiss', 'Hülsenfrüchte', 9), ('eiweiss', 'Tofu', 10), ('eiweiss', 'Käse/Milchprodukte', 11),
    ('eiweiss', 'rein vegetarisch', 12), ('eiweiss', 'vegan', 13),
    ('zubereitung', 'Pfanne', 1), ('zubereitung', 'Ofen', 2), ('zubereitung', 'Topf/Eintopf', 3),
    ('zubereitung', 'Auflauf', 4), ('zubereitung', 'Grill', 5), ('zubereitung', 'Airfryer', 6),
    ('zubereitung', 'Slow Cooker', 7), ('zubereitung', 'Wok', 8), ('zubereitung', 'ohne Kochen', 9),
    ('gerichtsart', 'Suppe', 1), ('gerichtsart', 'Salat', 2), ('gerichtsart', 'Bowl', 3),
    ('gerichtsart', 'Pasta-Gericht', 4), ('gerichtsart', 'Curry', 5), ('gerichtsart', 'Burger/Sandwich', 6),
    ('gerichtsart', 'Pizza/Flammkuchen', 7), ('gerichtsart', 'Auflauf', 8), ('gerichtsart', 'Herzhaftes Gebäck', 9)
  ) as k(gruppe, name, nr)
  on conflict do nothing
$$;

-- Bestehende Haushalte bekommen die Startliste sofort …
select public._kategorien_anlegen(id) from public.haushalte;

-- … neue Haushalte automatisch beim Anlegen
create function public._neuer_haushalt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform public._kategorien_anlegen(new.id); return new; end $$;

create trigger haushalt_kategorien after insert on public.haushalte
  for each row execute function public._neuer_haushalt();

-- ---------- Rezept speichern (alles in einem Schritt) -----------------
--
-- p ist ein JSON-Objekt:
-- { "id": null | "<uuid>", "name": "...", "beschreibung", "foto_url", "aufwand", "umfang",
--   "aufwaermbar", "zeit_minuten", "ruhezeit_minuten", "grundportionen", "quelle",
--   "schritte": ["..."], "schlagworte": ["..."], "kategorien": ["<uuid>", ...],
--   "zutaten": [ { "zutat_id": "<uuid>" | null, "name": "...", "menge": 1.5 | null,
--                  "einheit": "g" | null, "notiz": "...",
--                  -- nur für neue Zutaten:
--                  "abteilung": "Obst & Gemüse", "grundvorrat": false } ] }
-- Zutaten ohne zutat_id werden über den Namen im Katalog gesucht und
-- bei Bedarf neu angelegt.

create function public._rezept_speichern(h uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid := nullif(p->>'id', '')::uuid;
  z jsonb;
  zid uuid;
  pos int := 0;
  aid uuid;
begin
  if rid is null then
    insert into public.rezepte (haushalt_id, name) values (h, trim(p->>'name')) returning id into rid;
  elsif not exists (select 1 from public.rezepte where id = rid and haushalt_id = h) then
    raise exception 'Rezept nicht gefunden';
  end if;

  update public.rezepte set
    name             = trim(p->>'name'),
    beschreibung     = nullif(trim(coalesce(p->>'beschreibung', '')), ''),
    foto_url         = nullif(p->>'foto_url', ''),
    aufwand          = coalesce(p->>'aufwand', 'mittel'),
    umfang           = coalesce(p->>'umfang', 'vollwertig'),
    aufwaermbar      = coalesce((p->>'aufwaermbar')::boolean, false),
    zeit_minuten     = nullif(p->>'zeit_minuten', '')::int,
    ruhezeit_minuten = nullif(p->>'ruhezeit_minuten', '')::int,
    grundportionen   = coalesce(nullif(p->>'grundportionen', '')::int, 2),
    quelle           = nullif(trim(coalesce(p->>'quelle', '')), ''),
    schritte         = coalesce(array(select trim(s) from jsonb_array_elements_text(coalesce(p->'schritte', '[]')) s
                                      where trim(s) <> ''), '{}'),
    schlagworte      = coalesce(array(select distinct trim(s) from jsonb_array_elements_text(coalesce(p->'schlagworte', '[]')) s
                                      where trim(s) <> ''), '{}')
  where id = rid;

  -- Zutaten komplett ersetzen
  delete from public.rezept_zutaten where rezept_id = rid;
  for z in select * from jsonb_array_elements(coalesce(p->'zutaten', '[]')) loop
    zid := nullif(z->>'zutat_id', '')::uuid;
    if zid is not null and not exists (select 1 from public.zutaten where id = zid and haushalt_id = h) then
      zid := null;
    end if;
    if zid is null then
      if trim(coalesce(z->>'name', '')) = '' then continue; end if;
      select id into zid from public.zutaten where haushalt_id = h and lower(name) = lower(trim(z->>'name'));
      if zid is null then
        select id into aid from public.abteilungen where haushalt_id = h and name = z->>'abteilung';
        insert into public.zutaten (haushalt_id, name, einheit, abteilung_id, grundvorrat)
        values (h, trim(z->>'name'), coalesce(nullif(z->>'einheit', ''), 'Stück'), aid,
                coalesce((z->>'grundvorrat')::boolean, false))
        returning id into zid;
      end if;
    end if;
    pos := pos + 1;
    insert into public.rezept_zutaten (rezept_id, zutat_id, menge, einheit, notiz, position)
    values (rid, zid, nullif(z->>'menge', '')::numeric, nullif(z->>'einheit', ''),
            nullif(trim(coalesce(z->>'notiz', '')), ''), pos);
  end loop;

  -- Kategorien komplett ersetzen (nur eigene)
  delete from public.rezept_kategorien where rezept_id = rid;
  insert into public.rezept_kategorien (rezept_id, kategorie_id)
  select rid, k.id from public.kategorien k
  where k.haushalt_id = h
    and k.id in (select (x)::uuid from jsonb_array_elements_text(coalesce(p->'kategorien', '[]')) x);

  return rid;
end $$;

-- Aufruf aus der App: immer im eigenen Haushalt
create function public.rezept_speichern(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid := public.mein_haushalt();
begin
  if h is null then raise exception 'Kein Haushalt'; end if;
  return public._rezept_speichern(h, p);
end $$;

revoke execute on function public._kategorien_anlegen(uuid), public._neuer_haushalt(),
                           public._rezept_speichern(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.rezept_speichern(jsonb) from public, anon;
grant execute on function public.rezept_speichern(jsonb) to authenticated;

-- ---------- Foto-Ablage -----------------------------------------------
-- Privater Speicher, Pfad: <haushalt_id>/<datei>.jpg – nur Mitglieder
-- dieses Haushalts dürfen lesen, hochladen, ersetzen und löschen.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rezeptfotos', 'rezeptfotos', false, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

create policy "Rezeptfotos: eigener Haushalt liest" on storage.objects
  for select to authenticated
  using (bucket_id = 'rezeptfotos' and public.ist_mitglied(((storage.foldername(name))[1])::uuid));
create policy "Rezeptfotos: eigener Haushalt lädt hoch" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'rezeptfotos' and public.ist_mitglied(((storage.foldername(name))[1])::uuid));
create policy "Rezeptfotos: eigener Haushalt ersetzt" on storage.objects
  for update to authenticated
  using (bucket_id = 'rezeptfotos' and public.ist_mitglied(((storage.foldername(name))[1])::uuid));
create policy "Rezeptfotos: eigener Haushalt löscht" on storage.objects
  for delete to authenticated
  using (bucket_id = 'rezeptfotos' and public.ist_mitglied(((storage.foldername(name))[1])::uuid));
