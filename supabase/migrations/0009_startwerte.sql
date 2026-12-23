-- =====================================================================
-- Küchenwichtel – Startwerte für neue Haushalte
-- Einmal im Supabase SQL Editor ausführen (nach 0008). Mehrfach ausführen
-- schadet nicht.
--
-- Abteilungen und Kategorien bekommt ein neuer Haushalt schon automatisch.
-- Es fehlten zwei Dinge, die bisher nur bestehende Haushalte bekamen:
--   * die Standard-Mischung für den Beilagensalat (0005)
--   * die Kacheln beim Entdecken (0008)
-- Bestehende Haushalte mit eigener Mischung oder eigenen Kacheln bleiben
-- unverändert.
-- =====================================================================

create or replace function public._startwerte_anlegen(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  z record; zid uuid; aid uuid;
begin
  if not exists (select 1 from public.salat_zutaten where haushalt_id = h) then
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
  end if;

  if not exists (select 1 from public.entdecken_kategorien where haushalt_id = h) then
    insert into public.entdecken_kategorien (haushalt_id, name, beschreibung, emoji, position) values
      (h, 'Raffinierte Salate mit Topping', 'Sättigende Salate als Hauptgericht mit Topping wie Lachs, Steak oder Pute, gern auch warm', '🥗', 0),
      (h, 'Leicht, aber vollwertig', 'Leichte Hauptgerichte, die trotzdem richtig satt machen', '🌿', 1),
      (h, 'Vegetarisch', 'Vegetarische Hauptgerichte ohne Fleisch und Fisch, mit genug Eiweiß', '🥕', 2),
      (h, 'Superfood', 'Gerichte mit besonders nährstoffreichen Zutaten wie Quinoa, Linsen, Grünkohl, Süßkartoffel, Avocado, Nüssen oder Beeren', '💪', 3),
      (h, 'Einfache Alltagsküche', 'Unkomplizierte Feierabendgerichte mit wenig Abwasch', '🍳', 4);
  end if;
end $$;

revoke execute on function public._startwerte_anlegen(uuid) from public, anon, authenticated;

-- Wie in 0001, neu ist nur der Aufruf von _startwerte_anlegen am Ende
create or replace function public.haushalt_anlegen(p_name text, p_anzeigename text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.mitglieder where user_id = auth.uid()) then
    raise exception 'Du gehörst schon zu einem Haushalt';
  end if;

  insert into public.haushalte (name) values (trim(p_name)) returning id into h;
  insert into public.mitglieder (haushalt_id, user_id, anzeigename)
    values (h, auth.uid(), trim(p_anzeigename));

  -- Typische Abteilungen als Startpunkt (später frei sortierbar)
  insert into public.abteilungen (haushalt_id, name, reihenfolge)
  select h, a.name, a.nr from (values
    ('Obst & Gemüse', 1), ('Brot & Backwaren', 2), ('Kühlregal', 3),
    ('Fleisch & Fisch', 4), ('Nudeln, Reis & Getreide', 5), ('Konserven & Gläser', 6),
    ('Gewürze & Backzutaten', 7), ('Tiefkühl', 8), ('Getränke', 9),
    ('Drogerie & Haushalt', 10), ('Sonstiges', 11)
  ) as a(name, nr);

  perform public._startwerte_anlegen(h);
  return h;
end $$;

-- Haushalte nachziehen, die zwischenzeitlich ohne beides angelegt wurden
select public._startwerte_anlegen(h.id) from public.haushalte h
where not exists (select 1 from public.salat_zutaten s where s.haushalt_id = h.id)
  and not exists (select 1 from public.entdecken_kategorien e where e.haushalt_id = h.id);
