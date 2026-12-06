// The single-page storefront: views, map, bag, forms. Markup is in src/site/body.html.
import { readCart, writeCart, CART_EVENT } from '../data/cart.js';
import { applyText } from '../lib/siteContent.ts';
import { MAX_QTY } from '../data/shop.js';

const P={"shrine": {"no": "01", "name": "Strangers at the <em>Shrine</em>", "plain": "Strangers at the Shrine", "bg": "#2C187A", "open": true, "short": "Shrine"}, "hosier": {"no": "02", "name": "Love Affair <em>at Hosier</em>", "plain": "Love Affair at Hosier", "bg": "#B8144A", "open": false, "short": "Hosier"}, "yarra": {"no": "03", "name": "Yarra <em>at Dusk</em>", "plain": "Yarra at Dusk", "bg": "#EDBA4C", "open": false, "short": "Yarra"}, "fed": {"no": "04", "name": "Night Out <em>at Fed Square</em>", "plain": "Night Out at Fed Square", "bg": "#3A6E67", "open": false, "short": "Fed Square"}};
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const smooth=()=>reduce.matches?'auto':'smooth';
const state={items:{...readCart().items},method:'delivery',joined:new Set(),buyer:{name:'',email:'',address:'',suburb:'',postcode:'',marketingOptIn:false}};
const NAMES={floating:'Floating candles',stories:'the next Scent Story',workshops:'candle-making workshops'};
Object.keys(P).forEach(k=>NAMES[k]=P[k].plain);

/* navigation */
const nav=$('#nav'),menu=$('#menuBtn');
const closeMenu=()=>{nav.classList.remove('show');menu.setAttribute('aria-expanded','false')};
menu.onclick=()=>menu.setAttribute('aria-expanded',nav.classList.toggle('show'));
let view='home';
// Places whose product pages and field notes are not open yet: only their stamp is.
const LOCKED=['p-hosier','p-yarra','p-fed'];
function show(v,push=true){
 if(LOCKED.includes(v))v='stamps';
 closeMenu();if(v===view)return;view=v;setTimeout(()=>dispatchEvent(new Event('scroll')));
 $$('.view').forEach(x=>x.hidden=x.id!==v);
 if(push)try{history.pushState(null,'','#'+v)}catch{}
 scrollTo({top:0,behavior:'instant'});const h=$('#'+v+' h1[tabindex]');if(h&&v!=='home')h.focus({preventScroll:true});
}
const fromHash=()=>{const h=location.hash.slice(1),el=h&&document.getElementById(h);return el&&el.classList.contains('view')&&!LOCKED.includes(h)?h:'home'};
addEventListener('popstate',()=>{$$('dialog[open]').forEach(d=>d.close());show(fromHash(),false)});
function go(id){const el=document.getElementById(id);show('home');closeMenu();el.scrollIntoView({behavior:smooth(),block:'start'})}
$$('[data-more]').forEach(b=>b.onclick=()=>{$('#place').close();show('p-'+b.dataset.more)});
$$('[data-map]').forEach(b=>b.onclick=()=>go('mapsec'));
$$('[data-view]').forEach(b=>b.onclick=()=>{const v=b.dataset.view;if(v===view){closeMenu();scrollTo({top:0,behavior:smooth()})}else show(v)});
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));

/* menu: hides on scroll down, returns on scroll up (as in the original site) */
const head=$('header');let lastY=scrollY;
addEventListener('scroll',()=>{const y=Math.max(0,scrollY),d=y-lastY;if(y<10)head.classList.remove('compact');if(Math.abs(d)<6&&y>0)return;lastY=y;if(y>140)head.classList.add('compact');else if(y<10)head.classList.remove('compact');
 head.classList.toggle('hide',d>0&&y>140&&!nav.classList.contains('show'))},{passive:true});

/* gif pause + reduced motion */
const gif=$('#gif'),pause=$('#pause'),MOVING=gif.src,STILL='/site/4592545edc.jpg';
function still(on){gif.parentElement.classList.toggle('paused',on);gif.src=on?STILL:MOVING;pause.textContent=on?'Play':'Pause';pause.setAttribute('aria-pressed',on)}
gif.onclick=()=>still(pause.getAttribute('aria-pressed')!=='true');
pause.onclick=()=>still(pause.getAttribute('aria-pressed')!=='true');
if(reduce.matches)still(true);

/* map -> stamp card */
const map=$('#map'),pins=$$('.lmPlace',map),mapbox=$('.mapbox'),place=$('#place'),ORDER=Object.keys(P);
function frame(){const w=mapbox.clientWidth,h=mapbox.clientHeight;if(!w||!h)return;const a=w/h,tall=a<1.05;
 $('.lay-tall',map).style.display=tall?'':'none';$('.lay-wide',map).style.display=tall?'none':'';
 const[x0,y0,x1,y1]=tall?[665,76,1215,1348]:[525,6,1305,950];
 const vh=Math.max(y1-y0,(x1-x0)/a),vw=vh*a;map.setAttribute('viewBox',[(x0+x1-vw)/2,(y0+y1-vh)/2,vw,vh].map(Math.round).join(' '))}
frame();new ResizeObserver(frame).observe(mapbox);
let picked='shrine';
function mark(id){pins.forEach(g=>g.classList.toggle('on',g.dataset.place===id))}
function unpeel(){$$('.peel.open').forEach(x=>setPeel(x,false))}
function setPeel(box,on){
 box.classList.toggle('open',on);
 const b=$('.corner',box);b.setAttribute('aria-expanded',on);b.setAttribute('aria-label',on?'Close the corner':'Peel the corner to read the memory');
 $('span',b).textContent=on?'Close ↺':'Peel ↘';$('.memlayer',box).setAttribute('aria-hidden',!on);$('.face',box).setAttribute('aria-hidden',on);
}
$$('.corner').forEach(b=>b.onclick=()=>setPeel(b.parentElement,!b.parentElement.classList.contains('open')));
function pick(id){
 picked=id;mark(id);unpeel();place.dataset.card=id;
 $$('.sheetp').forEach(c=>c.hidden=c.dataset.card!==id);
 $('#posP').textContent='P.'+P[id].no+' of 04';
 place.setAttribute('aria-label',P[id].plain+' card');
 if(!place.open)place.showModal();
}
const step=d=>pick(ORDER[(ORDER.indexOf(picked)+d+ORDER.length)%ORDER.length]);
$('#prevP').onclick=()=>step(-1);$('#nextP').onclick=()=>step(1);
$('#placeClose').onclick=()=>place.close();
place.addEventListener('click',e=>{if(e.target===place)place.close()});
place.addEventListener('close',()=>{mark(null);unpeel();unshow()});
function unshow(){pins.forEach(x=>x.classList.remove('shown','touched'))}
map.addEventListener('click',e=>{if(!e.target.closest('.lmPlace'))unshow()});
pins.forEach(g=>{const p=P[g.dataset.place];g.setAttribute('aria-label',p.plain+(p.open?', pre-order open':', coming soon')+'. Open card');g.setAttribute('aria-haspopup','dialog');
 g.addEventListener('pointerdown',e=>{g.dataset.pt=e.pointerType});
 g.addEventListener('click',()=>{const touch=g.dataset.pt==='touch'||g.dataset.pt==='pen';g.dataset.pt='';
  if(touch&&!g.classList.contains('shown')){unshow();g.classList.add('shown','touched');live.textContent=p.plain+(p.open?', pre-order open':', coming soon')+'. Tap again to open';return}
  pick(g.dataset.place)});
 g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(g.dataset.place)}})});
function tablist(list,choose){list.forEach((t,i)=>{t.onclick=()=>choose(t);t.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();const n=list[(i+d+list.length)%list.length];choose(n);n.focus()}})}
$$('[data-open]').forEach(b=>b.onclick=()=>{go('mapsec');pick(b.dataset.open)});

/* story page */
$$('.poster').forEach(b=>b.onclick=()=>{const on=!b.classList.contains('front');$$('.poster').forEach(x=>{x.classList.toggle('front',x===b&&on);x.setAttribute('aria-pressed',x===b&&on)})});
/* stamp + status */
function stamp(id,text,box){const s=box?$('.stamp',box):$('#card-'+id+' .stamp');if(!s)return;s.textContent=text;s.classList.remove('go');void s.offsetWidth;s.classList.add('go')}
const live=document.createElement('div');live.className='sr';live.setAttribute('role','status');document.body.appendChild(live);
/* every form goes through here; a failed request throws a message that is safe to show */
async function api(path,data){
 let r;try{r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})}catch{throw new Error('Couldn’t connect. Check your connection and try again.')}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Something went wrong. Please try again.');return j}
const SLUG={shrine:'shrine-of-remembrance',hosier:'love-affair-at-hosier',yarra:'yarra-at-dusk',fed:'night-out-at-fed-square'};
const joinList=(email,ids,gotcha)=>api('/api/subscribe',{email,source:'notify-me',interests:ids,productSlug:SLUG[ids[0]],_gotcha:gotcha||''});
/* hidden field that only bots fill in */
const trap=f=>{if(!f.elements._gotcha){const i=document.createElement('input');i.type='text';i.name='_gotcha';i.tabIndex=-1;i.autocomplete='off';i.setAttribute('aria-hidden','true');i.style.cssText='position:absolute;left:-9999px;width:1px;height:1px;opacity:0';f.appendChild(i)}};

function refresh(){
 $('#count').textContent=bagCount();
 $$('[data-add]').forEach(b=>b.textContent=state.items.shrine?'✓ In your bag · view':'Pre-order P.01');
 $$('[data-addf]').forEach(b=>b.textContent=state.items.floating?'✓ In your bag · view':'Pre-order');
 $$('[id^="p-"] [data-wait]').forEach(x=>x.textContent=state.joined.has(x.dataset.wait)?'✓ We’ll email you':'Coming soon · Notify me');
 $$('.sheetp [data-wait]').forEach(x=>x.textContent=state.joined.has(x.dataset.wait)?'✓ We’ll email you':'Coming soon · Notify me');
 $$('.duo [data-wait]').forEach(x=>{if(state.joined.has(x.dataset.wait))x.textContent='✓ On the list'});
 $$('#story [data-wait],#book1 [data-wait],#stamps .floats [data-wait]').forEach(x=>{if(state.joined.has(x.dataset.wait))x.textContent='✓ On the list'});
}
function add(b){
 const box=b.closest('.sheetp')||b.closest('.pbuy');
 setQty('shrine',1);stamp('shrine','ADDED TO BAG',box);live.textContent='Strangers at the Shrine added to your bag';
}
$$('[data-add]').forEach(b=>b.onclick=()=>state.items.shrine?openBag():add(b));
$$('[data-addf]').forEach(b=>b.onclick=()=>{if(!state.items.floating)setQty('floating',1);openBag()});

/* sheets */
const sheet=$('#sheet'),body=$('#sheetBody');
function open(kicker,html){$('#sheetKicker').textContent=kicker;body.innerHTML=html;if(!sheet.open)sheet.showModal()}
$('#sheetClose').onclick=()=>sheet.close();
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
const validEmail=v=>/^\S+@\S+\.\S+$/.test(v);
function handle(form,check,done){
 trap(form);
 form.addEventListener('submit',async e=>{e.preventDefault();const err=$('.qerr',form)||$('.err',form),btn=$('[type=submit]',form),bad=check(form);err.textContent=bad||'';if(bad)return;
  btn.disabled=true;try{await done(form)}catch(x){err.textContent=x.message}btn.disabled=false});
}
const emailField=(label='Email')=>`<label class="field">${label}<input type="email" name="email" placeholder="you@email.com" autocomplete="off"></label>`;
function openWait(id){
 open(P[id]?'P.'+P[id].no+' · Coming soon':'Coming soon',`<h2>Be first <em>to know.</em></h2><p>We’ll email you about <b>${NAMES[id]}</b>. No payment and no reserved stock.</p><form novalidate>${emailField()}<p class="err" role="alert"></p><button class="btn dark w" type="submit" style="margin-top:14px">Notify me</button><p class="fine">Unsubscribe any time.</p></form>`);
 handle($('form',body),f=>validEmail(f.email.value)?'':'Enter an email like name@example.com.',async f=>{await joinList(f.email.value,[id],f.elements._gotcha.value);state.joined.add(id);refresh();sheet.close();
  stamp(id,'ON THE LIST');live.textContent='You are on the list for '+NAMES[id];
  const c=document.getElementById('card-'+id),r=c&&c.getBoundingClientRect();
  if(!c||c.hidden||!place.open||r.bottom<80||r.top>innerHeight-80||r.right<40||r.left>innerWidth-40)open('You’re on the list',`<div class="ok">ON THE LIST</div><p style="margin-top:20px">We’ll email you about <b>${NAMES[id]}</b>. Nothing has been charged.</p>`)});
}
document.addEventListener('click',e=>{const w=e.target.closest('[data-wait]');if(w){if(!state.joined.has(w.dataset.wait))openWait(w.dataset.wait);return}
 const s=e.target.closest('[data-sheet]');if(s){s.dataset.sheet==='quote'?openQuote(s.dataset.tier):openSuggest()}});

const inline=$('#inline');
inline.addEventListener('change',()=>{$('.ok',inline).textContent='';$('.err',inline).textContent=''});
handle(inline,f=>{$('.ok',f).textContent='';return !$$('[name=place]:checked',f).length?'Pick at least one place.':validEmail(f.email.value)?'':'Enter an email like name@example.com.'},async f=>{
 const ids=$$('[name=place]:checked',f).map(i=>i.value);await joinList(f.email.value,ids,f.elements._gotcha.value);ids.forEach(i=>state.joined.add(i));refresh();$('.ok',f).textContent='ON THE LIST · '+ids.map(i=>P[i].short).join(', ')});

/* gifting: mock-up preview, add-ons and the quote form */
const ADD={"card": ["Message card", "A printed card with your words."], "wrap": ["Mini bag + ribbon", "Packed in a mini bag and tied with ribbon."], "post": ["Several addresses", "Sent to more than one address in Victoria."], "story": ["Scent Story session", "A private smell, solve and make session for your group."], "scent": ["Your new scent by Ajer Haus", "A scent made for you. It takes 8–10 weeks or more and needs a larger run, confirmed in your quote."], "sculpt": ["Your place sculpture", "A sculpted candle of your place, scoped and priced in your quote."]};
const TIERS={'01':{name:'01 · Your logo, our place',min:24,adds:['card','wrap']},'02':{name:'02 · Your colours, our world',min:48,adds:['card','wrap','post']},'03':{name:'03 · Your place, illustrated',min:96,adds:['scent','story','wrap']},
 '04':{name:'04 · Your place, sculpted',min:192,adds:['sculpt','scent','story','wrap']},
 '':{name:'Not sure yet',min:24,adds:['card','wrap','post','story','scent','sculpt']},story:{name:'Private Scent Story (team session)',min:1,adds:[]}};
const PICK={'01':new Set(),'02':new Set(),'03':new Set(),'04':new Set(),'':new Set(),story:new Set()};
const gift={logo:null,file:''};
function readLogo(input,err,done){const f=input.files[0];if(!f)return;
 if(!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)){err.textContent='Choose a PNG, JPG, WebP or SVG file.';input.value='';return}
 if(f.size>3e6){err.textContent='That file is over 3 MB. Try a smaller one.';input.value='';return}
 const r=new FileReader();r.onload=()=>{const probe=new Image();probe.onload=()=>{err.textContent='';gift.logo=r.result;gift.file=f.name;done&&done()};probe.onerror=()=>{err.textContent='Couldn’t open that image. Try another file.'};probe.src=r.result};r.readAsDataURL(f);input.value=''}
$('#gifting').addEventListener('click',e=>{
 const a=e.target.closest('.addon');if(a){const k=a.dataset.addOn,set=PICK[a.dataset.tier],on=!set.has(k);on?set.add(k):set.delete(k);a.setAttribute('aria-pressed',on);$('i',a).textContent=on?'✓':'+';a.closest('.addons').querySelector('.addnote').textContent=(on?'Added: ':'Removed: ')+ADD[k][0]+(on?'. '+ADD[k][1]:'.')}});

const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function openQuote(tier){
 tier=tier in TIERS?tier:'';
 const today=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
 open('Gifting enquiry',`<h2>Request a <em>quote.</em></h2><p>Replies in 2–3 business days.</p><form novalidate class="qform">
 <label class="field">Name<input type="text" name="fullname" autocomplete="name"></label>${emailField('Work email')}<p class="hint">A personal email is fine for weddings and parties.</p>
 <label class="field">Phone (optional)<input type="tel" name="phone" autocomplete="tel" inputmode="tel"></label>
 <label class="field">Option<select name="tier">${['01','02','03','04','','story'].map(k=>`<option value="${k}"${k===tier?' selected':''}>${TIERS[k].name}</option>`).join('')}</select></label>
 <fieldset class="qadds"><legend>Add-ons</legend><div></div></fieldset>
 <label class="field">Occasion<select name="occasion"><option value="">Choose one</option><option>Client or team gifts</option><option>Shop, stay or studio welcome</option><option>Wedding</option><option>Party or celebration</option><option>Something else</option></select></label>
 <div class="field"><label for="qQty" class="qlabel"></label><div class="stepq"><button type="button" data-step="-1" aria-label="Fewer">−</button><input type="number" id="qQty" name="qty" inputmode="numeric"><button type="button" data-step="1" aria-label="More">+</button></div><p class="hint qhint"></p></div>
 <label class="field">Needed by<input type="date" name="by" min="${today}"></label><p class="hint dhint" role="status"></p>
 <fieldset class="qlogo"><legend>Logo</legend><div class="qlogo-have"><img alt="Your logo"><span></span><button type="button" class="qrm">Remove</button></div>
  <div class="qlogo-none"><label class="qr"><input type="radio" name="logo" value="later"> I’ll send it later</label><label class="qr"><input type="radio" name="logo" value="none"> No logo</label><label class="qfile">Or upload it now<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label></div><p class="err qlerr" role="alert"></p></fieldset>
 <label class="field">Anything else? (optional)<textarea name="notes" rows="3"></textarea></label>
 <p class="err qerr" role="alert"></p><button class="btn dark w" type="submit" style="margin-top:16px">Request a quote</button></form>`);
 const f=$('form',body),q=$('#qQty',f);
 const T=()=>TIERS[f.tier.value];
 function logoUI(){$('.qerr',f).textContent='';$('.qlogo-have',f).hidden=!gift.logo;$('.qlogo-none',f).hidden=!!gift.logo;if(gift.logo){$('.qlogo-have img',f).src=gift.logo;$('.qlogo-have span',f).textContent='Uploaded: '+gift.file}}
 f.addEventListener('input',()=>{$('.qerr',f).textContent=''});
 function days(){const t=f.tier.value,d=f.by.value,need={'01':21,'02':28,'03':56,'04':84}[t];$('.dhint',f).textContent=d&&need&&(new Date(d)-new Date(today))/864e5<need?'That’s sooner than the usual turnaround for this option. We’ll say what’s possible in your quote.':''}
 function tierUI(reset){const t=f.tier.value,story=t==='story',set=PICK[t],box=$('.qadds',f);
  box.hidden=!T().adds.length;$('div',box).innerHTML=T().adds.map(k=>`<label class="chk"><input type="checkbox" name="add" value="${k}"${set.has(k)?' checked':''}><span>${ADD[k][0]}</span></label>`).join('');
  $('.qlabel',f).textContent=story?'How many people?':'How many candles?';q.step=story?1:24;q.min=T().min;if(reset||+q.value<T().min)q.value=story?'':T().min;
  $('.qhint',f).textContent=story?'':'In lots of 24. This option starts at '+T().min+'.';$('.qlogo',f).hidden=story;days()}
 f.tier.addEventListener('change',()=>tierUI(f.tier.value==='story'||!q.value));
 $('.qadds',f).addEventListener('change',e=>{const set=PICK[f.tier.value];e.target.checked?set.add(e.target.value):set.delete(e.target.value);
  const b=$(`#gifting .addon[data-tier="${f.tier.value}"][data-add-on="${e.target.value}"]`);if(b){b.setAttribute('aria-pressed',e.target.checked);$('i',b).textContent=e.target.checked?'✓':'+'}});
 $$('[data-step]',f).forEach(b=>b.onclick=()=>{const st=+q.step,min=+q.min,v=+q.value||0,d=+b.dataset.step;q.value=Math.max(min,d>0?(Math.floor(v/st)+1)*st:(Math.ceil(v/st)-1)*st)});
 f.by.addEventListener('change',days);
 $('.qfile input',f).addEventListener('change',e=>readLogo(e.target,$('.qlerr',f),logoUI));
 $('.qrm',f).onclick=()=>{gift.logo=null;gift.file='';logoUI()};
 if(tier==='story')PICK.story.clear();
 tierUI(true);logoUI();
 handle(f,()=>{const t=f.tier.value,n=+q.value,min=T().min,err=$('.qerr',f);
  const msg=!f.fullname.value.trim()?'Enter your name.':!validEmail(f.email.value)?'Enter an email like name@example.com.':f.phone.value.trim()&&(f.phone.value.replace(/\D/g,'').length<8||/[^\d\s+()-]/.test(f.phone.value))?'Check the phone number, or leave it blank.':!f.occasion.value?'Choose the occasion.':
   !(Number.isInteger(n)&&n>0)?(t==='story'?'Enter how many people.':'Enter how many candles.'):t!=='story'&&n<min?'This option starts at '+min+' candles.':t!=='story'&&n%24?'Candles come in lots of 24. Try '+Math.floor(n/24)*24+' or '+Math.ceil(n/24)*24+'.':
   !f.by.value?'Choose the date you need them.':f.by.value<today?'Choose a date from today.':t!=='story'&&!gift.logo&&!f.logo.value?'Tell us about your logo: upload it, send it later, or no logo.':'';
  err.textContent=msg;return msg},async()=>{const t=f.tier.value,adds=$$('[name=add]:checked',f).map(i=>ADD[i.value][0]);
  const rows=[['Name',f.fullname.value],['Work email',f.email.value],['Phone',f.phone.value.trim()||'Not given'],['Option',TIERS[t].name],['Add-ons',adds.join(', ')||'None'],['Occasion',f.occasion.value],[t==='story'?'People':'Candles',q.value],['Needed by',new Date(f.by.value+'T00:00').toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'})]];
  if(t!=='story')rows.push(['Logo',gift.logo?'Uploaded ('+gift.file+')':f.logo.value==='later'?'To be sent later':'No logo']);
  if(f.notes.value.trim())rows.push(['Notes',f.notes.value.trim()]);
  const upload=t!=='story'&&gift.logo;
  await api('/api/quote',{name:f.fullname.value,email:f.email.value,phone:f.phone.value,tier:t,addons:$$('[name=add]:checked',f).map(i=>i.value),occasion:f.occasion.value,quantity:+q.value,neededBy:f.by.value,
   logoStatus:t==='story'?'none':upload?'upload':f.logo.value,logo:upload?{filename:gift.file,content:gift.logo.split(',')[1]}:undefined,notes:f.notes.value,_gotcha:f.elements._gotcha.value});
  gift.logo=null;gift.file='';
  open('Gifting enquiry',`<h2>Request <em>sent.</em></h2><p>Thank you. We reply with a quote in 2–3 business days. Here’s what you sent.</p><dl class="qsum">${rows.map(r=>`<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>`)});
}
function openSuggest(){
 open('Suggest a place',`<h2>Where does <em>yours</em> happen?</h2><form novalidate><label class="field">The place<input type="text" name="place"></label>${emailField()}<p class="err" role="alert"></p><button class="btn dark w" type="submit" style="margin-top:16px">Send my spot</button></form>`);
 handle($('form',body),f=>!f.place.value.trim()?'Name the place.':!validEmail(f.email.value)?'Enter an email like name@example.com.':'',async f=>{await api('/api/suggest-place',{place:f.place.value,email:f.email.value,_gotcha:f.elements._gotcha.value});open('Suggest a place',`<h2>Got <em>it.</em></h2><p>Thank you for telling us where yours happens.</p>`)});
}
const money=c=>'$'+(c%100?(c/100).toFixed(2):c/100);
const PRODUCTS={shrine:{slug:SLUG.shrine,name:'Strangers at the Shrine',price:2600,sub:'90g tin · $26'},floating:{slug:'floating-candles',name:'Floating candles, set of 3',price:1800,sub:'3 for $18 · random selection by Ajer Haus'}};
function bagCount(){return Object.values(state.items).reduce((a,n)=>a+n,0)}
function setQty(k,n){state.items[k]=Math.max(0,Math.min(MAX_QTY,n));writeCart({items:{...state.items}});refresh()}
const field=(label,name,type,auto)=>`<label class="field">${label}<input type="${type}" name="${name}" autocomplete="${auto}" value="${esc(state.buyer[name])}"></label>`;
function openBag(){
 const keys=Object.keys(PRODUCTS).filter(k=>state.items[k]>0);
 if(!keys.length){open('Your bag','<h2>Nothing yet.</h2><p>P.01 Strangers at the Shrine and our floating candles are open for pre-order.</p><button class="btn pop w" id="bagAdd" style="margin-top:16px">Pre-order P.01 · $26</button><button class="btn w" id="bagAddF" style="margin-top:10px">Floating candles · 3 for $18</button><p class="err" role="alert"></p>');
  $('#bagAdd').onclick=()=>{setQty('shrine',1);openBag()};$('#bagAddF').onclick=()=>{setQty('floating',1);openBag()};return}
 const sub=keys.reduce((a,k)=>a+state.items[k]*PRODUCTS[k].price,0),free=sub>=7500,pickup=state.method==='pickup',ship=pickup||free?0:1020;
 const more=keys.length===1&&keys[0]==='shrine'?'Add '+Math.max(0,Math.ceil((7500-sub)/2600))+' more':'Add '+money(Math.max(0,7500-sub))+' more';
 const lines=keys.map(k=>`<div class="item"><div class="sw"${k==='floating'?' style="background:#8FBFCC"':''}></div><div class="info"><b>${PRODUCTS[k].name}</b><br>${PRODUCTS[k].sub}<br>Dispatch 18-20th December 2026<div class="qty"><button data-less="${k}" aria-label="One fewer">−</button><output aria-live="polite">${state.items[k]}</output><button data-more="${k}" aria-label="One more">+</button></div></div></div>`).join('');
 open('Your bag · pre-order',`${lines}
 <div style="margin-top:22px"><b>${pickup?'CBD pickup is free.':free?'Free Victoria delivery unlocked.':more+' for free Victoria delivery.'}</b>${pickup?'':`<div class="prog" role="progressbar" aria-label="Toward free delivery" aria-valuemin="0" aria-valuemax="75" aria-valuenow="${Math.min(75,sub/100)}"><i></i></div><span class="fine">${money(Math.min(sub,7500))} of $75</span>`}</div>
 <div style="margin-top:16px"><label class="opt"><input type="radio" name="m" value="delivery" ${pickup?'':'checked'}> Victoria delivery</label><label class="opt"><input type="radio" name="m" value="pickup" ${pickup?'checked':''}> Free announced CBD pickup</label></div>
 <div style="margin-top:16px"><div class="sum"><span>Candles</span><span>${money(sub)}</span></div><div class="sum"><span>${pickup?'Pickup':'Delivery'}</span><span>${ship?money(ship):'Free'}</span></div><div class="sum total"><span>Total</span><span>${money(sub+ship)}</span></div></div>
 <form id="checkout" novalidate style="margin-top:18px">
 ${field('Name','name','text','name')}${field('Email','email','email','email')}
 ${pickup?'':field('Street address','address','text','street-address')+field('Suburb','suburb','text','address-level2')+field('Postcode (Victoria)','postcode','text','postal-code')}
 <label class="chk"><input type="checkbox" name="marketingOptIn"${state.buyer.marketingOptIn?' checked':''}><span>Email me about new places</span></label>
 <p class="err" role="alert"></p><button class="btn dark w" type="submit" style="margin-top:14px">Continue to payment</button><p class="fine">Payment is taken securely by Stripe. <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p></form>`);
 const co=$('#checkout',body);
 co.addEventListener('input',e=>{const t=e.target;if(t.name in state.buyer)state.buyer[t.name]=t.type==='checkbox'?t.checked:t.value;$('.err',co).textContent=''});
 handle(co,()=>{const b=state.buyer;return !b.name.trim()?'Enter your name.':!validEmail(b.email.trim())?'Enter an email like name@example.com.':pickup?'':!b.address.trim()?'Enter your street address.':!b.suburb.trim()?'Enter your suburb.':!/^3\d{3}$/.test(b.postcode.trim())?'We deliver within Victoria only (postcodes 3000–3999).':''},
  async()=>{const b=state.buyer,r=await api('/api/create-checkout-session',{items:keys.map(k=>({slug:PRODUCTS[k].slug,quantity:state.items[k]})),name:b.name.trim(),email:b.email.trim(),method:state.method,...(pickup?{}:{address:b.address.trim(),suburb:b.suburb.trim(),postcode:b.postcode.trim()}),marketingOptIn:b.marketingOptIn});location.assign(r.url)});
 const bar=$('.prog i',body);if(bar)requestAnimationFrame(()=>bar.style.width=Math.min(100,sub/75)+'%');
 $$('[data-less]',body).forEach(x=>x.onclick=()=>{setQty(x.dataset.less,state.items[x.dataset.less]-1);openBag()});
 $$('[data-more]',body).forEach(x=>x.onclick=()=>{setQty(x.dataset.more,state.items[x.dataset.more]+1);openBag()});
 $$('[name=m]',body).forEach(r=>r.onchange=()=>{state.method=r.value;openBag();$('[name=m]:checked',body).focus()});
}
$('#bagBtn').onclick=openBag;

/* the stamp card can open from the map or the collection page */
document.body.appendChild(place);
$$('[data-stamp]').forEach(b=>b.onclick=()=>pick(b.dataset.stamp));

/* v1-style centred pop-ups */
const info=$('#info'),infoBody=$('#infoBody');
function openInfo(key){
 closeMenu();infoBody.innerHTML=$('#i-'+key).innerHTML;if(!info.open)info.showModal();info.scrollTop=0;
 const f=$('#contactForm',infoBody);
 if(f)handle(f,x=>!x.who.value.trim()?'Enter your name.':!validEmail(x.email.value)?'Enter an email like name@example.com.':!x.message.value.trim()?'Write a message.':'',async x=>{await api('/api/contact',{name:x.who.value,email:x.email.value,topic:x.topic.value,message:x.message.value,_gotcha:x.elements._gotcha.value});x.outerHTML='<div class="ok">MESSAGE SENT</div><p style="margin-top:18px">Thank you. We reply within 2–3 business days.</p>'});
}
$('#infoClose').onclick=()=>info.close();
info.addEventListener('click',e=>{if(e.target===info)info.close()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-info]');if(b)openInfo(b.dataset.info);const a=e.target.closest('a[href="/care"]');if(a&&!e.metaKey&&!e.ctrlKey){e.preventDefault();openInfo('care')}});
if(location.hash==='#care'){history.replaceState(null,'','/');setTimeout(()=>openInfo('care'))}

/* subscribe */
const subf=$('#subscribe');
handle(subf,f=>{$('.subok',f).textContent='';return validEmail(f.email.value)?'':'Enter an email like name@example.com.'},async f=>{await api('/api/subscribe',{email:f.email.value,name:$('#sn').value.trim(),source:'newsletter',_gotcha:f.elements._gotcha.value});$('.subok',f).textContent='You’re on the list, thank you.';f.reset()});
$$('[data-subscribe]').forEach(b=>b.onclick=()=>{subf.scrollIntoView({behavior:smooth(),block:'center'});$('#se').focus({preventScroll:true})});

/* fortune cookie: draft messages */
const FORTUNES=['A good memory is on its way back to you.','Someone is glad you are here.','Slow down. The best part of today is still unfolding.','A familiar scent will bring you home.','You are allowed to enjoy the small things loudly.','Something you started with care is about to bloom.','The place you need next will find you.','Your kindness stays in the room after you leave.'];
// One fortune per visit: the cookie cracks once, then closes again, and
// cracking it again shows the same slip.
let fortune='';try{fortune=sessionStorage.getItem('ah_fortune')||''}catch{}
if(!FORTUNES.includes(fortune)){fortune=FORTUNES[Math.floor(Math.random()*FORTUNES.length)];try{sessionStorage.setItem('ah_fortune',fortune)}catch{}}
$('#cookie').onclick=()=>{const c=$('#cookie'),p=$('#fortuneText'),h=$('#cookieHint'),opening=!c.classList.contains('open');
 c.classList.toggle('open',opening);c.setAttribute('aria-expanded',opening);
 p.classList.toggle('out',opening);p.textContent=opening?fortune:'';
 h.textContent=opening?'Close it again':'Crack me open'};
/* polaroid wall: pick one picture up at a time */
$$('.pol').forEach(b=>b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';$$('.pol').forEach(x=>{x.setAttribute('aria-pressed',x===b&&on);x.parentElement.classList.toggle('lift',x===b&&on)})});

/* product photos */
$$('.shots').forEach(s=>{
 const tr=$('.track',s),th=$$('.thumb',s),n=th.length;let i=0;
 const paint=k=>{i=k;th.forEach((t,j)=>t.setAttribute('aria-current',j===k));$('.count',s).textContent=(k+1)+' / '+n;
  const row=$('.thumbs',s),t=th[k];if(t.offsetLeft<row.scrollLeft||t.offsetLeft+t.offsetWidth>row.scrollLeft+row.clientWidth)row.scrollTo({left:t.offsetLeft,behavior:smooth()})};
 const to=k=>{k=(k+n)%n;paint(k);tr.scrollTo({left:k*tr.clientWidth,behavior:smooth()})};
 $('.prev',s).onclick=()=>to(i-1);$('.next',s).onclick=()=>to(i+1);th.forEach((t,k)=>t.onclick=()=>to(k));
 let wait;tr.addEventListener('scroll',()=>{clearTimeout(wait);wait=setTimeout(()=>{if(tr.clientWidth)paint(Math.round(tr.scrollLeft/tr.clientWidth))},90)},{passive:true});
 tr.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();to(i+d)}};
});

/* description: from the right, or across the page */
const drawer=$('#drawer');
function setPdp(m){document.body.dataset.pdp=m;$$('[data-pdp]:not(body)').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pdp===m))}
$$('button[data-pdp]').forEach(b=>b.onclick=()=>setPdp(b.dataset.pdp));setPdp('side');
$$('[id^="p-"].view').forEach(v=>{
 const tabs=$$('.ptablist [role=tab]',v),panels=$$('.ppanel',v);
 tablist(tabs,t=>tabs.forEach((x,j)=>{const on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;panels[j].hidden=!on}));
 $$('[data-panel]',v).forEach(b=>b.onclick=()=>{const p=panels[b.dataset.panel];$('#drawerTitle').textContent=p.dataset.title;$('#drawerBody').innerHTML=p.innerHTML;drawer.showModal();drawer.scrollTop=0});
});
$('#drawerClose').onclick=()=>drawer.close();
drawer.addEventListener('click',e=>{if(e.target===drawer)drawer.close()});

/* buy bar: appears once the main button has scrolled away */
const bar=$('#buybar'),barBtn=$('#barBtn');
const mainBtn=()=>$('#'+view+'.view .pbuy .btn');
function syncBar(){
 const v=view.startsWith('p-')&&$('#'+view),b=v&&mainBtn();
 const on=!!b&&b.getBoundingClientRect().bottom<0&&$('footer.ft').getBoundingClientRect().top>innerHeight;
 bar.hidden=!on;if(!on)return;$('#barName').textContent=v.dataset.bar;barBtn.textContent=b.textContent;barBtn.className='btn '+(b.classList.contains('pop')?'pop':'dark');
}
barBtn.onclick=()=>{mainBtn().click();setTimeout(syncBar,500)};
addEventListener('scroll',syncBar,{passive:true});addEventListener('resize',syncBar);

/* field notes: a floating notebook on product pages */
const fnBtn=$('#fnBtn'),fnPop=$('#fnPop');
function syncFn(){if(view.startsWith('p-'))fnBtn.dataset.place=view.slice(2);const ft=$('footer.ft').getBoundingClientRect().top,on=view.startsWith('p-')&&ft>innerHeight*.3;fnBtn.hidden=!on;fnBtn.style.bottom=Math.max($('#buybar').hidden?16:$('#buybar').offsetHeight+12,innerHeight-ft+12)+'px'}
addEventListener('scroll',()=>requestAnimationFrame(syncFn),{passive:true});addEventListener('resize',syncFn);
new MutationObserver(()=>requestAnimationFrame(syncFn)).observe($('main'),{subtree:true,attributes:true,attributeFilter:['hidden']});
new MutationObserver(syncFn).observe($('#buybar'),{attributes:true});
fnBtn.onclick=()=>{fnPop.dataset.place=view.slice(2);$('#fnBody').innerHTML=$('#'+view+' .fn').innerHTML;fnPop.showModal();fnPop.scrollTop=0};
$('#fnClose').onclick=()=>fnPop.close();fnPop.addEventListener('click',e=>{if(e.target===fnPop)fnPop.close()});
/* draw the hovered or tapped place above its neighbours */
pins.forEach(g=>{const up=()=>{while(g.nextElementSibling)g.parentNode.insertBefore(g.nextElementSibling,g)};g.addEventListener('pointerenter',up);g.addEventListener('click',up)});
setTimeout(syncFn);
refresh();if(fromHash()!=='home')show(fromHash(),false);
else if(location.hash==='#mapsec')setTimeout(()=>go('mapsec'));
addEventListener(CART_EVENT,()=>{state.items={...readCart().items};refresh()});
// Gifting tier cards come from the admin (Design services tab); falls back to the page text.
fetch('/api/site-content').then(r=>r.ok?r.json():null).then(d=>{
  if(d&&d.text){applyText(document,d.text);renderPlaylists(d.text);catalogue(d.text)}
  if(!d||!Array.isArray(d.tiers))return;
  d.tiers.forEach(t=>{
    const li=document.querySelector('.gcards li[data-card="'+t.id+'"]');
    if(!li)return;
    const kick=li.querySelector('.kick');if(kick)kick.textContent=(t.name?t.name+' · ':'')+t.from;
    const h=li.querySelector('h3');
    if(h){h.textContent=t.lead+(t.em?' ':'');if(t.em){const em=document.createElement('em');em.textContent=t.em;h.appendChild(em)}}
    if(t.addons)Object.entries(t.addons).forEach(([id,label])=>{const b=li.querySelector('.addon[data-add-on="'+id+'"]');if(!b)return;const tn=[...b.childNodes].filter(n=>n.nodeType===3).pop();if(tn)tn.textContent=label});
    const ul=li.querySelector('.gbul');
    if(ul){ul.textContent='';t.bullets.forEach(b=>{const x=document.createElement('li');x.textContent=b;ul.appendChild(x)})}
  });
}).catch(()=>{});
// Each place can have a Spotify playlist on its own page. Shrine's is the default; others are set in the admin.
const DEFAULT_PLAYLISTS={shrine:'https://open.spotify.com/playlist/10iYgQaQsU3cPHfYPxw2Bs'};
function renderPlaylists(text){
 ['shrine','hosier','yarra','fed'].forEach(pid=>{
  const old=document.querySelector('#p-'+pid+' .listen');if(old)old.remove();
  const url=text&&text[pid+'.playlist']!==undefined?text[pid+'.playlist']:DEFAULT_PLAYLISTS[pid]||'';
  const m=(url||'').match(/open\.spotify\.com\/(playlist|album)\/([A-Za-z0-9]+)/);
  const fn=document.querySelector('#p-'+pid+' section.fn');if(!m||!fn)return;
  const sec=document.createElement('section');const size=((text&&text[pid+'.playlistSize'])||'compact').toLowerCase().trim();const sz=['medium','full'].includes(size)?size:'compact';sec.className='listen '+sz;sec.innerHTML='<span class="up kick">Listen</span><h2>The playlist for <em>this place.</em></h2><div class="listenEmbed"></div>';
  const f=document.createElement('iframe');f.src='https://open.spotify.com/embed/'+m[1]+'/'+m[2];f.height=sz==='compact'?'152':'352';f.loading='lazy';f.title='Playlist on Spotify';f.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  sec.querySelector('.listenEmbed').appendChild(f);fn.parentNode.insertBefore(sec,fn);
 });
}
renderPlaylists(null);catalogue(null);
function catalogue(text){
 const set=text&&text['gifting.catalogueUrl'];const url=set||'/site/ajer-haus-custom-catalogue.pdf';const b=document.getElementById('catBtn');
 if(!b||!url||!/^(https?:\/\/|\/)/i.test(url))return;
 b.disabled=false;b.textContent='Download the catalogue (PDF)';b.onclick=()=>window.open(url,'_blank','noopener');
}
