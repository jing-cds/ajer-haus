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
# floating candle buttons now add to the bag
R('<button class="btn" data-wait="floating">Pre-order</button>','<button class="btn" data-addf>Pre-order</button>')
R('<button class="btn pop" data-wait="floating">Pre-order</button>','<button class="btn pop" data-addf>Pre-order</button>')
# product page quotes match the map cards
R('<p class="lead">“A quiet hour on the steps with something sweet on the air.”</p>','<p class="lead">“A quiet hour on the steps with something sweet in the air.”</p>')
R('<p class="lead">“A lane, a late night, smoke still in your jacket.”</p>','<p class="lead">“A lane, a late night, smoke stilled in your jacket.”</p>')
R('<p class="lead">“Eucalyptus on the breeze as the river goes gold.”</p>','<p class="lead">“Flowing breeze of warmth as the river shimmers gold.”</p>')
R('<p class="lead">“Lime in the glass and the square still humming.”</p>','<p class="lead">“The square never stops humming.”</p>')
SVG='<svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100"/></svg>'
PH=[('1 of 4: The candle','Photo 1 · The candle','Straight-on, label facing','750aecf06d','Strangers at the Shrine tin, label facing the camera','50% 50%'),
    ('2 of 4: Lit','Photo 2 · Lit','Evening light','0577ba9df0','The tin with its lid off, wax and wick showing','50% 55%'),
    ('3 of 4: Lid off','Photo 3 · Lid off','Wax and wick','b218fdd89a','The open tin on granite with the lid propped beside it','55% 60%'),
    ('4 of 4: In place','Photo 4 · In place','The tin at the Shrine, photo rules permitting','401382fc25','The tin on the granite edge of the pool at the Shrine','80% 55%')]
TH=['The candle','Lit','Lid off','In place']
for i,(lab,b,sub,img,alt,pos) in enumerate(PH):
    old='<div class="slide" role="group" aria-label="'+lab+'"><div class="slot main">'+SVG+'<p><b class="up">'+b+'</b><br>'+sub+'</p></div></div>'
    new='<div class="slide" role="group" aria-label="'+lab+'"><img class="photo" src="/site/'+img+'.jpg" alt="'+alt+'" style="object-position:'+pos+'"'+(' loading="lazy"' if i else '')+'></div>'
    R(old,new)
    R('<span class="th blank">'+str(i+1)+'</span><small>'+TH[i]+'</small>','<span class="th"><img src="/site/'+img+'.jpg" alt="" loading="lazy"></span><small>'+TH[i]+'</small>')
R('<div class="slot s2">'+SVG+'<p><b class="up">Photo 02 · Floating candles</b><br>Once real samples exist</p></div>','<div class="slot s2 pic"><img src="/site/4532eddeac.jpg" alt="Flower-shaped floating candles in cream wax on a dark surface" loading="lazy"></div>')
open(path,'w',encoding='utf-8').write(t)
print('\n'.join(fails) or 'ALL OK')
