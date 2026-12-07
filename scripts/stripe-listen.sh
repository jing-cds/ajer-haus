#!/usr/bin/env bash
# Test Stripe payments on your own computer. Vercel stays on live keys.
#   1. pnpm stripe:listen        (leave this running; it prints a whsec_... secret)
#   2. Put that secret and your sk_test_... key in .env as STRIPE_WEBHOOK_SECRET / STRIPE_SECRET_KEY
#   3. pnpm dev, order at http://localhost:4321 with card 4242 4242 4242 4242
if ! command -v stripe >/dev/null 2>&1; then
  echo "Stripe CLI is not installed. Run: brew install stripe/stripe-cli/stripe, then: stripe login"
  exit 1
fi
echo "Local webhook secret (paste into .env as STRIPE_WEBHOOK_SECRET):"
stripe listen --print-secret
echo
exec stripe listen --forward-to localhost:4321/api/stripe-webhook \
  --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed
