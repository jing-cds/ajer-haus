import sys
p=sys.argv[1]
s=open(p,encoding='utf-8').read()
if 'id="i-care"' in s: print('already'); sys.exit()
tpl=('<template id="i-care"><h2 id="infoTitle">Care <em>guide.</em></h2>'
'<p>A few small habits help it burn evenly and keep the scent true from the first light to the last.</p>'
'<h3>Trim the wick</h3><p>Before each light, trim the wick to about 5mm. Clear away any trimmings from the wax.</p>'
'<h3>Set it down well</h3><p>Burn it on a flat, heatproof surface, away from draughts, curtains, shelves and anything flammable.</p>'
'<h3>Give the first burn time</h3><p>Let the wax melt right across the top on the first burn, so it burns evenly from then on. Burn time: <span class="tbc">to be confirmed</span>.</p>'
'<h3>Snuff it with the lid</h3><p>Put the lid on to put it out. It keeps the scent in, too. Let the tin cool before you move it.</p>'
'<h3>Keep it between burns</h3><p>Store it with the lid on, out of direct sun and heat, so the wax and scent stay as they were made.</p>'
'<h3>Safety</h3><p>Never leave a burning candle unattended. Keep it away from children and pets. The tin and the flame get hot, so don’t touch them while lit or just after. Stop burning when about 1cm of wax is left. <span class="tbc">Confirm against the tin’s warning label.</span></p>'
'<h3>Floating candles</h3><p>Float them in a bowl or basin of water, never directly on a surface. Keep the bowl clear of anything flammable and never leave it lit. <span class="tbc">Full floating-candle guidance to be added before they go on sale.</span></p>'
'<p>Allergies or sensitivities? Contact us before you light.</p>'
'<p class="more-q">Questions about your candle? <button class="inl" data-info="contact">Contact us →</button></p></template>\n')
m='<template id="i-ship">'
assert m in s
s=s.replace(m,tpl+m,1)
open(p,'w',encoding='utf-8').write(s); print('ok')
