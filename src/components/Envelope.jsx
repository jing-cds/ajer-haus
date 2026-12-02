import React from 'react';

// A letter tucked into an envelope, centred on the page. Used for the
// order-confirmed and checkout-cancelled screens.
const CSS = `
.envPage{min-height:100vh;display:grid;place-items:center;padding:40px 20px;background:#F4F8F5;font-family:'Josefin Sans',sans-serif;color:#1F1B18}
.envWrap{position:relative;width:min(640px,100%);padding-top:56px}
.envBack{position:absolute;inset:0;top:0;background:#EE5340;border:2px solid #1F1B18;border-radius:3px;
  clip-path:polygon(0 18%,50% 0,100% 18%,100% 100%,0 100%)}
.envLetter{position:relative;z-index:1;margin:0 28px;padding:44px 40px 150px;background:#FFFEFB;border:1.5px solid #1F1B18;border-radius:2px;
  text-align:center;line-height:1.65;box-shadow:0 2px 0 rgba(31,27,24,.12)}
.envPocket{position:absolute;z-index:2;left:0;right:0;bottom:0;height:150px;background:#DD4A38;border:2px solid #1F1B18;border-radius:0 0 3px 3px;
  clip-path:polygon(0 0,50% 62%,100% 0,100% 100%,0 100%)}
.envLetter .eyebrow{font-size:12px;letter-spacing:.34em;text-transform:uppercase;color:#C4361F;font-weight:600}
.envLetter h1{font:700 clamp(30px,6vw,40px)/1.1 'Bodoni Moda',serif;margin:14px 0 18px}
.envLetter p{margin:0 auto 26px;max-width:420px;font-size:16px}
.envLetter .btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;min-width:240px;padding:0 28px;text-align:center}
@media(max-width:520px){.envLetter{margin:0 10px;padding:32px 22px 140px}}
`;

export default function Envelope({ eyebrow, title, children }) {
  return (
    <main className="envPage">
      <style>{CSS}</style>
      <div className="envWrap">
        <div className="envBack" aria-hidden="true" />
        <div className="envLetter">
          <div className="eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          {children}
        </div>
        <div className="envPocket" aria-hidden="true" />
      </div>
    </main>
  );
}
