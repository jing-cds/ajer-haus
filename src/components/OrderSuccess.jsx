import React, { useEffect } from 'react';
import { writeCart } from '../data/cart.js';
import Envelope from './Envelope.jsx';

export default function OrderSuccess() {
  // Empty the bag once Stripe has sent the buyer back here.
  useEffect(() => {
    if (new URLSearchParams(location.search).has('session_id')) writeCart({ id: 'shrine', qty: 0 });
  }, []);
  return (
    <Envelope eyebrow="Pre-order confirmed" title="Thank you.">
      <p>
        Your payment went through. We're emailing your confirmation and order number now — it can take a minute or
        two to arrive, so check your spam folder if you don't see it.
      </p>
      <a className="btn" href="/">Back to Ajer Haus</a>
    </Envelope>
  );
}
