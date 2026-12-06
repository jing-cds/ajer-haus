// prisma/seed.ts — seeds the four places as Products, plus one LIVE Batch for
// the Shrine candle. Run with `pnpm db:seed`.
import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';
import { neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

if (typeof globalThis.WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws;
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
// Neon needs its WebSocket driver; a plain Postgres (CI, local Docker) uses pg.
const adapter = /neon\.tech/.test(connectionString)
  ? new PrismaNeon({ connectionString })
  : new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// The four places on the Scent Map. Only the Shrine is open for pre-order.
// Prices for the other three are placeholders until they open.
const SCENTS = [
  { id: 'shrine', slug: 'shrine-of-remembrance', name: 'Strangers at the Shrine', priceCents: 2600, live: true },
  { id: 'hosier', slug: 'love-affair-at-hosier', name: 'Love Affair at Hosier', priceCents: 2600, live: false },
  { id: 'yarra', slug: 'yarra-at-dusk', name: 'Yarra at Dusk', priceCents: 2600, live: false },
  { id: 'fed', slug: 'night-out-at-fed-square', name: 'Night Out at Fed Square', priceCents: 2600, live: false },
];

// The floating candle set sold as "3 for $18". Staff pick which three go in each set.
const FLOATING = { slug: 'floating-candles', sku: 'AH-FLOAT', name: 'Floating candles (set of 3)', priceCents: 1800 };

async function main() {
  const floating = await prisma.product.upsert({
    where: { slug: FLOATING.slug },
    update: {},
    create: { ...FLOATING, category: 'floating', isActive: true },
  });
  await prisma.batch.upsert({
    where: { productId_batchCode: { productId: floating.id, batchCode: 'B001' } },
    update: {},
    create: { productId: floating.id, batchCode: 'B001', totalUnits: 30, status: 'LIVE' }, // placeholder: set the real number of sets in the admin
  });

  for (const scent of SCENTS) {
    const product = await prisma.product.upsert({
      where: { slug: scent.slug },
      update: { name: scent.name, priceCents: scent.priceCents, isActive: scent.live },
      create: {
        slug: scent.slug,
        sku: `AH-${scent.id.toUpperCase()}`,
        name: scent.name,
        priceCents: scent.priceCents, // placeholder price for the not-yet-priced scents
        isActive: scent.live,
      },
    });

    if (scent.live) {
      await prisma.batch.upsert({
        where: { productId_batchCode: { productId: product.id, batchCode: 'B001' } },
        update: {},
        create: {
          productId: product.id,
          batchCode: 'B001',
          totalUnits: 40, // placeholder — adjust from the admin batch editor once the real print run size is known
          status: 'LIVE',
        },
      });
    }
  }
  console.log(`Seeded ${SCENTS.length} products.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
