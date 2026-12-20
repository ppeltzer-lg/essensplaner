// Rezept mit Claude auslesen (Foto einer Kochbuchseite, Zettel oder Seitentext)
import Anthropic from '@anthropic-ai/sdk'
import type { Kosten } from '../shared/entdecken'
import { IMPORT_EINHEITEN, type ImportKatalog, type KiRezept } from '../shared/rezept-import'
import { addiere, leer } from './kosten'

export const MODELL = 'claude-opus-5-5'
/** Für einfache Aufgaben (Suchen, Übersetzen von schon strukturierten Rezepten): ein Vielfaches günstiger */
export const KLEINES_MODELL = 'claude-haiku-5-5'

const zahlOderNull = { anyOf: [{ type: 'number' }, { type: 'null' }] }
const ganzOderNull = { anyOf: [{ type: 'integer' }, { type: 'null' }] }

function schema(k: ImportKatalog) {
  const alleKategorien = [...k.kategorien.basis, ...k.kategorien.eiweiss, ...k.kategorien.zubereitung, ...k.kategorien.gerichtsart]
  return {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'beschreibung', 'portionen', 'zeit_minuten', 'ruhezeit_minuten', 'mahlzeit', 'aufwand', 'umfang',
      'aufwaermbar', 'zutaten', 'schritte', 'kategorien', 'schlagworte', 'hinweis'],
    properties: {
      name: { type: 'string' },
      beschreibung: { type: 'string' },
      portionen: ganzOderNull,
      zeit_minuten: ganzOderNull,
      ruhezeit_minuten: ganzOderNull,
      mahlzeit: { type: 'string', enum: ['hauptgericht', 'fruehstueck', 'snack', 'getraenk'] },
      aufwand: { type: 'string', enum: ['simpel', 'mittel', 'aufwaendig'] },
      umfang: { type: 'string', enum: ['leicht', 'vollwertig'] },
      aufwaermbar: { type: 'boolean' },
      zutaten: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['menge', 'einheit', 'name', 'notiz', 'original', 'abteilung', 'grundvorrat'],
          properties: {
            menge: zahlOderNull,
            einheit: { anyOf: [{ type: 'string', enum: [...IMPORT_EINHEITEN] }, { type: 'null' }] },
            name: { type: 'string' },
            notiz: { type: 'string' },
            original: { type: 'string' },
            abteilung: { type: 'string', enum: k.abteilungen.length ? k.abteilungen : ['Sonstiges'] },
            grundvorrat: { type: 'boolean' },
          },
        },
      },
      schritte: { type: 'array', items: { type: 'string' } },
      kategorien: { type: 'array', items: alleKategorien.length ? { type: 'string', enum: [...new Set(alleKategorien)] } : { type: 'string' } },
      schlagworte: { type: 'array', items: { type: 'string' } },
      hinweis: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    },
  }
}

function anweisung(k: ImportKatalog): string {
  return `Du liest Rezepte für die Küchenwichtel-App eines deutschen Haushalts aus und gibst sie strukturiert zurück.
Antworte immer auf Deutsch. Übersetze fremdsprachige Rezepte.

Zutaten:
- "name": Gibt es die Zutat im Katalog unten, übernimm den Katalognamen exakt (Schreibweise wie dort). Sonst ein kurzer deutscher Name im Singular, so wie man ihn auf einen Einkaufszettel schreibt (z. B. "Zwiebel", "Passierte Tomaten", "Hähnchenbrustfilet").
- "einheit" nur aus: ${IMPORT_EINHEITEN.join(', ')}. Ohne Einheit (z. B. "2 Eier") → einheit "Stück".
- Umrechnen: Tasse/Cup → bei Flüssigkeit 250 ml, sonst in g (Mehl 125 g, Zucker 200 g, Reis 190 g, Haferflocken 90 g, sonst sinnvoll schätzen). Handvoll → g (Blattgemüse/Kräuter ca. 30 g, Nüsse ca. 30 g). Zehe → Stück mit notiz "Zehe". Messerspitze → Prise. Becher → g oder ml laut Packungsgröße (z. B. Sahne/Schmand 200 g). Scheibe → Stück. Unzen/Pfund/°F → metrisch.
- Mengen als Zahl (½ → 0.5). "nach Belieben", "etwas", "n. B." → menge null, notiz "nach Belieben".
- Zusätze wie "gewürfelt", "rot", "frisch", "(400 g)" kommen in "notiz". "original" = die Zeile genau so, wie sie in der Quelle steht.
- Ist eine Zutat in deutschen Supermärkten schwer zu bekommen, nenne in "notiz" einen gängigen Ersatz (z. B. "Ersatz: Petersilie") und erwähne das im "hinweis".
- "abteilung": wo man es im Supermarkt findet. "grundvorrat": true nur für Dinge, die man fast immer im Haus hat (Salz, Pfeffer, Öl, Zucker, Mehl, Wasser, getrocknete Standardgewürze, Brühe-Pulver).

Weiteres:
- "portionen": laut Quelle; fehlt die Angabe, schätze sie und erwähne das in "hinweis".
- "schritte": die Zubereitung in sinnvollen, vollständigen Schritten, nah am Originaltext; keine Nummern voranstellen.
- "zeit_minuten": Gesamtzeit inkl. Garen; "ruhezeit_minuten" nur bei echter Wartezeit (Marinieren, Gehen lassen, Kühlen).
- "aufwand": simpel (≤ 30 Min. aktiv, wenige Schritte), mittel, aufwaendig. "umfang": leicht (Salat, Suppe, kleine Mahlzeit) oder vollwertig.
- "aufwaermbar": true, wenn es am nächsten Tag aufgewärmt gut schmeckt (Eintopf, Curry, Auflauf, Chili …).
- "kategorien": aus den festen Listen unten. Je Gruppe meist genau eine passende, bei Bedarf auch zwei. Bei Eiweißquelle ohne Fleisch/Fisch zusätzlich "rein vegetarisch" bzw. "vegan", falls passend.
- "schlagworte": 0–4 freie Schlagworte (Küche, Anlass, Saison), klein geschrieben, z. B. "italienisch", "sommer".
- "beschreibung": ein kurzer Satz, wie das Gericht ist (oder leer).
- "hinweis": null, wenn alles klar war. Sonst ein kurzer Satz, was unsicher ist (z. B. unleserliche Handschrift, geschätzte Mengen). Unleserliche Stellen im Text mit [?] markieren, nichts erfinden.
- Ist kein Rezept zu erkennen, gib name "" und einen "hinweis" zurück, warum.

Feste Kategorien:
- Basis: ${k.kategorien.basis.join(', ')}
- Eiweißquelle: ${k.kategorien.eiweiss.join(', ')}
- Zubereitung: ${k.kategorien.zubereitung.join(', ')}
- Gerichtsart: ${k.kategorien.gerichtsart.join(', ')}

Zutaten-Katalog des Haushalts:
${k.zutaten.join(', ') || '(noch leer)'}`
}

export async function rezeptMitClaude(
  schluessel: string,
  katalog: ImportKatalog,
  inhalt: Anthropic.Beta.BetaContentBlockParam[],
  modell: string = MODELL,
): Promise<{ rezept: KiRezept; kosten: Kosten }> {
  const client = new Anthropic({ apiKey: schluessel, maxRetries: 1 })
  const antwort = await client.beta.messages.create({
    model: modell,
    max_tokens: 16000,
    // Haiku kennt keine Ausweichmodelle, die großen Modelle schon
    ...(modell === MODELL ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: schema(katalog) } },
    system: anweisung(katalog),
    messages: [{ role: 'user', content: inhalt }],
  })
  if (antwort.stop_reason === 'refusal') throw new Error('Claude konnte dieses Rezept nicht auslesen.')
  if (antwort.stop_reason === 'max_tokens') throw new Error('Das Rezept war zu lang zum Auslesen.')
  const text = antwort.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  return { rezept: JSON.parse(text) as KiRezept, kosten: addiere(leer(modell), antwort) }
}
