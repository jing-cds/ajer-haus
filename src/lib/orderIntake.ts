// src/lib/orderIntake.ts
// The one typed seam for what a Stripe Checkout Session's metadata carries
// from api/create-checkout-session.ts (encodeOrderIntakeMetadata) to
// api/stripe-webhook.ts's order-creation logic (decodeOrderIntake). Stripe
// metadata is string-only, so this is where that stringly-typed bag
// becomes, and un-becomes, a real shape: one place that knows the key
// names and coercion rules, instead of two files quietly agreeing on them
// by convention. A key added on one side without the other now fails to
// compile here, not silently at runtime (see tests/lib/orderIntake.test.ts
// for the exact bug this used to let through: an address with no suburb).
export interface OrderIntakeAddress {
  line1: string;
  suburb: string;
  postcode: string;
}

/** One line of a bag. A single-product order has only the top-level fields below. */
export interface IntakeItem {
  reservationId: string;
  productId: string;
  batchId: string;
  quantity: number;
}

export interface OrderIntake {
  reservationId: string;
  productId: string;
  batchId: string;
  quantity: number;
  recipientName: string;
  deliveryMethod: 'delivery' | 'pickup';
  deliveryFeeCents: number;
  address: OrderIntakeAddress | null;
  marketingOptIn: boolean;
  /** Any further products in the same bag (the first is the top-level fields). */
  extraItems?: IntakeItem[];
}

/** Every line of the bag, the first one first. */
export function intakeItems(intake: OrderIntake): IntakeItem[] {
  const first: IntakeItem = { reservationId: intake.reservationId, productId: intake.productId, batchId: intake.batchId, quantity: intake.quantity };
  return [first, ...(intake.extraItems || [])];
}

export function encodeOrderIntakeMetadata(intake: OrderIntake): Record<string, string> {
  const meta: Record<string, string> = {
    reservationId: intake.reservationId,
    productId: intake.productId,
    batchId: intake.batchId,
    quantity: String(intake.quantity),
    recipientName: intake.recipientName,
    deliveryMethod: intake.deliveryMethod,
    deliveryFeeCents: String(intake.deliveryFeeCents),
    addressLine1: intake.address?.line1 || '',
    addressSuburb: intake.address?.suburb || '',
    addressPostcode: intake.address?.postcode || '',
    marketingOptIn: String(intake.marketingOptIn),
  };
  // Stripe metadata values are capped at 500 characters: [reservation, product, batch, quantity] per extra line.
  if (intake.extraItems?.length) {
    meta.extraItems = JSON.stringify(intake.extraItems.map((i) => [i.reservationId, i.productId, i.batchId, i.quantity]));
  }
  return meta;
}

function decodeExtraItems(raw: string | undefined): IntakeItem[] | undefined {
  if (!raw) return undefined;
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return undefined;
    const items = list
      .filter((r) => Array.isArray(r) && r.length === 4)
      .map((r) => ({ reservationId: String(r[0]), productId: String(r[1]), batchId: String(r[2]), quantity: parseInt(String(r[3]), 10) || 0 }));
    return items.length ? items : undefined;
  } catch {
    return undefined;
  }
}

export function decodeOrderIntake(metadata: Record<string, string | undefined> | null | undefined): OrderIntake {
  const m = metadata || {};
  const deliveryMethod: 'delivery' | 'pickup' = m.deliveryMethod === 'pickup' ? 'pickup' : 'delivery';
  const hasAddress = deliveryMethod === 'delivery' && !!m.addressLine1;

  const extraItems = decodeExtraItems(m.extraItems);
  return {
    reservationId: m.reservationId || '',
    productId: m.productId || '',
    batchId: m.batchId || '',
    quantity: parseInt(m.quantity || '', 10) || 0,
    recipientName: m.recipientName || '',
    deliveryMethod,
    deliveryFeeCents: m.deliveryFeeCents ? parseInt(m.deliveryFeeCents, 10) || 0 : 0,
    address: hasAddress
      ? { line1: m.addressLine1 || '', suburb: m.addressSuburb || '', postcode: m.addressPostcode || '' }
      : null,
    marketingOptIn: m.marketingOptIn === 'true',
    ...(extraItems ? { extraItems } : {}),
  };
}
