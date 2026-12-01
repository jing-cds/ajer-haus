import React from 'react';

export default function OrderCancelled() {
  return (
    <div className="poForm" style={{ maxWidth: 560, margin: '96px auto', padding: '56px 44px 52px', gap: 26, lineHeight: 1.6, fontFamily: "'Josefin Sans', sans-serif", textAlign: 'center' }}>
      <div className="eyebrow">Checkout cancelled</div>
      <h1 style={{ font: "700 36px 'Bodoni Moda', serif", margin: '4px 0 0' }}>No charge was made.</h1>
      <p>Your cart is still saved — pick up where you left off whenever you're ready.</p>
      <a className="btn" href="/collection#order">Back to your order</a>
    </div>
  );
}
