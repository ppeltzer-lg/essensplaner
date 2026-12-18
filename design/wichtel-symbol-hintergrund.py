exec(open('/tmp/wichtel/final.py').read().split("P='/home")[0])
box=(56,60,456,492)
def art(steam_col=None):
    a=base(hat, False)
    if steam_col: a=a.replace(f'stroke="{LINE}" stroke-width="12"', f'stroke="{steam_col}" stroke-width="12"')
    return a
def wrap(a, f=1.0):
    x0,y0,x1,y1=box; sc=min(440/(x1-x0),450/(y1-y0))*f; cx=(x0+x1)/2; cy=(y0+y1)/2
    return f'<g transform="translate(256 256) scale({sc}) translate({-cx} {-cy})">{a}</g>'
glow=lambda c,o: f'<defs><radialGradient id="g" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="{c}" stop-opacity="{o}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient></defs><rect width="512" height="512" fill="url(#g)"/>'
V={}
# 1 Kräutergrün
V['gruen']=('Kräutergrün', lambda f: f'<rect width="512" height="512" fill="#2f6b3a"/>{glow("#5fa86c",.55)}'+wrap(art('#cfe6c9'),f))
# 2 Safrangelb
V['safran']=('Safrangelb', lambda f: f'<rect width="512" height="512" fill="#f2a900"/>{glow("#ffd560",.8)}'+wrap(art('#fff3cf'),f))
# 3 Küchenfliesen (Terrakotta-Ton mit Fugen)
tiles=''.join(f'<line x1="{x}" y1="0" x2="{x}" y2="512" stroke="#c98f75" stroke-width="5"/>' for x in range(0,513,64))+''.join(f'<line x1="0" y1="{y}" x2="512" y2="{y}" stroke="#c98f75" stroke-width="5"/>' for y in range(0,513,64))
V['fliesen']=('Küchenfliesen', lambda f: f'<rect width="512" height="512" fill="#e6b9a3"/>{tiles}{glow("#f6d7c7",.6)}'+wrap(art('#fff8f3'),f))
# 4 angedeutete Küche, dunkel
kitchen=f'''<rect width="512" height="512" fill="#3b2a24"/>
{''.join(f'<rect x="{x+6}" y="{y+6}" width="84" height="84" rx="10" fill="#47332c"/>' for x in range(-10,520,96) for y in range(-30,330,96))}
<rect x="0" y="366" width="512" height="146" fill="#2a1d18"/>
<rect x="0" y="356" width="512" height="18" fill="#7a4b2a"/>
<g fill="#6b5148"><rect x="60" y="0" width="8" height="70"/><circle cx="64" cy="96" r="26"/><rect x="438" y="0" width="8" height="88"/><path d="M420 88 h44 l-6 40 h-32 z"/></g>
{glow("#f6b81c",.35)}'''
V['kueche']=('Angedeutete Küche', lambda f: kitchen+wrap(art('#d9c2b6'),f))
# 5 Tomatenrot mit Kreis
V['rot']=('Tomatenrot mit Lichtkreis', lambda f: f'<rect width="512" height="512" fill="#a92f1b"/><circle cx="256" cy="250" r="{196*f+10}" fill="#fff1ec"/>'+wrap(art(),f*0.92))
import json
for k,(n,fn) in V.items():
    for nm,f,rx in [('icon',1,0),('round',1,112),('mask',0.8,0)]:
        open(f'/tmp/wichtel/bg_{k}_{nm}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="{rx}"/></clipPath><g clip-path="url(#c)">{fn(f)}</g></svg>')
json.dump([[k,v[0]] for k,v in V.items()],open('/tmp/wichtel/bg.json','w'))
print('ok')
