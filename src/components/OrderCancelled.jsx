import React from 'react';
import Envelope from './Envelope.jsx';

export default function OrderCancelled() {
  return (
    <Envelope eyebrow="Checkout cancelled" title="No charge was made.">
      <p>Your cart is still saved — pick up where you left off whenever you're ready.</p>
      <a className="btn" href="/collection#order">Back to your order</a>
    </Envelope>
  );
}
