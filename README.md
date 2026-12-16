# 🍅 Unser Essensplaner

Web-App für unseren Haushalt: Wochenplan, Rezeptsammlung und Einkaufsliste.
Installierbar auf Android (Handy/Tablet) und nutzbar am PC.

**Technik:** React + Vite (TypeScript), Supabase (Datenbank + Login, EU), Cloudflare Pages (Hosting), PWA.

## Module

| Stufe | Modul | Stand |
|---|---|---|
| 1 | 0 Fundament: Gerüst, Login, Haushalt, Datenbank, installierbar | ✅ |
| 1 | 1 Rezeptsammlung: Liste, Suche/Filter, Ansicht mit Portionen-Umrechner, Formular, Foto, Kategorien | ✅ |
| 1 | 2 Wochenplaner | ⏳ |
| 1 | 3 Einkaufsliste | ⏳ |
| 2 | 4 Bewertungen · 5 KI · 6 Gesundheit | später |
| 3 | 7 Extras | später |

## Datenbank

Das komplette Schema liegt in [`supabase/migrations/`](supabase/migrations). Jede Datei wird
genau einmal, in Nummernfolge, im Supabase **SQL Editor** ausgeführt.

- Alles gehört einem **Haushalt**. Row Level Security sorgt dafür, dass nur Mitglieder
  ihre Daten sehen; nicht angemeldete Besucher sehen gar nichts.
- Haushalt anlegen bzw. per **Einladungscode** beitreten geht nur über die Funktionen
  `haushalt_anlegen` und `haushalt_beitreten`.
- Modul 1 (`0002_rezeptsammlung.sql`): `kategorien` (feste Kategorien, pro Haushalt erweiterbar),
  `rezept_kategorien`, Foto-Ablage `rezeptfotos` (privat), Funktion `rezept_speichern(jsonb)`.
- `supabase/daten/startpaket.sql` spielt die ersten Rezepte ein (überspringt vorhandene).
- Tabellen: `haushalte`, `mitglieder`, `abteilungen`, `zutaten` (zentraler Katalog, mit
  `grundvorrat`), `rezepte`, `rezept_zutaten`, `plan_eintraege`, `einkaufsposten`
  (mit Herkunft `plan_eintrag_id`).

## Einrichtung (einmalig)

1. **Supabase-Projekt** anlegen (Region Frankfurt), SQL aus `supabase/migrations/` ausführen.
2. Unter *Authentication → Sign In / Providers* „Allow new users to sign up“ **ausschalten**.
3. Unter *Authentication → Users → Add user → Create new user* die Konten anlegen
   (mit „Auto Confirm User“). Passwort ändert jede Person danach in der App unter „Mehr“.
4. **Cloudflare Pages** mit diesem Repository verbinden: Build-Befehl `npm run build`,
   Ausgabeordner `dist`, Umgebungsvariablen `VITE_SUPABASE_URL` und
   `VITE_SUPABASE_PUBLISHABLE_KEY` (siehe `.env.example`).

Der Publishable Key darf im Browser stehen. Geheime Schlüssel (Secret Key, später der
Claude-API-Schlüssel) gehören **nie** in dieses Repository oder in `VITE_`-Variablen.

## Lokal entwickeln

```bash
npm install
cp .env.example .env.local   # Werte eintragen
npm run dev
```
