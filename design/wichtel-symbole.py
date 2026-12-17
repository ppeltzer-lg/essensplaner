exec(open('/tmp/wichtel/gen4.py').read().split("for k,(name,hat)")[0])
hat=H['koch'][1].replace('stroke="{LINE}"'.format(LINE=LINE),'stroke="#d9b8a8"').replace('stroke-width="6"','stroke-width="8"')
P='/home/user/essensplaner/public/'
fig=svg(base(hat), vb='40 40 440 470')
open('/home/user/essensplaner/src/assets/kuechenwichtel.svg','w').write(fig)
box=(56,60,456,492)
def ic(scale_f, rx=0, box=box, steam=True):
    x0,y0,x1,y1=box; sc=min(440/(x1-x0), 450/(y1-y0))*scale_f
    art=base(hat, False)
    if not steam: art=art.split('{sp}')[0] if False else art.replace(art[art.index('<path d="M140 140'):art.index('<ellipse cx="256" cy="300"')],'')
    g,_=icon(art,CREAM,sc,box); return svg(g,bg=CREAM,rx=rx)
open('/tmp/wichtel/out_icon.svg','w').write(ic(1))
open('/tmp/wichtel/out_mask.svg','w').write(ic(0.78))
open(P+'favicon.svg','w').write(ic(1.0, rx=112, box=(80,120,432,490), steam=False))
print('ok')
