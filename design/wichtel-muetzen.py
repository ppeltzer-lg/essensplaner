exec(open('/tmp/wichtel/gen.py').read().split("out = {")[0])
def base(hat, spoon_on=True):
    sp = spoon(372, 250, 26) if spoon_on else ''
    return f'''
    <path d="M140 140 c-18 -22 18 -34 0 -60" stroke="{LINE}" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M372 150 c-18 -22 18 -34 0 -60" stroke="{LINE}" stroke-width="12" fill="none" stroke-linecap="round"/>
    {sp}
    <ellipse cx="256" cy="300" rx="92" ry="70" fill="{SKIN}"/>
    <circle cx="198" cy="316" r="14" fill="#f2a08c" opacity=".55"/>
    <circle cx="314" cy="316" r="14" fill="#f2a08c" opacity=".55"/>
    {hat}
    <circle cx="218" cy="298" r="10" fill="{INK}"/><circle cx="221" cy="294" r="3" fill="#fff"/>
    <circle cx="294" cy="298" r="10" fill="{INK}"/><circle cx="297" cy="294" r="3" fill="#fff"/>
    <path d="M100 340 L412 340 L396 448 C392 474 372 490 346 490 L166 490 C140 490 120 474 116 448 Z" fill="{TOM}"/>
    <path d="M300 340 L412 340 L396 448 C392 474 372 490 346 490 L300 490 Z" fill="{TOMD}" opacity=".35"/>
    <rect x="80" y="326" width="352" height="34" rx="17" fill="{TOMD}"/>
    <rect x="56" y="378" width="44" height="22" rx="11" fill="{TOMD}"/>
    <rect x="412" y="378" width="44" height="22" rx="11" fill="{TOMD}"/>
    <ellipse cx="256" cy="322" rx="28" ry="24" fill="{NOSE}"/>
    <ellipse cx="247" cy="313" rx="8" ry="6" fill="#fff" opacity=".5"/>
    <circle cx="160" cy="420" r="16" fill="#fff" opacity=".2"/><circle cx="196" cy="450" r="9" fill="#fff" opacity=".2"/>'''

H = {}
H['zipfel'] = ('Zipfelmütze (bisher)', f'''<path d="M154 284 C160 180 214 96 300 66 C322 60 334 78 322 92 C296 128 312 210 358 284 C330 264 296 256 256 256 C216 256 182 264 154 284 Z" fill="{HERB}"/>
    <path d="M256 256 C266 190 290 130 322 92 C304 140 316 214 358 284 C330 264 296 256 256 256 Z" fill="#1f4a28" opacity=".4"/><circle cx="322" cy="80" r="16" fill="{SAF}"/>''')
H['koch'] = ('Kochmütze', f'''<path d="M180 250 C138 240 132 170 180 152 C184 100 246 86 266 120 C292 84 362 100 352 156 C392 176 380 240 334 250 Z" fill="#fff" stroke="{LINE}" stroke-width="6"/>
    <path d="M168 230 L344 230 L340 274 C300 262 212 262 172 274 Z" fill="#fff" stroke="{LINE}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M214 236 v28 M256 236 v26 M298 236 v28" stroke="{LINE}" stroke-width="5"/>''')
H['tomate'] = ('Tomate', f'''<path d="M156 280 C146 190 196 140 256 140 C316 140 366 190 356 280 C320 258 192 258 156 280 Z" fill="{TOM}"/>
    <path d="M256 140 C316 140 366 190 356 280 C340 272 320 266 300 264 C318 220 306 170 256 140 Z" fill="{TOMD}" opacity=".35"/>
    <path d="M190 196 C198 176 214 164 230 158" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".35"/>
    {leaves(256, 140, 1.3)}''')
H['pilz'] = ('Steinpilz', f'''<path d="M120 268 C110 170 180 120 256 120 C332 120 402 170 392 268 C350 248 162 248 120 268 Z" fill="#8a4f2a"/>
    <path d="M256 120 C332 120 402 170 392 268 C370 258 346 254 320 252 C336 200 316 150 256 120 Z" fill="#6b3a1d" opacity=".5"/>
    <path d="M130 266 C170 248 342 248 382 266 C380 276 372 280 362 278 C320 266 192 266 150 278 C140 280 132 276 130 266 Z" fill="#f2e2c4"/>
    <ellipse cx="200" cy="170" rx="22" ry="10" fill="#fff" opacity=".25" transform="rotate(-20 200 170)"/>''')
H['strick'] = ('Strickmütze', f'''<path d="M162 270 C156 190 200 150 256 150 C312 150 356 190 350 270 Z" fill="{SAF}"/>
    <path d="M206 160 C200 200 200 236 204 268 M256 152 V268 M306 160 C312 200 312 236 308 268" stroke="#d99a08" stroke-width="7" fill="none" opacity=".7"/>
    <rect x="152" y="248" width="208" height="38" rx="16" fill="#e8a50c"/>
    <path d="M176 254 v26 M200 254 v26 M224 254 v26 M248 254 v26 M272 254 v26 M296 254 v26 M320 254 v26 M344 256 v22" stroke="#c98a04" stroke-width="5"/>
    <circle cx="256" cy="138" r="28" fill="{CREAM}" stroke="{LINE}" stroke-width="5"/>''')
H['deckel'] = ('Topfdeckel', f'''<path d="M140 276 C150 206 200 176 256 176 C312 176 362 206 372 276 Z" fill="#9aa3ab"/>
    <path d="M256 176 C312 176 362 206 372 276 L320 276 C320 226 296 190 256 176 Z" fill="#6f7880" opacity=".5"/>
    <rect x="128" y="264" width="256" height="20" rx="10" fill="#6f7880"/>
    <rect x="234" y="148" width="44" height="30" rx="10" fill="{INK}"/>
    <path d="M186 220 C196 204 212 194 230 188" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".5"/>''')
H['tuch'] = ('Kopftuch', f'''<path d="M160 280 C150 196 196 160 256 160 C316 160 362 196 352 280 C320 262 192 262 160 280 Z" fill="{HERB}"/>
    {''.join(f'<circle cx="{x}" cy="{y}" r="7" fill="#fff" opacity=".85"/>' for x,y in [(200,208),(240,188),(284,196),(318,226),(226,236),(270,232),(180,250),(330,256)])}
    <path d="M346 250 C380 240 404 252 410 276 C392 274 372 268 352 266 Z" fill="{HERB}"/>
    <path d="M350 262 C376 270 392 290 388 312 C372 298 360 284 346 272 Z" fill="#1f4a28"/>
    <circle cx="348" cy="258" r="12" fill="#1f4a28"/>''')
for k,(name,hat) in H.items():
    open(f'/tmp/wichtel/C_{k}_figur.svg','w').write(svg(base(hat), vb='40 40 440 470'))
    box=(56,60,456,492); sc=min(420/400, 450/432)
    g,_=icon(base(hat, False),CREAM,sc,box)
    open(f'/tmp/wichtel/C_{k}_icon.svg','w').write(svg(g,bg=CREAM))
import json; json.dump([[k,v[0]] for k,v in H.items()], open('/tmp/wichtel/hats.json','w'))
print('ok')
