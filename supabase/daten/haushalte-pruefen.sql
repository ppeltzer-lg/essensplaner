-- =====================================================================
-- Küchenwichtel / Essensplaner – PRÜFEN: Teilt ihr euch einen Haushalt?
-- Ändert NICHTS, zeigt nur an. Komplett einfügen, nichts markieren, Run.
-- =====================================================================
select
  h.name                                   as haushalt,
  h.einladungscode                         as code,
  to_char(h.erstellt_am at time zone 'Europe/Berlin', 'DD.MM. HH24:MI') as angelegt,
  (select string_agg(m.anzeigename || ' (' || u.email || ')', ', ' order by m.beigetreten_am)
     from public.mitglieder m join auth.users u on u.id = m.user_id
    where m.haushalt_id = h.id)            as mitglieder,
  (select count(*) from public.rezepte r where r.haushalt_id = h.id)        as rezepte,
  (select count(*) from public.plan_eintraege p where p.haushalt_id = h.id) as plan_tage,
  (select count(*) from public.bewertungen b where b.haushalt_id = h.id)    as bewertungen,
  (select count(*) from public.einkaufsposten e where e.haushalt_id = h.id) as einkauf
from public.haushalte h
order by h.erstellt_am;
