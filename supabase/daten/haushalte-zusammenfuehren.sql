-- =====================================================================
-- Küchenwichtel / Essensplaner – ZUSAMMENFÜHREN zu einem Haushalt
-- Komplett einfügen, NICHTS markieren, Run. Läuft ganz oder gar nicht:
-- bei einem Fehler bleibt alles, wie es war.
--
-- Was passiert:
--   * Ziel ist der ZUERST angelegte Haushalt (Name + Code bleiben).
--   * Alle Personen aus den anderen Haushalten ziehen dorthin um.
--   * Eigene Rezepte, Plan-Tage, Bewertungen, Einkaufs-Haken, Zutaten,
--     Abteilungen und Schlagwort-Kategorien ziehen mit um.
--   * Doppelte Rezepte (gleicher Name, z. B. aus dem Startpaket) werden
--     nur einmal behalten. Unterscheiden sich die beiden aber (z. B. eine
--     wurde bearbeitet), bleiben beide – die zweite mit Namen dahinter.
--   * Gibt es denselben Tag in beiden Plänen, gilt der Ziel-Haushalt;
--     was dort fehlt (Gericht, Schicht …), kommt aus dem anderen.
--   * Danach wird der leere, doppelte Haushalt gelöscht.
-- Am Ende seht ihr dieselbe Übersicht wie beim Prüfen – nur noch 1 Zeile.
-- =====================================================================

-- Fingerabdruck eines Rezepts: alles, was man darin ändern kann
create or replace function pg_temp.rezept_inhalt(rid uuid) returns text
language sql stable as $f$
  select concat_ws(' | ', r.beschreibung, r.aufwand, r.umfang, r.aufwaermbar, r.zeit_minuten,
           r.ruhezeit_minuten, r.grundportionen, r.mahlzeit, r.quelle, r.foto_url is not null,
           r.schritte::text, (select string_agg(x, ',' order by x) from unnest(r.schlagworte) x),
           (select string_agg(lower(t.name) || ':' || coalesce(rz.menge::text, '') || ':' ||
                              coalesce(rz.einheit, '') || ':' || coalesce(rz.notiz, ''), ',' order by lower(t.name), rz.menge)
              from public.rezept_zutaten rz join public.zutaten t on t.id = rz.zutat_id
             where rz.rezept_id = r.id),
           (select string_agg(k.gruppe || ':' || lower(k.name), ',' order by k.gruppe, lower(k.name))
              from public.rezept_kategorien rk join public.kategorien k on k.id = rk.kategorie_id
             where rk.rezept_id = r.id))
    from public.rezepte r where r.id = rid
$f$;

do $$
declare
  z uuid;          -- Ziel-Haushalt
  q uuid;          -- Haushalt, der aufgelöst wird
begin
  select id into z from public.haushalte order by erstellt_am, id limit 1;
  if z is null or (select count(*) from public.haushalte) < 2 then
    raise notice 'Es gibt nur einen Haushalt – nichts zu tun.';
    return;
  end if;

  -- Prüf-Trigger kurz aus, weil Zeilen während des Umzugs kurz „zwischen“ Haushalten stehen
  alter table public.plan_eintraege disable trigger plan_reste_pruefen;
  alter table public.bewertungen    disable trigger bewertung_pruefen;

  for q in select id from public.haushalte where id <> z order by erstellt_am loop

    -- ---------- Abteilungen (gleicher Name = dieselbe) ----------
    create temp table m_abt on commit drop as
      select a.id as alt, (select x.id from public.abteilungen x
                            where x.haushalt_id = z and x.name = a.name) as neu
        from public.abteilungen a where a.haushalt_id = q;
    update public.abteilungen set haushalt_id = z
     where id in (select alt from m_abt where neu is null);
    update m_abt set neu = alt where neu is null;

    -- ---------- Schlagwort-Kategorien ----------
    create temp table m_kat on commit drop as
      select k.id as alt, (select x.id from public.kategorien x
                            where x.haushalt_id = z and x.gruppe = k.gruppe
                              and lower(x.name) = lower(k.name)) as neu
        from public.kategorien k where k.haushalt_id = q;
    update public.kategorien set haushalt_id = z
     where id in (select alt from m_kat where neu is null);
    update m_kat set neu = alt where neu is null;

    -- ---------- Zutaten ----------
    create temp table m_zut on commit drop as
      select t.id as alt, (select x.id from public.zutaten x
                            where x.haushalt_id = z and lower(x.name) = lower(t.name)) as neu
        from public.zutaten t where t.haushalt_id = q;
    update public.zutaten t set haushalt_id = z,
           abteilung_id = (select neu from m_abt where alt = t.abteilung_id)
     where id in (select alt from m_zut where neu is null);
    update m_zut set neu = alt where neu is null;

    -- ---------- Rezepte ----------
    -- neu = gleichnamiges Rezept im Ziel; inhaltsgleiche Kopien werden darauf umgebogen
    create temp table m_rez on commit drop as
      select r.id as alt,
             (select x.id from public.rezepte x
               where x.haushalt_id = z and lower(trim(x.name)) = lower(trim(r.name))
               order by x.erstellt_am limit 1) as neu,
             false as bearbeitet
        from public.rezepte r where r.haushalt_id = q;
    update m_rez set bearbeitet = pg_temp.rezept_inhalt(alt) is distinct from pg_temp.rezept_inhalt(neu)
     where neu is not null;
    -- bearbeitete Doppel behalten, mit Namen der Person dahinter
    update public.rezepte r
       set name = left(r.name || ' (' || coalesce((select m.anzeigename from public.mitglieder m
                   where m.user_id = r.erstellt_von),
                  (select m.anzeigename from public.mitglieder m where m.haushalt_id = q
                    order by m.beigetreten_am limit 1), 'zweite Fassung') || ')', 120)
     where r.id in (select alt from m_rez where neu is not null and bearbeitet);
    update m_rez set neu = null where bearbeitet;
    -- eigene (und bearbeitete) Rezepte ziehen um
    update public.rezepte set haushalt_id = z where id in (select alt from m_rez where neu is null);
    update public.rezept_zutaten rz set zutat_id = m.neu
      from m_zut m, m_rez r
     where rz.zutat_id = m.alt and rz.rezept_id = r.alt and r.neu is null;
    update public.rezept_kategorien rk set kategorie_id = m.neu
      from m_kat m, m_rez r
     where rk.kategorie_id = m.alt and rk.rezept_id = r.alt and r.neu is null;
    update m_rez set neu = alt where neu is null;

    -- ---------- Plan-Tage ----------
    -- m_tag: gleicher Tag in beiden Plänen; uebernommen = Ziel-Tag war leer und bekommt das Gericht aus q
    create temp table m_tag on commit drop as
      select pq.id as alt, pz.id as neu, (pz.rezept_id is null and pq.rezept_id is not null) as uebernommen
        from public.plan_eintraege pq join public.plan_eintraege pz on pz.datum = pq.datum
       where pq.haushalt_id = q and pz.haushalt_id = z;
    -- Tage, die es in beiden gibt: zusammenlegen. Was im Ziel steht, bleibt;
    -- Lücken (kein Gericht, keine Schicht …) füllt der andere Haushalt.
    update public.plan_eintraege pz set
      rezept_id     = coalesce(pz.rezept_id, (select neu from m_rez where alt = pq.rezept_id)),
      personen      = case when pz.rezept_id is null and pq.rezept_id is not null then pq.personen else pz.personen end,
      beilagensalat = case when pz.rezept_id is null and pq.rezept_id is not null then pq.beilagensalat else pz.beilagensalat end,
      doppelt       = case when pz.rezept_id is null and pq.rezept_id is not null then pq.doppelt else pz.doppelt end,
      schicht       = coalesce(pz.schicht, pq.schicht),
      aufwand       = coalesce(pz.aufwand, pq.aufwand),
      umfang        = coalesce(pz.umfang, pq.umfang),
      cheat_day     = pz.cheat_day or pq.cheat_day,
      notiz         = coalesce(pz.notiz, pq.notiz)
      from public.plan_eintraege pq
     where pz.haushalt_id = z and pq.haushalt_id = q and pq.datum = pz.datum;
    create temp table m_plan on commit drop as
      select p.id from public.plan_eintraege p
       where p.haushalt_id = q
         and not exists (select 1 from public.plan_eintraege x where x.haushalt_id = z and x.datum = p.datum);
    update public.plan_eintraege p
       set haushalt_id = z,
           rezept_id = (select neu from m_rez where alt = p.rezept_id)
     where p.id in (select id from m_plan);
    update public.plan_eintraege p
       set reste_von = (select t.neu from m_tag t where t.alt = p.reste_von and t.uebernommen)
     where p.id in (select id from m_plan) and p.reste_von is not null
       and p.reste_von not in (select id from m_plan);

    -- ---------- Einkaufsliste (Haken, eigene Zusätze) ----------
    update public.einkaufsposten e
       set haushalt_id = z,
           zutat_id  = (select neu from m_zut where alt = e.zutat_id),
           rezept_id = (select neu from m_rez where alt = e.rezept_id)
     where e.haushalt_id = q
       and (e.plan_eintrag_id is null or e.plan_eintrag_id in (select id from m_plan));
    -- Haken eines Tages, dessen Gericht ins Ziel übernommen wurde, wandern mit
    update public.einkaufsposten e
       set haushalt_id = z, plan_eintrag_id = t.neu,
           zutat_id  = (select neu from m_zut where alt = e.zutat_id),
           rezept_id = (select neu from m_rez where alt = e.rezept_id)
      from m_tag t
     where e.haushalt_id = q and e.plan_eintrag_id = t.alt and t.uebernommen
       and not exists (select 1 from public.einkaufsposten x where x.plan_eintrag_id = t.neu);

    -- ---------- Beilagensalat: nur übernehmen, wenn das Ziel noch keinen hat ----------
    if not exists (select 1 from public.salat_zutaten where haushalt_id = z) then
      update public.salat_zutaten s
         set haushalt_id = z, zutat_id = (select neu from m_zut where alt = s.zutat_id)
       where s.haushalt_id = q;
    end if;

    -- ---------- Bewertungen ----------
    update public.bewertungen b
       set haushalt_id = z,
           rezept_id = (select neu from m_rez where alt = b.rezept_id),
           plan_eintrag_id = case
             when b.plan_eintrag_id in (select id from m_plan) then b.plan_eintrag_id
             when not exists (select 1 from public.bewertungen x
                               join m_tag t on t.neu = x.plan_eintrag_id where t.alt = b.plan_eintrag_id)
               then (select t.neu from m_tag t where t.alt = b.plan_eintrag_id and t.uebernommen) end
     where b.haushalt_id = q;

    -- ---------- Personen ziehen um ----------
    update public.mitglieder set haushalt_id = z where haushalt_id = q;

    -- ---------- Rest (nur noch Doppeltes) aufräumen ----------
    delete from public.rezepte where haushalt_id = q;
    delete from public.haushalte where id = q;

    drop table m_abt, m_kat, m_zut, m_rez, m_plan, m_tag;
  end loop;

  alter table public.plan_eintraege enable trigger plan_reste_pruefen;
  alter table public.bewertungen    enable trigger bewertung_pruefen;
end $$;

-- Fotos umgezogener Rezepte liegen noch im Ordner des alten Haushalts:
-- lesbar für alle, deren Haushalt ein Rezept mit genau diesem Foto hat.
drop policy if exists "Rezeptfotos: Fotos eigener Rezepte lesen" on storage.objects;
create policy "Rezeptfotos: Fotos eigener Rezepte lesen" on storage.objects
  for select to authenticated
  using (bucket_id = 'rezeptfotos' and exists (
    select 1 from public.rezepte r
     where r.foto_url = objects.name and public.ist_mitglied(r.haushalt_id)));
drop policy if exists "Rezeptfotos: Fotos eigener Rezepte löschen" on storage.objects;
create policy "Rezeptfotos: Fotos eigener Rezepte löschen" on storage.objects
  for delete to authenticated
  using (bucket_id = 'rezeptfotos' and exists (
    select 1 from public.rezepte r
     where r.foto_url = objects.name and public.ist_mitglied(r.haushalt_id)));

-- Ergebnis
select
  h.name as haushalt, h.einladungscode as code,
  (select string_agg(m.anzeigename || ' (' || u.email || ')', ', ' order by m.beigetreten_am)
     from public.mitglieder m join auth.users u on u.id = m.user_id
    where m.haushalt_id = h.id) as mitglieder,
  (select count(*) from public.rezepte r where r.haushalt_id = h.id)        as rezepte,
  (select count(*) from public.plan_eintraege p where p.haushalt_id = h.id) as plan_tage,
  (select count(*) from public.bewertungen b where b.haushalt_id = h.id)    as bewertungen
from public.haushalte h order by h.erstellt_am;
