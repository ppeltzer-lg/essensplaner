# Erzeugt Wichtel-Varianten als SVG
TOM='#d23f27'; TOMD='#a92f1b'; HERB='#2f6b3a'; HERBL='#4f9a5c'; SAF='#f6b81c'
CREAM='#fff8f3'; LINE='#efdcd2'; SKIN='#f8d3bb'; NOSE='#ec937a'; INK='#2a1d18'; WOOD='#c98a4b'; WOODD='#a96d33'

def leaves(cx, cy, s=1.0):
    # Tomaten-Stielchen (Kelch)
    return f'''<g transform="translate({cx} {cy}) scale({s})">
      <path d="M0 4 C-14 -2 -30 0 -40 10 C-26 14 -12 12 0 6 Z" fill="{HERB}"/>
      <path d="M0 4 C14 -2 30 0 40 10 C26 14 12 12 0 6 Z" fill="{HERB}"/>
      <path d="M0 4 C-6 -10 -4 -26 6 -34 C8 -20 6 -6 0 4 Z" fill="{HERBL}"/>
      <path d="M0 6 C-10 14 -14 26 -10 36 C-2 28 2 18 0 6 Z" fill="{HERBL}"/>
      <path d="M0 6 C10 14 14 26 10 36 C2 28 -2 18 0 6 Z" fill="{HERB}"/>
    </g>'''

def spoon(x, y, rot):
    return f'''<g transform="translate({x} {y}) rotate({rot})">
      <rect x="-7" y="-10" width="14" height="150" rx="7" fill="{WOOD}"/>
      <ellipse cx="0" cy="-42" rx="26" ry="38" fill="{WOOD}"/>
      <ellipse cx="0" cy="-44" rx="17" ry="27" fill="{WOODD}" opacity=".35"/>
    </g>'''

# ---------- Variante A: Wichtel mit Gesicht ----------
def head_A():
    return f'''
    <path d="M146 250 C164 150 226 76 330 46 C352 40 366 58 352 72 C318 108 326 170 362 236 Z" fill="{TOM}"/>
    <path d="M256 236 C262 170 300 110 352 72 C326 110 330 170 362 236 Z" fill="{TOMD}" opacity=".35"/>
    <circle cx="352" cy="64" r="16" fill="{SAF}"/>
    <circle cx="256" cy="300" r="100" fill="{SKIN}"/>
    <circle cx="196" cy="326" r="18" fill="#f2a08c" opacity=".55"/>
    <circle cx="316" cy="326" r="18" fill="#f2a08c" opacity=".55"/>
    <path d="M206 296 q14 -14 28 0" stroke="{INK}" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M278 296 q14 -14 28 0" stroke="{INK}" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M160 330 C164 430 214 478 256 482 C298 478 348 430 352 330 C328 356 296 360 256 352 C216 360 184 356 160 330 Z" fill="{CREAM}" stroke="{LINE}" stroke-width="6"/>
    <path d="M226 352 C236 336 276 336 286 352 C270 360 242 360 226 352 Z" fill="{CREAM}" stroke="{LINE}" stroke-width="5"/>
    <ellipse cx="256" cy="330" rx="26" ry="23" fill="{NOSE}"/>
    <ellipse cx="248" cy="322" rx="8" ry="6" fill="#fff" opacity=".5"/>
    <path d="M140 262 C140 214 180 196 256 196 C332 196 372 214 372 262 C340 246 300 240 256 240 C212 240 172 246 140 262 Z" fill="{TOM}"/>
    <path d="M140 262 C172 246 212 240 256 240 C300 240 340 246 372 262 C372 250 368 242 362 236 C330 226 296 222 256 222 C216 222 182 226 150 236 C144 242 140 250 140 262 Z" fill="{TOMD}" opacity=".5"/>
    <g transform="translate(330 214) rotate(-20)"><path d="M0 0 C10 -26 34 -34 50 -30 C44 -10 24 2 0 0 Z" fill="{HERBL}"/><path d="M0 0 C-6 -26 4 -48 18 -56 C24 -36 16 -14 0 0 Z" fill="{HERB}"/></g>
    '''

# ---------- Variante B: Tomten-Stil (Mütze bis zur Nase, Tomaten-Stiel) ----------
def head_B():
    return f'''
    <path d="M126 290 C128 420 196 484 256 490 C316 484 384 420 386 290 Z" fill="{CREAM}" stroke="{LINE}" stroke-width="6"/>
    <path d="M200 420 C220 450 240 462 256 464 C272 462 292 450 312 420" stroke="{LINE}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M256 70 C222 120 150 220 114 300 C110 312 118 320 130 320 L382 320 C394 320 402 312 398 300 C362 220 290 120 256 70 Z" fill="{TOM}"/>
    <path d="M256 70 C290 120 362 220 398 300 C402 312 394 320 382 320 L300 320 C300 220 280 130 256 70 Z" fill="{TOMD}" opacity=".35"/>
    <path d="M206 140 C196 160 184 178 174 196" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".35" fill="none"/>
    {leaves(256, 66, 1.15)}
    <ellipse cx="200" cy="350" rx="50" ry="28" fill="{CREAM}" stroke="{LINE}" stroke-width="5"/>
    <ellipse cx="312" cy="350" rx="50" ry="28" fill="{CREAM}" stroke="{LINE}" stroke-width="5"/>
    <circle cx="256" cy="330" r="40" fill="{NOSE}"/>
    <ellipse cx="243" cy="316" rx="12" ry="9" fill="#fff" opacity=".5"/>
    '''

# ---------- Variante C: Wichtel guckt aus dem Kochtopf ----------
def pot_C(with_spoon=True):
    sp = spoon(372, 250, 26) if with_spoon else ''
    return f'''
    <path d="M150 130 c-18 -22 18 -34 0 -60" stroke="{LINE}" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M362 150 c-18 -22 18 -34 0 -60" stroke="{LINE}" stroke-width="12" fill="none" stroke-linecap="round"/>
    {sp}
    <ellipse cx="256" cy="300" rx="92" ry="70" fill="{SKIN}"/>
    <circle cx="198" cy="316" r="14" fill="#f2a08c" opacity=".55"/>
    <circle cx="314" cy="316" r="14" fill="#f2a08c" opacity=".55"/>
    <path d="M154 284 C160 180 214 96 300 66 C322 60 334 78 322 92 C296 128 312 210 358 284 C330 264 296 256 256 256 C216 256 182 264 154 284 Z" fill="{HERB}"/>
    <path d="M256 256 C266 190 290 130 322 92 C304 140 316 214 358 284 C330 264 296 256 256 256 Z" fill="#1f4a28" opacity=".4"/>
    <circle cx="322" cy="80" r="16" fill="{SAF}"/>
    <circle cx="218" cy="298" r="10" fill="{INK}"/><circle cx="221" cy="294" r="3" fill="#fff"/>
    <circle cx="294" cy="298" r="10" fill="{INK}"/><circle cx="297" cy="294" r="3" fill="#fff"/>
    <path d="M100 340 L412 340 L396 448 C392 474 372 490 346 490 L166 490 C140 490 120 474 116 448 Z" fill="{TOM}"/>
    <path d="M300 340 L412 340 L396 448 C392 474 372 490 346 490 L300 490 Z" fill="{TOMD}" opacity=".35"/>
    <rect x="80" y="326" width="352" height="34" rx="17" fill="{TOMD}"/>
    <rect x="56" y="378" width="44" height="22" rx="11" fill="{TOMD}"/>
    <rect x="412" y="378" width="44" height="22" rx="11" fill="{TOMD}"/>
    <ellipse cx="256" cy="322" rx="28" ry="24" fill="{NOSE}"/>
    <ellipse cx="247" cy="313" rx="8" ry="6" fill="#fff" opacity=".5"/>
    <circle cx="160" cy="420" r="16" fill="#fff" opacity=".2"/><circle cx="196" cy="450" r="9" fill="#fff" opacity=".2"/>
    '''

# Körper (für Figur A und B)
def body(beard_bottom=480):
    return f'''
    <path d="M176 420 C150 470 150 560 160 600 L352 600 C362 560 362 470 336 420 Z" fill="{HERB}"/>
    <rect x="158" y="548" width="196" height="24" rx="10" fill="#7a4b2a"/>
    <rect x="240" y="546" width="32" height="28" rx="6" fill="{SAF}"/>
    <ellipse cx="206" cy="616" rx="44" ry="22" fill="#6b3f22"/>
    <ellipse cx="306" cy="616" rx="44" ry="22" fill="#6b3f22"/>
    '''

def arm_spoon():
    return f'''{spoon(380, 420, 18)}
    <path d="M330 460 C350 470 368 474 384 466" stroke="{HERB}" stroke-width="34" stroke-linecap="round" fill="none"/>
    <circle cx="390" cy="462" r="22" fill="{SKIN}"/>
    <path d="M182 460 C160 480 150 500 150 520" stroke="{HERB}" stroke-width="34" stroke-linecap="round" fill="none"/>
    <circle cx="150" cy="526" r="22" fill="{SKIN}"/>'''

def svg(inner, vb='0 0 512 512', bg=None, rx=0):
    b = f'<rect width="100%" height="100%" rx="{rx}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{b}{inner}</svg>'

def figure(head):
    return svg(f'{body()}{arm_spoon()}{head}', vb='60 20 400 630')

def icon(head, bg, scale, box):
    x0,y0,x1,y1=box; cx=(x0+x1)/2; cy=(y0+y1)/2
    return f'<g transform="translate(256 256) scale({scale}) translate({-cx} {-cy})">{head}</g>', bg

out = {
 'A_figur': figure(head_A()),
 'B_figur': figure(head_B()),
 'C_figur': svg(pot_C(), vb='40 30 440 480'),
}
BOX={'A':(130,40,380,484),'B':(110,30,400,492),'C':(56,60,456,492)}
for k, (h, bg) in {'A': (head_A(), SAF), 'B': (head_B(), HERB), 'C': (pot_C(False), CREAM)}.items():
    x0,y0,x1,y1=BOX[k]; sc=min(420/(x1-x0), 450/(y1-y0))
    g, bg = icon(h, bg, sc, BOX[k])
    out[f'{k}_icon'] = svg(g, bg=bg)
    out[f'{k}_icon_round'] = svg(g, bg=bg, rx=112)
    gm, _ = icon(h, bg, sc*0.8, BOX[k])
    out[f'{k}_maskable'] = svg(gm, bg=bg)
for k, v in out.items():
    open(f'/tmp/wichtel/{k}.svg', 'w').write(v)
print('ok')
