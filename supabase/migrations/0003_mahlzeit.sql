-- =====================================================================
-- Unser Essensplaner – Mahlzeit-Art für Rezepte
-- Einmal im Supabase SQL Editor ausführen (nach 0002).
--
-- Damit der Wochenplaner später nur Hauptgerichte vorschlägt, bekommt
-- jedes Rezept eine Mahlzeit-Art: Hauptgericht, Frühstück, Snack, Getränk.
-- Alle vorhandenen Rezepte sind automatisch Hauptgerichte.
-- =====================================================================

alter table public.rezepte add column if not exists mahlzeit text not null default 'hauptgericht'
  check (mahlzeit in ('hauptgericht', 'fruehstueck', 'snack', 'getraenk'));

-- rezept_speichern kennt jetzt auch die Mahlzeit-Art
create or replace function public._rezept_speichern(h uuid, p jsonb) returns uuid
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
    mahlzeit         = coalesce(nullif(p->>'mahlzeit', ''), 'hauptgericht'),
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

  delete from public.rezept_kategorien where rezept_id = rid;
  insert into public.rezept_kategorien (rezept_id, kategorie_id)
  select rid, k.id from public.kategorien k
  where k.haushalt_id = h
    and k.id in (select (x)::uuid from jsonb_array_elements_text(coalesce(p->'kategorien', '[]')) x);

  return rid;
end $$;

revoke execute on function public._rezept_speichern(uuid, jsonb) from public, anon, authenticated;
