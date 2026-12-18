exec(open('/tmp/wichtel/bg.py').read().split("V={}")[0])
def kitchen(wall, tile, counter, top, deco, glowc, glowo):
    return f'''<rect width="512" height="512" fill="{wall}"/>
{''.join(f'<rect x="{x+6}" y="{y+6}" width="84" height="84" rx="10" fill="{tile}"/>' for x in range(-10,520,96) for y in range(-30,330,96))}
<rect x="0" y="366" width="512" height="146" fill="{counter}"/>
<rect x="0" y="356" width="512" height="18" fill="{top}"/>
<g fill="{deco}"><rect x="60" y="0" width="8" height="70"/><circle cx="64" cy="96" r="26"/><rect x="438" y="0" width="8" height="88"/><path d="M420 88 h44 l-6 40 h-32 z"/></g>
{glow(glowc,glowo)}'''
V={
 'dunkel':('Bisher (dunkel)', kitchen('#3b2a24','#47332c','#2a1d18','#7a4b2a','#6b5148','#f6b81c',.35),'#d9c2b6'),
 'karamell':('1 · Warmes Karamell', kitchen('#b9805a','#c8936d','#7a4b2a','#e0a86a','#8f5a38','#ffd9a0',.55),'#fff3e6'),
 'salbei':('2 · Salbeigrüne Fliesen', kitchen('#6f9a72','#84ad86','#8a5a36','#c98a4b','#4f7a53','#e8f5d8',.5),'#f2fbe9'),
 'blau':('3 · Hellblaue Fliesen', kitchen('#5e8fbd','#74a3cf','#8a5a36','#c98a4b','#41709d','#e6f1ff',.5),'#eef6ff'),
}
import json
for k,(n,bgsvg,steam) in V.items():
    for nm,f,rx in [('icon',1,0),('round',1,112),('mask',0.8,0)]:
        open(f'/tmp/wichtel/k_{k}_{nm}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="{rx}"/></clipPath><g clip-path="url(#c)">{bgsvg}{wrap(art(steam),f)}</g></svg>')
json.dump([[k,v[0]] for k,v in V.items()],open('/tmp/wichtel/k.json','w'))
