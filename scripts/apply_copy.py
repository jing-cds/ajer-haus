import sys,re
path=sys.argv[1]
t=open(path,encoding='utf-8').read()
fails=[]
def R(old,new,n=1):
    global t
    c=t.count(old)
    if c==0:
        fails.append('MISSING: '+old[:90]); return
    if n and c!=n:
        fails.append('COUNT %d!=%d: %s'%(c,n,old[:90]))
    t=t.replace(old,new)

# header / home
R('<span>·</span> <br>Or collect in Melbourne CBD','<span>·</span> <br>or collect in Melbourne CBD')
R('<span class="up">Draft line · replace with your quote</span>','')
R('Smell what happened there.','Smell what happens there.')
R('<h2>Four places. <em>One is open.</em></h2><p>Tap a place to open its stamp. P.01 is open for pre-order. The other three are coming soon.</p>',
  '<h2>Scent <em>Map</em></h2><p>Tap a place to open its stamp and read on the scent. Place 01 Strangers at the Shrine is open for pre-order!</p>')
# name
R('Shrine of <em>Remembrance</em>','Strangers at the <em>Shrine</em>',0)
R('Shrine of Remembrance','Strangers at the Shrine',0)
# scent copy (eucalyptus) everywhere
R('Native frangipani · oud · sweet · woody, with sandalwood & cedar','Native eucalyptus · mango · citrus · sweet · cool',0)
R('Native frangipani · oud · sweet · woody','Native eucalyptus · mango · citrus · sweet · cool',0)
# map card quotes
R('<p class="mem">“A quiet hour on the steps, with something sweet on the air.”</p>','<p class="mem">“A quiet hour on the steps with something sweet in the air.”</p>')
R('<p class="mem">“A lane, a late night, smoke still in your jacket.”</p>','<p class="mem">“A lane, a late night, smoke stilled in your jacket.”</p>')
R('<p class="mem">“Eucalyptus on the breeze as the river goes gold.”</p>','<p class="mem">“Flowing breeze of warmth as the river shimmers gold.”</p>')
R('<p class="mem">“Lime in the glass and the square still humming.”</p>','<p class="mem">“The square never stops humming.”</p>')
# home teasers
R('<span class="up">○ Coming soon</span><h2>Candles that <em>float.</em></h2><button class="btn" data-wait="floating">Notify me</button>',
  '<span class="up">Sculpture Candles</span><h2>Candles that <em>float.</em></h2><button class="btn" data-wait="floating">Pre-order</button>')
R('Scent Stories · No serious faces required','Scent Stories')
# gifting
R('<p>Our options in one PDF, to keep or pass on.</p>','<p>Our options in one.</p>')
R('Candles come in lots of 24. Add-ons are priced in your quote.','Your scented candles come in lots of 24, add-ons your personalised touches to gift.')
R('<li>Your logo on a lid sticker or card</li><li>Draft timing: about 2–3 weeks</li>','<li>Your logo or graphics on a lid sticker or card</li><li>Turnaround: about 2–3 weeks</li>')
R('<li>Existing scent</li><li>Co-branded label in your colours</li><li>Draft timing: about 4–5 weeks</li>','<li>Existing Place Collection scent</li><li>Co-branded label in your colours</li><li>Turnaround: about 3-4 weeks</li>')
R('<li>Existing scent, or add a new one</li><li>Draft timing: about 5–7 weeks</li>','<li>Existing Place Collection scent or create a new one</li><li>Turnaround: about 4-8 weeks</li>')
R('Kraft paper + ribbon','Mini bag + ribbon',0)
# tier 03 add-ons: scent first, label rename
a3=('<button type="button" class="addon" data-tier="03" data-add-on="story" aria-pressed="false"><i aria-hidden="true">+</i>Scent Story session</button>')
b3=('<button type="button" class="addon" data-tier="03" data-add-on="scent" aria-pressed="false"><i aria-hidden="true">+</i>New scent</button>')
R(a3+b3,b3.replace('>New scent<','>Your new scent by Ajer Haus<')+a3)
# tier 04 card (after tier 03 card)
def btn(tier,k,label): return '<button type="button" class="addon" data-tier="%s" data-add-on="%s" aria-pressed="false"><i aria-hidden="true">+</i>%s</button>'%(tier,k,label)
card4=('<li data-card="04"><span class="gnum">04</span><span class="up kick">From 192 candles</span><h3>Your place, <em>sculpted</em></h3><ul class="gbul"><li>Existing sculpture candle or sculpture of your place</li><li>Existing Place Collection scent or create a new one</li><li>Turnaround: about 8-12 weeks</li></ul><div class="addons"><span class="up">Add-ons · tap to add</span><div>'
 +btn('04','sculpt','Your place sculpture')+btn('04','scent','Your new scent by Ajer Haus')+btn('04','story','Scent Story session')+btn('04','wrap','Mini bag + ribbon')
 +'</div><p class="addnote" role="status"></p></div><div class="gacts"><button class="btn dark" data-sheet="quote" data-tier="04">Get a quote →</button></div></li>')
end3='data-sheet="quote" data-tier="03">Get a quote →</button></div></li></ul></section>'
R(end3,end3.replace('</li></ul></section>','</li>'+card4+'</ul></section>'))
# how it works
R('<p>Send the form, with your logo if you have it.</p>','<p>Send the form with your logo or graphics if you have it.</p>')
R('<p>We reply in 2–3 business days.</p>','<p>Once we review your request, we reply in 2–3 business days with your tailored order and quote.</p>')
R('<p>A 50% deposit books your order.</p>','<p>A deposit books your order.</p>')
R('<p>Draft: 01 about 2–3 weeks, 02 about 4–5, 03 about 5–7.</p>','<p>Turnaround time depends on the complexity of your request from 2-12 weeks.</p>')
R('<p>Delivered in Victoria. Balance due in 14 days.</p>','<p>Balance due 5-7 days before despatching in Victoria.</p>')
R('<p class="fine">Draft steps and timing, to be confirmed.</p>','')
policy=('<section class="so-sec policy"><h2>Custom Candle <em>Payment &amp; Order Policy</em></h2><p class="mk-intro">Because every custom candle is hand-poured to order with your chosen scent and personalised label, we require payment before production begins.</p><ul>'
 '<li><b>Standard Custom Orders:</b> Full payment (100%) is required at checkout before we begin making your candles.</li>'
 '<li><b>Bulk &amp; Event Orders (48+ candles):</b> A 50% non-refundable deposit is required to lock in your order date and cover custom materials. The remaining 50% balance is due at least 7 days before dispatch or local pickup.</li>'
 '<li><b>Design Approval:</b> For personalised labels, we will send you a digital copy to approve before pouring. Please check all spelling and details carefully, as changes cannot be made once production starts.</li>'
 '<li><b>Cancellations &amp; Refunds:</b> Because custom items cannot be restocked or resold, deposits and payments for custom orders are non-refundable once production has started.</li></ul></section>')
cf='<div class="collfoot"><button class="btn pop" data-sheet="quote">Request a quote →</button></div>'
R(cf,cf+policy)
# scent stories
R('<p>Two chapters, Chill and Intense.</p>','<p>Two chapters | Chill and Intense.</p>')
R('<h3>A story for <em>your team</em></h3>','<h3>A story for <em>your people</em></h3>')
R('A private session for studios, stays and teams, built around a place that matters to you.','A private session for studios, stays, teams, built around a place that matters to you.')
R('<p>Pour your own candle, in a small group, with us. Details are still being planned.</p>','<p>Pour your own candle in a small group with us. Details to be shared soon.</p>')
R('A free scent party where we explored how scent connects us to places, memories and each other.','An open for all scent party where we explored how scent memories connect us to places and each other.')
R('<p>It ended with a mini scent ball to take home.</p>','<p>The session ended with a mini take-home scent ball and lots of laughters.</p>')
R('<p>Decode clues, crack the scent code and take home a mini scent ball.</p>','<p>Decode clues, crack the scent code and take home a mini scent ball.</p><p>The session ended with scent codes cracked, clues decoded and a crowned favourite scent.</p>')
# scent store
R('Four places so far. Tap a stamp to open it, peel the corner for the memory, or go on to its page.','Four places so far: tap a place stamp to open it, peel the corner for the memory or go on to its page.')
R('<span class="up kick">Coming soon</span><h2 id="floatH">','<h2 id="floatH">')
R('<p>A mix of shapes and scents. These are placeholder pictures until the photographs are ready.</p>','<p>A mix of shapes and scents, these are sculptural candles that float in water.</p>')
R('<b>3 for $18</b> · pick any three when they float.','<b>3 for $18</b> · random selection by Ajer Haus')
R('<button class="btn pop" data-wait="floating">Tell me when they float</button>','<button class="btn pop" data-wait="floating">Pre-order</button>')
# product page
R('<p class="price"><b>$26</b>AUD · 90g soy-coconut tin</p>','<p class="price"><b>$26</b>AUD · 90g soy-coconut wax</p>')
R('Pre-order open, not shipping yet. Dispatch <span class="tbc">[date to confirm]</span>.','Pre-order open. Dispatch and collection points start 18th December 2026.')
R('<p class="lead">“A quiet hour on the steps, with something sweet on the air.”</p>','<p class="lead">“A quiet hour on the steps with something sweet on the air.”</p>')
R('<div><dt>Vessel</dt><dd>Silver tin with lid</dd></div><div><dt>Made</dt><dd>Hand-poured in Naarm</dd></div><div><dt>Burn time</dt><dd><span class="tbc">To be confirmed</span></dd></div><div><dt>Wick</dt><dd><span class="tbc">To be confirmed</span></dd></div></dl><p><b>What’s in it:</b> soy-coconut wax and fragrance. The full ingredient and safety information will be here and on the tin label. Contact us if you have allergies or sensitivities.</p>',
  '<div><dt>Vessel</dt><dd>Silver tin with lid, reusable</dd></div><div><dt>Made</dt><dd>Hand-poured in Naarm</dd></div><div><dt>Burn time</dt><dd>15-20 hours</dd></div><div><dt>Wick</dt><dd>Soy wax coated cotton</dd></div></dl><p><b>What’s in it:</b> soy-coconut wax and fragrance. The full ingredient list:</p><ul class="ings"><li>Soy-coconut wax</li><li>Native eucalyptus</li><li>Mango</li><li>Coconut</li><li>Blood orange</li></ul><p>Safety information is also on the tin label. Contact us if you have allergies or sensitivities.</p>',1)
R('<p>Trim the wick to about 5mm, burn on a heatproof surface away from anything flammable, keep away from children and pets, never leave it burning unattended, and put the lid on to snuff it.</p><p><span class="tbc">Check against the tin’s warning label.</span></p>',
  '<p><b>First burn</b></p><ul><li>For your first burn, we recommend burning 2-3 hours to achieve a full melt pool and reach the edges of the containers. Your candle wax remembers its first burn.</li></ul><p><b>Care</b></p><ul><li>Keep your candle in cool places.</li><li>You may notice white patches “frosting” on your candle surface gradually. This is a sign of natural wax recrystallising in different environments and does not affect how your candle burns or smells!</li></ul><p><b>Lighting care</b></p><ul><li>Trim the wick to about 5mm before lighting.</li><li>Avoid burning your candle for more than 3 hours in a session as your container may overheat.</li><li>Burn on a heatproof surface away from anything flammable.</li><li>Keep away from children and pets.</li><li>Never leave it burning unattended.</li><li>Put the lid on to snuff it.</li></ul><p><span class="tbc">Check against the tin’s warning label.</span></p>')
R('<ol><li>You pay in full when you order.</li><li>One parcel, sent on the pre-order dispatch date.</li><li>Delivered in Victoria, or collected at the first announced CBD pickup after dispatch.</li><li>We email you when it ships, and again if the date moves.</li></ol>',
  '<ol><li>Pay in full when you order.</li><li>We will send your order on the dispatch dates starting 18-20th December 2026. One parcel, sent on the pre-order dispatch date.</li><li>We deliver in Victoria via AusPost or you can collect at the first announced CBD pickup point. We will announce the pickup point on our socials and send an email to you. Come say hi!</li><li>We email you when it ships.</li></ol>')
R('<p>Victoria only: $10.20, free from $75. Announced CBD pickup is free.</p><p>Australian Consumer Law guarantees always apply.</p><p><button class="inl" data-info="ship">','<p>Victoria only: $10.20, free from $75. Announced CBD pickup is free.</p><p><button class="inl" data-info="ship">')
R('<p>A space to collect what the place feels like, beyond how it smells. The prompts are ideas to look for; nothing has been collected on site yet.</p>\n<div class="hunt"><figure><div class="slot s2"><svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100"/></svg><p><b class="up">Texture 01 · To collect</b><br>Close-up photo</p></div><figcaption>Stone',
  '<p>A journal from the Ajer Haus team to collect what this place feels like beyond how it smells.</p>\n<div class="hunt"><figure><div class="slot s2"><svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100"/></svg><p><b class="up">Texture 01 · To collect</b><br>Close-up photo</p></div><figcaption>Stone')
R('<p class="fn-note">The Shrine is a war memorial. Photograph quietly, take no rubbings or objects, and check its rules on photography and brand use first.</p>','<p class="fn-note">The Shrine is a place of memorial of those who fought.</p>')
# footer
R('<button class="btn pop" type="submit">Subscribe</button><p class="ft-fine">Unsubscribe any time.</p>','<button class="btn pop" type="submit">Join</button>')
R('<span class="soc-t">Instagram @ajerhaus</span>','<span class="soc-t">@ajerhaus</span>')
R('<span class="soc-t">TikTok @ajerhaus</span>','<span class="soc-t">@ajerhaus</span>')
R('<h3>A little fortune</h3>','<h3>A little fortune for you</h3>')
R('<p>Soy-coconut wax in a silver tin, hand-poured in Naarm.</p>','<p>Soy-coconut wax in a reusable silver tin, small batch hand-poured production in Naarm, Melbourne.</p>')
# contact
R('An order, a pickup, gifting or a Scent Story. Send us a note.','An order, a pickup or a Scent Story. Send us a note.')
# FAQ
R('<summary>What is Ajer Haus?</summary><p>A Melbourne scent house about memory, place and scent. The Place Collection is 90g soy-coconut candles in silver tins, each one a place in Melbourne. Four places are on the map now.</p>',
  '<summary>Who is Ajer Haus?</summary><p>A Melbourne scent house about memory, place and scent. Made by two friends, two designers, one candle lover and another becoming, into a playful scent world of colours. This gender-neutral scent collection is for travellers and those who wish to pocket a place with them.</p>')
R('<p>The Strangers at the Shrine is open for pre-order at $26 AUD. The other three places are coming soon.</p>','<p>Strangers at the Shrine and Ajer Haus’ sculptural floating candles are now open for pre-order.</p>',0)
R('We email you when it ships, and again if the date moves. If your order mixes in-stock and pre-order candles, everything ships together on the pre-order dispatch date. Dispatch date: <span class="tbc">to be confirmed</span>.','We email you when it ships or is ready for pickup. Dispatch date: 18-20th December 2026.')
R('Delivery is $10.20, free on orders from $75. Pickup in the Melbourne CBD is free; we will tell you where and when.','Delivery is $10.20 flat fee, free on orders from $75. Pickup in the Melbourne CBD is free; we will message you where and when.')
R('Australian Consumer Law guarantees always apply: if a candle arrives faulty or is not as described, we will make it right.','Australian Consumer Law guarantees apply: if a candle arrives faulty or is not as described, we will make it right for you.')
R('Contact us if you have allergies or sensitivities.</p></details>\n<details><summary>Do you do gifting?','Check carefully if you have allergies or sensitivities.</p></details>\n<details><summary>Do you do gifting?')
R('with custom messages and delivery to many addresses. You can add a gift message and ship to a different address within Victoria. <span class="tbc">Confirm checkout supports gift messages.</span>','They can come with custom messages and be delivered to many addresses within Victoria.')
R('Yes. Gifting for people you love, for businesses, and for weddings, parties and other events, They','Yes. Gifting for people you love, for businesses, and for weddings, parties and other events. They',0)
R('An evening where we tell the story behind a place and let you smell it. Past stories live on the Scent Stories page.','An evening where we introduce a place and invite you to co-create the scent for the place. Crowd’s favourite inspires Ajer Haus’ next signature place scent.')
open(path,'w',encoding='utf-8').write(t)
print('\n'.join(fails) or 'ALL OK')
