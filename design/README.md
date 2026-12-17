# Küchenwichtel-Figur

Die Figur und die App-Symbole sind als SVG aus kleinen Python-Skripten entstanden
(gewählt: der Topfgucker mit Kochmütze).

- `wichtel-grundformen.py` – Grundformen, Farben, Kochlöffel
- `wichtel-muetzen.py` – Topfgucker mit allen Mützen-Varianten
- `wichtel-symbole.py` – erzeugt `src/assets/kuechenwichtel.svg`, `public/favicon.svg` und die SVG-Vorlagen der PNG-Symbole

Die Skripte erwarten sich gegenseitig unter `/tmp/wichtel/` (Pfade oben in den Dateien anpassen).
Die PNGs (`pwa-192`, `pwa-512`, `pwa-maskable-512`, `apple-touch-icon`) wurden aus den SVGs im Browser gerendert.
