import React from 'react';

const CSS = `
.carePage{min-height:100vh;background:#F4F8F5;color:#1F1B18;font-family:'Josefin Sans',sans-serif;padding:40px 20px 80px}
.careWrap{max-width:720px;margin:0 auto}
.careTop{display:flex;justify-content:space-between;align-items:center;margin-bottom:36px}
.careTop img{height:40px}
.careTop a{color:inherit}
.carePage .eyebrow{font-size:12px;letter-spacing:.34em;text-transform:uppercase;color:#C4361F;font-weight:600}
.carePage h1{font:700 clamp(34px,7vw,52px)/1.05 'Bodoni Moda',serif;margin:12px 0 14px}
.carePage .lead{font-size:18px;line-height:1.6;max-width:560px;margin:0 0 36px}
.careSteps{display:grid;gap:14px;padding:0;margin:0 0 36px;list-style:none;counter-reset:s}
.careSteps li{counter-increment:s;display:grid;grid-template-columns:44px 1fr;gap:14px;align-items:start;background:#FFFEFB;border:1.5px solid #1F1B18;padding:18px 20px}
.careSteps li::before{content:counter(s);display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#C5DF00;border:1.5px solid #1F1B18;font-weight:700}
.careSteps h2{font:700 17px 'Josefin Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;margin:4px 0 4px}
.careSteps p{margin:0;line-height:1.6}
.careSafe{border:1.5px solid #1F1B18;background:#EE5340;padding:20px 22px;margin:0 0 36px}
.careSafe h2{margin:0 0 8px;font:700 17px 'Josefin Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase}
.careSafe ul{margin:0;padding-left:20px;line-height:1.7}
.careFloat{border:1.5px dashed #1F1B18;padding:20px 22px;margin:0 0 36px;background:#C9DEEC}
.careFloat h2{margin:0 0 8px;font:700 17px 'Josefin Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase}
.careFloat ul{margin:0;padding-left:20px;line-height:1.7}
.careFine{font-size:14px;color:#5C564E;line-height:1.6}
.careBtn{display:inline-block;margin-top:8px;padding:12px 22px;border:1.5px solid #1F1B18;background:#fff;color:inherit;text-decoration:none;font-weight:700;letter-spacing:.1em;text-transform:uppercase;font-size:12px;cursor:pointer}
@media print{.careTop a,.careBtn{display:none}.carePage{background:#fff;padding:0}.careSteps li,.careSafe,.careFloat{break-inside:avoid}}
`;

export default function CareGuide() {
  return (
    <main className="carePage">
      <style>{CSS}</style>
      <div className="careWrap">
        <div className="careTop">
          <a href="/" aria-label="Ajer Haus, home"><img src="/logo.png" alt="Ajer Haus" /></a>
          <a href="/">Back to Ajer Haus</a>
        </div>
        <div className="eyebrow">Care guide</div>
        <h1>Looking after your candle</h1>
        <p className="lead">A few small habits help it burn evenly and keep the scent true from the first light to the last.</p>

        <ol className="careSteps">
          <li><div><h2>Trim the wick</h2><p>Before each light, trim the wick to about 5mm. Clear away any trimmings from the wax.</p></div></li>
          <li><div><h2>Set it down well</h2><p>Burn it on a flat, heatproof surface, away from draughts, curtains, shelves and anything flammable.</p></div></li>
          <li><div><h2>Give the first burn time</h2><p>Let the wax melt right across the top on the first burn, so it burns evenly from then on. Burn time: <span className="tbc">to be confirmed</span>.</p></div></li>
          <li><div><h2>Snuff it with the lid</h2><p>Put the lid on to put it out. It keeps the scent in, too. Let the tin cool before you move it.</p></div></li>
          <li><div><h2>Keep it between burns</h2><p>Store it with the lid on, out of direct sun and heat, so the wax and scent stay as they were made.</p></div></li>
        </ol>

        <section className="careSafe">
          <h2>Safety</h2>
          <ul>
            <li>Never leave a burning candle unattended.</li>
            <li>Keep it away from children and pets.</li>
            <li>The tin and the flame get hot. Don't touch them while lit or just after.</li>
            <li>Stop burning when about 1cm of wax is left. <span className="tbc">Confirm against the tin's warning label.</span></li>
          </ul>
        </section>

        <section className="careFloat">
          <h2>Floating candles</h2>
          <ul>
            <li>Float them in a bowl or basin of water, never directly on a surface.</li>
            <li>Keep the bowl clear of anything flammable and never leave it lit.</li>
            <li><span className="tbc">Full floating-candle guidance to be added before they go on sale.</span></li>
          </ul>
        </section>

        <p className="careFine">Allergies or sensitivities? Contact us before you light. Questions about your candle: hello@ajerhaus.com.</p>
        <button type="button" className="careBtn" onClick={() => window.print()}>Print this guide</button>
      </div>
    </main>
  );
}
