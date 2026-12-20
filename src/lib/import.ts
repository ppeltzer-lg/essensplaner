// Rezept-Import: Link oder Foto → Entwurf für die Prüfansicht im Rezeptformular
import type { Kosten } from '../../shared/entdecken'
import type { ImportAnfrage, ImportAntwort, ImportKatalog, KiRezept, RohRezept } from '../../shared/rezept-import'
import {
  ladeFotoHoch, ladeRezept, normal, setzeEntwurf, speichereRezept, verkleinereFoto,
  type Aufwand, type Kategorie, type Mahlzeit, type Umfang, type Zutat,
} from './rezepte'
import type { Stammdaten } from './stammdaten'
import { supabase } from './supabase'
import { merkeKosten } from './kosten'

// ---------- Entwurf (geht per Navigation an das Rezeptformular) ----------

export type EntwurfZutat = {
  zutat_id: string | null
  name: string
  menge: number | null
  einheit: string | null
  notiz: string
  original: string
  abteilung: string
  grundvorrat: boolean
}

export type Entwurf = {
  herkunft: 'link' | 'link-ki' | 'foto'
  name: string
  beschreibung: string
  mahlzeit: Mahlzeit
  aufwand: Aufwand
  umfang: Umfang
  aufwaermbar: boolean
  zeit_minuten: number | null
  ruhezeit_minuten: number | null
  grundportionen: number
  quelle: string
  schritte: string[]
  schlagworte: string[]
  kategorien: string[] // IDs
  zutaten: EntwurfZutat[]
  bild_url: string | null
  hinweis: string | null
  /** Was nur geraten ist (Marker wie in rezepte.unsicher, ohne Zutaten) */
  unsicher: string[]
  /** Was Claude dafür gekostet hat (nur beim Auslesen mit KI) */
  kosten?: Kosten
}

// ---------- Server aufrufen ----------

async function kopf(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const t = data.session?.access_token
  return t ? { authorization: `Bearer ${t}` } : {}
}

export function katalogFuer(d: Stammdaten): ImportKatalog {
  const g = (gruppe: Kategorie['gruppe']) => d.kategorien.filter((k) => k.gruppe === gruppe).map((k) => k.name)
  return {
    zutaten: d.zutaten.map((z) => z.name),
    abteilungen: d.abteilungen.map((a) => a.name),
    kategorien: { basis: g('basis'), eiweiss: g('eiweiss'), zubereitung: g('zubereitung'), gerichtsart: g('gerichtsart') },
  }
}

async function frage(anfrage: ImportAnfrage): Promise<ImportAntwort> {
  let r: Response
  try {
    r = await fetch('/api/rezept-import', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await kopf()) },
      body: JSON.stringify(anfrage),
    })
  } catch {
    throw new Error('Keine Verbindung. Bist du online?')
  }
  const daten = await r.json().catch(() => null) as ImportAntwort | null
  if (!daten) throw new Error(r.status === 404 ? 'Der Import ist hier noch nicht verfügbar.' : `Unerwartete Antwort (Fehler ${r.status}).`)
  if (daten.art === 'fehler') throw new Error(daten.meldung)
  return daten
}

/** Erste Internetadresse aus einem geteilten Text holen (Chefkoch teilt z. B. „Schau mal: https://…“) */
export function findeLink(...texte: (string | null | undefined)[]): string | null {
  for (const t of texte) {
    const m = t?.match(/https?:\/\/[^\s<>"']+/i)
    if (m) return m[0].replace(/[).,;!?]+$/, '')
  }
  return null
}

export async function importiereLink(url: string, d: Stammdaten, mitKi = false): Promise<Entwurf> {
  const a = await frage({ art: 'link', url, katalog: katalogFuer(d), ...(mitKi ? { ki: true } : {}) })
  if (a.art === 'strukturiert') return ausRoh(a.roh, a.quelle, d)
  if (a.art === 'ki') return { ...ausKi(a.rezept, a.quelle ?? url, a.bild_url, 'link-ki', d), kosten: a.kosten }
  throw new Error('Unerwartete Antwort.')
}

export async function importiereFotos(dateien: File[], d: Stammdaten): Promise<Entwurf> {
  const bilder = await Promise.all(dateien.slice(0, 4).map(fotoFuerKi))
  const a = await frage({ art: 'foto', bilder, katalog: katalogFuer(d) })
  if (a.art !== 'ki') throw new Error('Unerwartete Antwort.')
  return { ...ausKi(a.rezept, '', null, 'foto', d), kosten: a.kosten }
}

/** Foto für Claude vorbereiten: lange Kante ≤ 1600 px, JPEG, Base64 */
async function fotoFuerKi(datei: File): Promise<{ media_type: 'image/jpeg'; data: string }> {
  const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  const f = Math.min(1, 1600 / Math.max(bild.width, bild.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f)
  c.getContext('2d')!.drawImage(bild, 0, 0, c.width, c.height)
  const url = c.toDataURL('image/jpeg', 0.85)
  return { media_type: 'image/jpeg', data: url.slice(url.indexOf(',') + 1) }
}

/** Rezeptbild einer Seite über unseren Server holen (für das Foto im Rezept) */
export async function holeBild(url: string): Promise<File | null> {
  try {
    const r = await fetch(`/api/bild?url=${encodeURIComponent(url)}`, { headers: await kopf() })
    if (!r.ok) return null
    const b = await r.blob()
    return new File([b], 'rezeptbild', { type: b.type })
  } catch { return null }
}

// ---------- Zutatenzeilen verstehen (ohne KI) ----------

const BRUECHE: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

type Einheitsregel = { einheit: string | null; faktor?: number; notiz?: string }

/** Einheiten, wie sie in Rezepten stehen → unsere Einheiten (Schlüssel: klein, ohne Punkt) */
const EINHEIT: Record<string, Einheitsregel> = {
  g: { einheit: 'g' }, gr: { einheit: 'g' }, gramm: { einheit: 'g' },
  kg: { einheit: 'kg' }, kilo: { einheit: 'kg' },
  ml: { einheit: 'ml' }, cl: { einheit: 'ml', faktor: 10 }, dl: { einheit: 'ml', faktor: 100 },
  l: { einheit: 'l' }, liter: { einheit: 'l' }, ltr: { einheit: 'l' },
  el: { einheit: 'EL' }, essl: { einheit: 'EL' }, esslöffel: { einheit: 'EL' }, 'el/n': { einheit: 'EL' },
  tl: { einheit: 'TL' }, teel: { einheit: 'TL' }, teelöffel: { einheit: 'TL' },
  prise: { einheit: 'Prise' }, prisen: { einheit: 'Prise' }, 'prise/n': { einheit: 'Prise' },
  msp: { einheit: 'Prise' }, messerspitze: { einheit: 'Prise' }, 'messerspitze/n': { einheit: 'Prise' },
  bund: { einheit: 'Bund' }, bd: { einheit: 'Bund' },
  dose: { einheit: 'Dose' }, dosen: { einheit: 'Dose' }, 'dose/n': { einheit: 'Dose' },
  glas: { einheit: 'Glas' }, gläser: { einheit: 'Glas' },
  pck: { einheit: 'Packung' }, pkg: { einheit: 'Packung' }, packung: { einheit: 'Packung' }, packungen: { einheit: 'Packung' },
  päckchen: { einheit: 'Packung' }, 'päckchen/n': { einheit: 'Packung' }, 'pck/n': { einheit: 'Packung' },
  becher: { einheit: 'Packung', notiz: 'Becher' },
  stück: { einheit: 'Stück' }, stk: { einheit: 'Stück' }, st: { einheit: 'Stück' },
  zehe: { einheit: 'Stück', notiz: 'Zehe' }, zehen: { einheit: 'Stück', notiz: 'Zehe' }, 'zehe/n': { einheit: 'Stück', notiz: 'Zehe' },
  scheibe: { einheit: 'Stück', notiz: 'Scheibe' }, scheiben: { einheit: 'Stück', notiz: 'Scheibe' }, 'scheibe/n': { einheit: 'Stück', notiz: 'Scheibe' },
  stange: { einheit: 'Stück', notiz: 'Stange' }, stangen: { einheit: 'Stück', notiz: 'Stange' }, 'stange/n': { einheit: 'Stück', notiz: 'Stange' },
  zweig: { einheit: 'Stück', notiz: 'Zweig' }, 'zweig/e': { einheit: 'Stück', notiz: 'Zweig' }, zweige: { einheit: 'Stück', notiz: 'Zweig' },
  stiel: { einheit: 'Stück', notiz: 'Stiel' }, stiele: { einheit: 'Stück', notiz: 'Stiel' }, 'stiel/e': { einheit: 'Stück', notiz: 'Stiel' },
  würfel: { einheit: 'Stück', notiz: 'Würfel' }, blatt: { einheit: 'Stück', notiz: 'Blatt' }, 'blatt/blätter': { einheit: 'Stück', notiz: 'Blatt' },
  kopf: { einheit: 'Stück', notiz: 'Kopf' }, knolle: { einheit: 'Stück', notiz: 'Knolle' }, 'knolle/n': { einheit: 'Stück', notiz: 'Knolle' },
  tasse: { einheit: 'ml', faktor: 250, notiz: 'Tasse umgerechnet' }, tassen: { einheit: 'ml', faktor: 250, notiz: 'Tasse umgerechnet' },
  'tasse/n': { einheit: 'ml', faktor: 250, notiz: 'Tasse umgerechnet' }, cup: { einheit: 'ml', faktor: 250, notiz: 'Cup umgerechnet' },
  cups: { einheit: 'ml', faktor: 250, notiz: 'Cup umgerechnet' },
  handvoll: { einheit: 'g', faktor: 30, notiz: 'Handvoll umgerechnet' },
  spritzer: { einheit: null, notiz: 'ein Spritzer' }, schuss: { einheit: null, notiz: 'ein Schuss' },
}

/** Trockene Zutaten: 1 Tasse ≈ so viele Gramm */
const TASSE_GRAMM: [RegExp, number][] = [
  [/mehl|stärke|kakao/, 125], [/zucker/, 200], [/reis|linsen|quinoa|couscous|bulgur/, 190],
  [/haferflocken|flocken/, 90], [/nüsse|mandeln|kerne/, 140], [/käse|parmesan/, 100], [/spinat|salat|rucola|kräuter|petersilie|basilikum/, 30],
]

const GROESSE = /^(kleine?[rsn]?|kl|große?[rsn]?|gr|mittelgroße?[rsn]?|mittlere?[rsn]?|dicke?[rsn]?|reife?[rsn]?)$/i

const NACH_BELIEBEN = /^(n\.?\s?b\.?|nach belieben|etwas|evtl\.?|eventuell|optional|wenig|einige|nach geschmack)\s+/i

function zahlAm(s: string): { zahl: number | null; rest: string } {
  const t = s.trim().replace(/^(ca\.?|circa|etwa|ungefähr)\s*/i, '')
  // "1 1/2", "1/2", "1 ½", "1½", "½", "1,5", "2-3" (→ 2)
  const m = t.match(/^(?:(\d+(?:[.,]\d+)?)\s*)?(?:(\d+)\/(\d+)|([½¼¾⅓⅔⅛]))?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?(?=\s|$|[a-zA-ZäöüÄÖÜ])/)
  if (!m || (!m[1] && !m[2] && !m[4])) return { zahl: null, rest: t }
  let n = m[1] ? Number(m[1].replace(',', '.')) : 0
  if (m[2] && Number(m[3])) n += Number(m[2]) / Number(m[3])
  if (m[4]) n += BRUECHE[m[4]]
  return { zahl: n > 0 ? n : null, rest: t.slice(m[0].length).trim() }
}

/** Ein Wort im Singular (grob): "Zwiebel(n)" → "Zwiebel", "Ei(er)" → "Ei" */
function ohneKlammerendung(s: string) {
  return s.replace(/\((n|en|e|s|er|nen)\)/gi, '').replace(/\/(n|en|e|s|er)\b/gi, '').replace(/\s+/g, ' ').trim()
}

export type GeleseneZeile = { menge: number | null; einheit: string | null; name: string; notiz: string; original: string }

export function leseZutatenzeile(zeile: string): GeleseneZeile {
  const original = zeile.trim()
  let rest = original.replace(/\s+/g, ' ')
  const notizen: string[] = []

  const nb = rest.match(NACH_BELIEBEN)
  if (nb) { notizen.push('nach Belieben'); rest = rest.slice(nb[0].length) }

  const { zahl, rest: r1 } = zahlAm(rest)
  rest = r1
  let menge = zahl
  let einheit: string | null = null

  // Größenangaben vor der Einheit/Zutat ("1 kleine Zwiebel")
  const wort1 = rest.split(' ')[0] ?? ''
  if (GROESSE.test(wort1.replace(/\.$/, ''))) { notizen.push(wort1.replace(/\.$/, '').replace(/^kl$/i, 'klein').replace(/^gr$/i, 'groß')); rest = rest.slice(wort1.length).trim() }

  // Einheit
  const w = (rest.split(' ')[0] ?? '').replace(/\.$/, '').toLocaleLowerCase('de-DE')
  const regel = EINHEIT[w] ?? EINHEIT[w.replace(/\.$/, '')]
  if (regel && rest.split(' ').length > 1) {
    rest = rest.slice(rest.indexOf(' ') + 1).trim()
    einheit = regel.einheit
    if (regel.notiz) notizen.push(regel.notiz)
    if (menge === null && regel.einheit) menge = 1
    if (menge !== null && regel.faktor) {
      let faktor = regel.faktor
      if (regel.notiz?.includes('Tasse') || regel.notiz?.includes('Cup')) {
        const tg = TASSE_GRAMM.find(([re]) => re.test(rest.toLocaleLowerCase('de-DE')))
        if (tg) { faktor = tg[1]; einheit = 'g' }
      }
      menge = Math.round(menge * faktor)
    }
  } else if (menge !== null) {
    einheit = 'Stück'
  }

  // Zusätze nach dem Komma oder in Klammern → Notiz
  let name = rest
  const klammer = name.match(/\(([^)]{3,})\)/)
  if (klammer) { notizen.push(klammer[1].trim()); name = name.replace(klammer[0], ' ') }
  const komma = name.indexOf(',')
  if (komma > 0) { const z = name.slice(komma + 1).trim(); if (z) notizen.push(z); name = name.slice(0, komma) }
  name = ohneKlammerendung(name).replace(/^(von|vom)\s+/i, '').trim()
  if (!menge && !einheit && !nb && /^(salz|pfeffer|salz und pfeffer|öl|wasser)$/i.test(name)) notizen.push('nach Belieben')

  return { menge, einheit, name: name.charAt(0).toLocaleUpperCase('de-DE') + name.slice(1), notiz: [...new Set(notizen)].join(', '), original }
}

// ---------- Katalog-Zuordnung ----------

/** Vergleichsschlüssel: klein, ohne Akzente, grobe Pluralendung weg */
function schluessel(s: string): string {
  return normal(s).replace(/[^a-zäöüß0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
    .split(' ').map((w) => w.length > 4 ? w.replace(/(nen|en|er|n|e|s)$/, '') : w).join(' ')
}

export function katalogSuche(zutaten: Zutat[]) {
  const exakt = new Map<string, Zutat>()
  const grob = new Map<string, Zutat>()
  for (const z of zutaten) { exakt.set(normal(z.name), z); if (!grob.has(schluessel(z.name))) grob.set(schluessel(z.name), z) }
  return (name: string, notiz = ''): Zutat | null => {
    const teile = notiz.split(/\s*,\s*/).filter((t) => t && !/\d/.test(t))
    const kandidaten = [name, ...teile.flatMap((t) => [`${t} ${name}`, `${name} ${t}`])]
    for (const k of kandidaten) { const t = exakt.get(normal(k)); if (t) return t }
    for (const k of kandidaten) { const t = grob.get(schluessel(k)); if (t) return t }
    // "Hähnchenbrustfilet" ↔ Katalog "Hähnchenbrust": längster Katalogname, der am Wortanfang steht
    const s = schluessel(name)
    let best: Zutat | null = null
    for (const [k, z] of grob) if (k.length >= 4 && (s.startsWith(k) || k.startsWith(s)) && Math.abs(k.length - s.length) <= 6 && (!best || k.length > schluessel(best.name).length)) best = z
    return best
  }
}

const klein = (s: string) => s.toLocaleLowerCase('de-DE')

// ---------- Abteilung / Vorrat raten (nur für neue Zutaten ohne KI) ----------

const ABTEILUNG_RATEN: [RegExp, string][] = [
  [/salz|pfeffer|paprikapulver|curry|kreuzkümmel|zimt|muskat|oregano|thymian getrocknet|gewürz|zucker|mehl|backpulver|natron|stärke|hefe|brühe|vanill|essig|öl\b|ol$|senf|honig|sojasauce|sojasoße/, 'Gewürze & Backzutaten'],
  [/milch|sahne|schmand|quark|joghurt|butter|käse|feta|mozzarella|parmesan|ricotta|frischkäse|crème|creme|ei$|eier|tofu|halloumi/, 'Kühlregal'],
  [/hähnchen|huhn|pute|rind|schwein|hack|speck|schinken|wurst|lachs|fisch|garnele|filet|steak|bacon|chorizo|thunfisch frisch/, 'Fleisch & Fisch'],
  [/nudel|spaghetti|penne|fusilli|tagliatelle|lasagne|makkaroni|farfalle|gnocchi|spätzle/, 'Nudeln'],
  [/reis|couscous|bulgur|quinoa|linsen|haferflocken/, 'Reis & Getreide'],
  [/dose|passiert|tomatenmark|kokosmilch|mais|kichererbsen|kidneybohnen|thunfisch|oliven|kapern|pesto|sauce|soße/, 'Konserven & Gläser'],
  [/brot|brötchen|baguette|toast|tortilla|wrap|fladen/, 'Brot & Backwaren'],
  [/tiefkühl|tk[- ]|erbsen tk/, 'Tiefkühl'],
  [/wein|bier|saft|wasser/, 'Getränke'],
  [/zwiebel|knoblauch|tomate|paprika|zucchini|karotte|möhre|kartoffel|salat|gurke|spinat|brokkoli|blumenkohl|lauch|porree|sellerie|pilz|champignon|aubergine|kürbis|ingwer|chili|zitrone|limette|apfel|banane|avocado|petersilie|basilikum|koriander|schnittlauch|dill|minze|rosmarin|frühlingszwiebel|kohl|bohne|erbse|beere|frucht|obst|gemüse|kräuter/, 'Obst & Gemüse'],
]

const VORRAT = /^(salz|pfeffer|öl|olivenöl|rapsöl|sonnenblumenöl|pflanzenöl|zucker|mehl|wasser|essig|brühe|gemüsebrühe|paprikapulver|currypulver|oregano|zimt|muskat|backpulver|speisestärke)$/

export function rateAbteilung(name: string, abteilungen: string[]): string {
  const n = klein(name)
  for (const [re, a] of ABTEILUNG_RATEN) if (re.test(n) && abteilungen.includes(a)) return a
  return abteilungen.includes('Sonstiges') ? 'Sonstiges' : abteilungen[0] ?? ''
}

// ---------- Kategorien raten (ohne KI) ----------

const KAT_REGELN: Record<string, RegExp> = {
  'Nudeln': /nudel|spaghetti|penne|fusilli|tagliatelle|lasagne|makkaroni|farfalle|rigatoni|linguine|tortellini|ravioli|orzo|pasta/,
  'Reis': /\breis|risotto|basmati|jasmin/,
  'Kartoffeln': /kartoffel/,
  'Brot': /\bbrot|baguette|toast|brötchen|ciabatta/,
  'Couscous/Bulgur': /couscous|bulgur/,
  'Quinoa': /quinoa/,
  'Gnocchi': /gnocchi/,
  'Spätzle': /spätzle/,
  'Wraps/Tortilla': /wrap|tortilla|fajita|burrito|quesadilla/,
  'Rind': /rind|beef|steak|roastbeef/,
  'Schwein': /schwein|speck|schinken|bacon|kassler|pancetta/,
  'Geflügel': /hähnchen|huhn|hühner|pute|chicken|geflügel|ente/,
  'Hack': /hackfleisch|\bhack\b|gehacktes|faschiert/,
  'Wurst': /wurst|würstchen|chorizo|salami|cabanossi|wiener/,
  'Fisch': /lachs|thunfisch|fisch|kabeljau|seelachs|forelle|dorade|zander|scholle/,
  'Meeresfrüchte': /garnele|shrimp|scampi|muschel|tintenfisch|calamar|krabbe/,
  'Hülsenfrüchte': /linse|kichererbse|kidneybohne|weiße bohne|schwarze bohne|edamame/,
  'Tofu': /tofu|tempeh|seitan/,
  'Pfanne': /pfanne/,
  'Ofen': /backofen|ofen|umluft|ober-\/unterhitze|°c|grad/,
  'Topf/Eintopf': /\btopf|eintopf/,
  'Grill': /grill/,
  'Airfryer': /airfryer|heißluftfritteuse/,
  'Slow Cooker': /slow ?cooker|schongarer/,
  'Wok': /\bwok/,
  'Suppe': /suppe|brühe als gericht/,
  'Salat': /salat\b/,
  'Bowl': /bowl/,
  'Curry': /curry/,
  'Burger/Sandwich': /burger|sandwich/,
  'Pizza/Flammkuchen': /pizza|flammkuchen/,
  'Herzhaftes Gebäck': /quiche|tarte|strudel|börek|herzhafte muffins/,
}
const FLEISCH = ['Rind', 'Schwein', 'Geflügel', 'Hack', 'Wurst', 'Fisch', 'Meeresfrüchte']

function rateKategorien(roh: RohRezept, kategorien: Kategorie[]): string[] {
  const titel = klein(roh.name)
  const zut = klein(roh.zutaten.join(' | '))
  const schritte = klein(roh.schritte.join(' '))
  const alles = `${titel} ${zut} ${klein(roh.schlagworte.join(' '))} ${klein(roh.kategorie_text.join(' '))}`
  const treffer = new Set<string>()
  const pruefe = (name: string, text: string) => { const re = KAT_REGELN[name]; if (re && re.test(text)) treffer.add(name) }
  for (const n of ['Nudeln', 'Reis', 'Kartoffeln', 'Brot', 'Couscous/Bulgur', 'Quinoa', 'Gnocchi', 'Spätzle', 'Wraps/Tortilla']) pruefe(n, `${titel} ${zut}`)
  for (const n of FLEISCH) pruefe(n, `${titel} ${zut}`)
  if (![...treffer].some((t) => FLEISCH.includes(t))) {
    pruefe('Tofu', zut); pruefe('Hülsenfrüchte', `${titel} ${zut}`)
    if (/\bei\b|eier/.test(zut) && /omelett|rührei|spiegelei|shakshuka|frittata/.test(titel)) treffer.add('Ei')
    if (/feta|halloumi|mozzarella|käse|paneer/.test(titel)) treffer.add('Käse/Milchprodukte')
    treffer.add(/vegan/.test(alles) ? 'vegan' : 'rein vegetarisch')
  }
  for (const n of ['Wok', 'Airfryer', 'Slow Cooker', 'Grill', 'Pfanne', 'Topf/Eintopf', 'Ofen']) pruefe(n, `${titel} ${schritte}`)
  if (/auflauf|gratin|lasagne/.test(titel)) treffer.add('Auflauf')
  for (const n of ['Suppe', 'Salat', 'Bowl', 'Curry', 'Burger/Sandwich', 'Pizza/Flammkuchen', 'Herzhaftes Gebäck']) pruefe(n, titel)
  if (treffer.has('Nudeln') && !/salat|auflauf|suppe/.test(titel)) treffer.add('Pasta-Gericht')
  if (!/backofen|ofen|pfanne|topf|kochen|garen|braten|wok|grill|airfryer/.test(schritte) && schritte) treffer.add('ohne Kochen')
  // "Auflauf" gibt es zweimal (Zubereitung + Gerichtsart) → beide setzen
  return kategorien.filter((k) => treffer.has(k.name)).map((k) => k.id)
}

function rateMahlzeit(roh: RohRezept): Mahlzeit {
  const t = klein([roh.name, ...roh.kategorie_text, ...roh.schlagworte].join(' '))
  if (/getränk|cocktail|smoothie|limonade|drink|bowle/.test(t)) return 'getraenk'
  if (/frühstück|brunch|porridge|müsli|pancake|pfannkuchen zum frühstück|overnight oats/.test(t)) return 'fruehstueck'
  if (/snack|fingerfood|dip|kuchen|dessert|nachspeise|keks|plätzchen|torte|muffin/.test(t)) return 'snack'
  return 'hauptgericht'
}

// ---------- Entwürfe bauen ----------

function abschliessen(zeilen: GeleseneZeile[], d: Stammdaten, kiAbteilung?: (i: number) => { abteilung: string; grundvorrat: boolean }): EntwurfZutat[] {
  const suche = katalogSuche(d.zutaten)
  const abteilungen = d.abteilungen.map((a) => a.name)
  return zeilen.filter((z) => z.name.trim()).map((z, i) => {
    const t = suche(z.name, z.notiz)
    const ki = kiAbteilung?.(i)
    return {
      zutat_id: t?.id ?? null,
      name: t?.name ?? z.name,
      menge: z.menge,
      einheit: z.einheit ?? (t && !t.grundvorrat ? t.einheit : null),
      notiz: z.notiz,
      original: z.original,
      abteilung: ki?.abteilung && abteilungen.includes(ki.abteilung) ? ki.abteilung : rateAbteilung(z.name, abteilungen),
      grundvorrat: t?.grundvorrat ?? ki?.grundvorrat ?? VORRAT.test(klein(z.name)),
    }
  })
}

function aufwandAus(minuten: number | null, schritte: number): Aufwand {
  if (minuten === null) return schritte <= 4 ? 'simpel' : schritte <= 8 ? 'mittel' : 'aufwaendig'
  return minuten <= 30 ? 'simpel' : minuten <= 60 ? 'mittel' : 'aufwaendig'
}

export function ausRoh(roh: RohRezept, quelle: string, d: Stammdaten): Entwurf {
  const kategorien = rateKategorien(roh, d.kategorien)
  const katNamen = d.kategorien.filter((k) => kategorien.includes(k.id)).map((k) => k.name)
  const titel = klein(roh.name)
  return {
    herkunft: 'link',
    name: roh.name,
    beschreibung: roh.beschreibung.length > 140 ? '' : roh.beschreibung,
    mahlzeit: rateMahlzeit(roh),
    aufwand: aufwandAus(roh.zeit_minuten, roh.schritte.length),
    umfang: katNamen.some((n) => n === 'Salat' || n === 'Suppe') ? 'leicht' : 'vollwertig',
    aufwaermbar: /eintopf|curry|chili|gulasch|auflauf|lasagne|suppe|ragout|bolognese|dal|stew|schmor/.test(titel),
    zeit_minuten: roh.zeit_minuten,
    ruhezeit_minuten: roh.ruhezeit_minuten,
    grundportionen: Math.min(20, roh.portionen ?? 4),
    quelle,
    schritte: roh.schritte,
    schlagworte: [],
    kategorien,
    zutaten: abschliessen(roh.zutaten.flatMap((z) => /^\s*salz\s+(und|&)\s+pfeffer\s*$/i.test(z) ? ['Salz', 'Pfeffer'] : [z])
      .map(leseZutatenzeile), d),
    bild_url: roh.bild_url,
    hinweis: roh.portionen ? null : 'Die Seite nennt keine Portionen – wir haben 4 angenommen.',
    // Ohne KI sind Aufwand, Umfang, Aufwärmbarkeit und Kategorien nur aus Titel und Zeit geschätzt
    unsicher: ['aufwand', 'umfang', 'aufwaermbar', 'kategorien',
      ...(roh.portionen ? [] : ['portionen']), ...(roh.zeit_minuten ? [] : ['zeit']), ...(roh.schritte.length ? [] : ['schritte'])],
  }
}

export function ausKi(r: KiRezept, quelle: string, bildUrl: string | null, herkunft: Entwurf['herkunft'], d: Stammdaten): Entwurf {
  if (!r.name.trim()) throw new Error(r.hinweis || 'Auf dem Foto war kein Rezept zu erkennen.')
  const katIds = new Set<string>()
  for (const n of r.kategorien) for (const k of d.kategorien) if (normal(k.name) === normal(n)) katIds.add(k.id)
  const zeilen: GeleseneZeile[] = r.zutaten.map((z) => ({
    menge: z.menge !== null && z.menge > 0 ? z.menge : null, einheit: z.einheit, name: z.name, notiz: z.notiz, original: z.original,
  }))
  return {
    herkunft,
    name: r.name.trim(),
    beschreibung: r.beschreibung,
    mahlzeit: r.mahlzeit,
    aufwand: r.aufwand,
    umfang: r.umfang,
    aufwaermbar: r.aufwaermbar,
    zeit_minuten: r.zeit_minuten && r.zeit_minuten > 0 ? r.zeit_minuten : null,
    ruhezeit_minuten: r.ruhezeit_minuten && r.ruhezeit_minuten > 0 ? r.ruhezeit_minuten : null,
    grundportionen: Math.max(1, Math.min(20, r.portionen ?? 2)),
    quelle,
    schritte: r.schritte.map((s) => s.trim()).filter(Boolean),
    schlagworte: [...new Set(r.schlagworte.map((s) => s.trim()).filter(Boolean))].slice(0, 6),
    kategorien: [...katIds],
    zutaten: abschliessen(zeilen, d, (i) => ({ abteilung: r.zutaten[i]?.abteilung ?? '', grundvorrat: r.zutaten[i]?.grundvorrat ?? false })),
    bild_url: bildUrl,
    hinweis: r.hinweis,
    unsicher: [...(katIds.size ? [] : ['kategorien']), ...(r.portionen ? [] : ['portionen']),
      ...(r.zeit_minuten && r.zeit_minuten > 0 ? [] : ['zeit']), ...(r.schritte.some((x) => x.trim()) ? [] : ['schritte'])],
  }
}

/** Gibt es ein Rezept mit dieser Quelle schon? */
export async function schonVorhanden(quelle: string): Promise<{ id: string; name: string } | null> {
  if (!quelle) return null
  const ohne = quelle.replace(/[?#].*$/, '')
  const { data } = await supabase.from('rezepte').select('id, name, quelle').ilike('quelle', `${ohne.replace(/[%_]/g, '\\$&')}%`).limit(1)
  return data?.[0] ? { id: data[0].id, name: data[0].name } : null
}

// ---------- Entwurf sofort speichern ----------

/**
 * Speichert den Import gleich als Entwurf in der Sammlung (mit Foto der Seite)
 * und merkt sich, was nur geraten ist. Gibt die Rezept-ID zurück.
 */
export async function speichereEntwurf(e: Entwurf, haushaltId: string, d: Stammdaten): Promise<string> {
  let foto: string | null = null
  if (e.bild_url) {
    try {
      const datei = await holeBild(e.bild_url)
      if (datei) foto = await ladeFotoHoch(haushaltId, await verkleinereFoto(datei))
    } catch { foto = null } // ohne Foto geht es auch
  }
  const zutaten = e.zutaten.filter((z) => z.name.trim())
  const id = await speichereRezept({
    id: null, name: e.name.trim() || 'Neues Rezept', beschreibung: e.beschreibung, foto_url: foto, mahlzeit: e.mahlzeit,
    aufwand: e.aufwand, umfang: e.umfang, aufwaermbar: e.aufwaermbar, zeit_minuten: e.zeit_minuten,
    ruhezeit_minuten: e.ruhezeit_minuten, grundportionen: e.grundportionen, quelle: e.quelle, schritte: e.schritte,
    schlagworte: e.schlagworte, kategorien: e.kategorien,
    zutaten: zutaten.map((z) => ({
      zutat_id: z.zutat_id, name: z.name.trim(), menge: z.menge, einheit: z.einheit, notiz: z.notiz,
      abteilung: z.abteilung || d.abteilungen[0]?.name, grundvorrat: z.grundvorrat,
    })),
  })

  const unsicher = [...e.unsicher]
  zutaten.forEach((z, i) => {
    if (z.menge === null && !z.grundvorrat) unsicher.push(`zutat:${i}${z.original ? `|${z.original}` : ''}`)
  })
  // Zutaten, die erst jetzt in den Katalog gekommen sind
  const bekannt = new Set(d.zutaten.map((z) => z.id))
  const r = await ladeRezept(id)
  for (const z of r?.zutaten ?? []) if (!bekannt.has(z.zutat_id)) unsicher.push(`neu:${z.zutat_id}`)
  if (e.hinweis) unsicher.push(`hinweis:${e.hinweis}`)
  await setzeEntwurf(id, { entwurf: true, unsicher: [...new Set(unsicher)] })
  if (e.kosten) await merkeKosten(haushaltId, 'import', e.kosten, { rezept: e.name }).catch(() => {})
  return id
}
