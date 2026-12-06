// src/server/admin/products.ts
// GET  -> list products. POST -> { action: 'save', productId, ... } or { action: 'create', productId: 'new', ... }
// Note: Product.priceCents is the amount Stripe charges at checkout.
import { defineAdminResource, AdminValidationError } from './resource.js';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160);

export const CATEGORIES = ['place', 'floating', 'moulded'];

function fields(body: any) {
  const name = str(body.name, 200);
  if (!name) throw new AdminValidationError('Name is required.');
  const priceCents = Math.round(Number(body.priceCents));
  if (!Number.isFinite(priceCents) || priceCents < 0) throw new AdminValidationError('Price must be zero or more.');
  return {
    name,
    tagline: str(body.tagline, 280) || null,
    description: str(body.description, 5000) || null,
    priceCents,
    isActive: body.isActive !== false,
    category: CATEGORIES.includes(body.category) ? body.category : 'place',
  };
}

export default defineAdminResource({
  idField: 'productId',

  get: async (prisma) => {
    const products = await prisma.product.findMany({ orderBy: { createdAt: 'asc' } });
    return { products };
  },

  actions: {
    save: async (prisma, body) => {
      const product = await prisma.product.update({ where: { id: body.productId }, data: fields(body) });
      return { product };
    },

    create: async (prisma, body) => {
      const data = fields(body);
      const slug = slugify(str(body.slug, 160) || data.name);
      const sku = str(body.sku, 40);
      if (!slug || !sku) throw new AdminValidationError('Slug and SKU are required.');
      try {
        const product = await prisma.product.create({ data: { ...data, slug, sku } });
        return { product };
      } catch (err: any) {
        if (err?.code === 'P2002') throw new AdminValidationError('That slug or SKU is already used.');
        throw err;
      }
    },
  },
});
