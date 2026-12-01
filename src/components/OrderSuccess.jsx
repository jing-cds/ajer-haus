import React, { useEffect } from 'react';
import { writeCart } from '../data/cart.js';

export default function OrderSuccess() {
  // Empty the bag once Stripe has sent the buyer back here.
  useEffect(() => {
    if (new URLSearchParams(location.search).has('session_id')) writeCart({ id: 'shrine', qty: 0 });
  }, []);
  return (
    <div className="poForm" style={{ maxWidth: 560, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
      <div className="eyebrow">Pre-order confirmed</div>
      <h1>Thank you.</h1>
      <p>
        Your payment went through. We're emailing your confirmation and order number now — it can take a minute or
        two to arrive, so check your spam folder if you don't see it.
      </p>
      <a className="btn" href="/#stamps">Back to the Place Collection</a>
    </div>
  );
}
