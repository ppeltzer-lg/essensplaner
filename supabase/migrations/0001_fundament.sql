-- =====================================================================
-- Unser Essensplaner – Modul 0: Fundament
-- Einmal komplett im Supabase SQL Editor ausführen.
--
-- Grundidee: Alles gehört einem Haushalt. Wer Mitglied ist, sieht und
-- bearbeitet die Daten seines Haushalts – sonst niemand. Das erzwingt die
-- Datenbank selbst (Row Level Security), nicht die App.
-- =====================================================================

-- ---------- Haushalt & Mitglieder ------------------------------------

create table public.haushalte (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(trim(name)) between 1 and 80),
  einladungscode   text not null unique
                   default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  erstellt_am      timestamptz not null default now()
);

create table public.mitglieder (
  haushalt_id  uuid not null references public.haushalte(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  anzeigename  text not null check (length(trim(anzeigename)) between 1 and 40),
  beigetreten_am timestamptz not null default now(),
  primary key (haushalt_id, user_id),
  unique (user_id)               -- eine Person gehört genau zu einem Haushalt
);

-- Hilfsfunktionen für die Zugriffsregeln
create function public.mein_haushalt() returns uuid
language sql stable security definer set search_path = '' as $$
  select haushalt_id from public.mitglieder where user_id = auth.uid()
$$;

create function public.ist_mitglied(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mitglieder
                 where haushalt_id = h and user_id = auth.uid())
$$;

-- ---------- Supermarkt-Abteilungen (pro Haushalt sortierbar) ---------

create table public.abteilungen (
  id           uuid primary key default gen_random_uuid(),
  haushalt_id  uuid not null references public.haushalte(id) on delete cascade,
  name         text not null,
  reihenfolge  int  not null default 0,
  unique (haushalt_id, name)
);

-- ---------- Zentraler Zutatenkatalog ---------------------------------

create table public.zutaten (
  id            uuid primary key default gen_random_uuid(),
  haushalt_id   uuid not null references public.haushalte(id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 80),
  einheit       text not null default 'Stück',   -- Standard-Einheit, z. B. g, ml, Stück
  abteilung_id  uuid references public.abteilungen(id) on delete set null,
  grundvorrat   boolean not null default false,   -- Salz, Öl … landet nicht auf der Einkaufsliste
  erstellt_am   timestamptz not null default now()
);
create unique index zutaten_name_je_haushalt on public.zutaten (haushalt_id, lower(name));

-- ---------- Rezepte ---------------------------------------------------

create table public.rezepte (
  id              uuid primary key default gen_random_uuid(),
  haushalt_id     uuid not null references public.haushalte(id) on delete cascade,
  name            text not null check (length(trim(name)) between 1 and 120),
  beschreibung    text,
  foto_url        text,
  aufwand         text not null default 'mittel'
                  check (aufwand in ('simpel', 'mittel', 'aufwaendig')),
  umfang          text not null default 'vollwertig'
                  check (umfang in ('leicht', 'vollwertig')),
  aufwaermbar     boolean not null default false,
  zeit_minuten    int check (zeit_minuten is null or zeit_minuten between 1 and 1440),
  grundportionen  int not null default 2 check (grundportionen between 1 and 20),
  schritte        text[] not null default '{}',
  schlagworte     text[] not null default '{}',
  quelle          text,
  naehrwerte      jsonb,                          -- kommt mit Modul 5/6
  erstellt_von    uuid references auth.users(id) on delete set null default auth.uid(),
  erstellt_am     timestamptz not null default now(),
  geaendert_am    timestamptz not null default now()
);
create index rezepte_haushalt on public.rezepte (haushalt_id);

create table public.rezept_zutaten (
  id          uuid primary key default gen_random_uuid(),
  rezept_id   uuid not null references public.rezepte(id) on delete cascade,
  zutat_id    uuid not null references public.zutaten(id) on delete restrict,
  menge       numeric check (menge is null or menge > 0),   -- leer = „nach Gefühl“
  einheit     text,                                          -- leer = Einheit der Zutat
  notiz       text,                                          -- z. B. „gewürfelt“
  position    int not null default 0
);
create index rezept_zutaten_rezept on public.rezept_zutaten (rezept_id);
create index rezept_zutaten_zutat  on public.rezept_zutaten (zutat_id);

-- ---------- Wochenplan ------------------------------------------------

create table public.plan_eintraege (
  id              uuid primary key default gen_random_uuid(),
  haushalt_id     uuid not null references public.haushalte(id) on delete cascade,
  datum           date not null,
  rezept_id       uuid references public.rezepte(id) on delete set null,
  personen        int  not null default 2 check (personen between 1 and 20),
  schicht         text check (schicht in ('frei', 'frueh', 'spaet')),
  aufwand         text check (aufwand in ('simpel', 'mittel', 'aufwaendig')),
  umfang          text check (umfang in ('leicht', 'vollwertig')),
  beilagensalat   boolean not null default false,
  cheat_day       boolean not null default false,
  notiz           text,
  geaendert_am    timestamptz not null default now(),
  unique (haushalt_id, datum)          -- Fokus: eine Hauptmahlzeit pro Tag
);

-- ---------- Einkaufsliste --------------------------------------------

create table public.einkaufsposten (
  id               uuid primary key default gen_random_uuid(),
  haushalt_id      uuid not null references public.haushalte(id) on delete cascade,
  zutat_id         uuid references public.zutaten(id) on delete cascade,
  freitext         text,                                   -- eigene Zusätze wie „Klopapier“
  menge            numeric check (menge is null or menge > 0),
  einheit          text,
  plan_eintrag_id  uuid references public.plan_eintraege(id) on delete cascade, -- Herkunft
  abgehakt         boolean not null default false,
  abgehakt_am      timestamptz,
  erstellt_am      timestamptz not null default now(),
  check (zutat_id is not null or length(trim(freitext)) > 0)
);
create index einkaufsposten_haushalt on public.einkaufsposten (haushalt_id);

-- ---------- Automatische Zeitstempel ---------------------------------

create function public.setze_geaendert_am() returns trigger
language plpgsql set search_path = '' as $$
begin new.geaendert_am := now(); return new; end $$;

create trigger rezepte_geaendert before update on public.rezepte
  for each row execute function public.setze_geaendert_am();
create trigger plan_geaendert before update on public.plan_eintraege
  for each row execute function public.setze_geaendert_am();

-- ---------- Zugriffsregeln (Row Level Security) ----------------------

alter table public.haushalte      enable row level security;
alter table public.mitglieder     enable row level security;
alter table public.abteilungen    enable row level security;
alter table public.zutaten        enable row level security;
alter table public.rezepte        enable row level security;
alter table public.rezept_zutaten enable row level security;
alter table public.plan_eintraege enable row level security;
alter table public.einkaufsposten enable row level security;

create policy "Mitglieder sehen ihren Haushalt" on public.haushalte
  for select to authenticated using (public.ist_mitglied(id));
create policy "Mitglieder benennen ihren Haushalt um" on public.haushalte
  for update to authenticated using (public.ist_mitglied(id)) with check (public.ist_mitglied(id));

create policy "Mitglieder sehen einander" on public.mitglieder
  for select to authenticated using (public.ist_mitglied(haushalt_id));
create policy "Eigenen Anzeigenamen ändern" on public.mitglieder
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Alle Haushaltsdaten: lesen, anlegen, ändern, löschen nur im eigenen Haushalt
do $$
declare t text;
begin
  foreach t in array array['abteilungen','zutaten','rezepte','plan_eintraege','einkaufsposten'] loop
    execute format(
      'create policy "Nur eigener Haushalt" on public.%I for all to authenticated
         using (public.ist_mitglied(haushalt_id)) with check (public.ist_mitglied(haushalt_id))', t);
  end loop;
end $$;

create policy "Nur eigener Haushalt" on public.rezept_zutaten
  for all to authenticated
  using (exists (select 1 from public.rezepte r where r.id = rezept_id and public.ist_mitglied(r.haushalt_id)))
  with check (exists (select 1 from public.rezepte r where r.id = rezept_id and public.ist_mitglied(r.haushalt_id)));

-- Nicht angemeldete Besucher bekommen gar nichts
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, delete on public.haushalte, public.mitglieder from authenticated;

-- ---------- Haushalt anlegen / beitreten (nur über diese Funktionen) --

create function public.haushalt_anlegen(p_name text, p_anzeigename text) returns uuid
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

  return h;
end $$;

create function public.haushalt_beitreten(p_code text, p_anzeigename text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.mitglieder where user_id = auth.uid()) then
    raise exception 'Du gehörst schon zu einem Haushalt';
  end if;

  select id into h from public.haushalte where einladungscode = upper(trim(p_code));
  if h is null then raise exception 'Diesen Einladungscode gibt es nicht'; end if;

  insert into public.mitglieder (haushalt_id, user_id, anzeigename)
    values (h, auth.uid(), trim(p_anzeigename));
  return h;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.haushalt_anlegen(text, text),
                          public.haushalt_beitreten(text, text),
                          public.mein_haushalt(),
                          public.ist_mitglied(uuid) to authenticated;
