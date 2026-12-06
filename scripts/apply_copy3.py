import sys
path=sys.argv[1]
t=open(path,encoding='utf-8').read()
fails=[]
def R(old,new,cnt=1):
    global t
    c=t.count(old)
    if c==0: fails.append('MISSING: '+old[:90]); return
    if cnt and c!=cnt: fails.append('COUNT %d!=%d: %s'%(c,cnt,old[:90]))
    t=t.replace(old,new)
SVG='<svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100"/></svg>'
SVG2='<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100"/></svg>'
IMG='<img src="/site/d8ac7914d4.jpg" alt="A handwritten slip reading sandalwood beside an amber dropper bottle and felted wool balls" loading="lazy">'
R('<div class="slot s2">'+SVG+'<p><b class="up">Photo 03 · Scent Stories</b><br>People playing and smelling, or the zine</p></div>','<div class="slot s2 pic">'+IMG+'</div>')
R('<div class="slot s2 ">'+SVG2+'<p><b class="up">Photo 03 · Scent Stories</b><br>People playing and smelling</p></div>','<div class="slot s2 pic">'+IMG+'</div>')
R('Let the wax melt right across the top on the first burn, so it burns evenly from then on. Burn time: <span class="tbc">to be confirmed</span>.','Let the wax melt right across the top on the first burn, so it burns evenly from then on. Burn time: 15-20 hours.')

import re as _re
m=_re.search(r'</svg></div><ul><li><figure><img src="/site/[^"]+" alt="Placeholder picture of a floating candle".*?</ul>(?=<button class="btn pop" data-addf>)',t,_re.S)
if m:
    t=t[:m.start()]+'</svg></div><figure class="fphoto"><img src="/site/4532eddeac.jpg" alt="Flower-shaped floating candles in cream wax on a black surface" loading="lazy"></figure>'+t[m.end():]
else: fails.append('MISSING floats list')
open(path,'w',encoding='utf-8').write(t)
print('\n'.join(fails) or 'ALL OK')
