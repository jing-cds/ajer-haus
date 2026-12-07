import sys,re
path=sys.argv[1]
t=open(path,encoding='utf-8').read()
pat=re.compile(r'<div class="slot s2 ?">(?:(?!</div>).)*?Photo 08 · Gift set(?:(?!</div>).)*?</div>',re.S)
new='<div class="slot s2 pic"><img src="/site/6bea17d49e.jpg" alt="A silver candle tin with a logo lid sticker beside a gift card" loading="lazy"></div>'
t,n=pat.subn(new,t)
open(path,'w',encoding='utf-8').write(t)
print('replaced',n)
