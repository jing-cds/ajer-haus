// src/server/admin/batches.ts
// GET  -> list batches with product name + live available stock.
// POST -> { action: 'update-stock', batchId, totalUnits } or
//         { action: 'set-status', batchId, status }
import { BatchStatus } from '@prisma/client';
import { defineAdminResource, AdminValidationError } from './resource.js';
import { getAvailableStock } from '../../lib/inventory.js';

const VALID_STATUSES = Object.values(BatchStatus);

// Adds the live availableStock to an updated batch so the admin table refreshes.
async function withStock(batch: any) {
  try {
    return { ...batch, availableStock: await getAvailableStock(batch.id) };
  } catch {
    return batch;
  }
}

export default defineAdminResource({
  idField: 'batchId',

  get: async (prisma) => {
    const batches = await prisma.batch.findMany({
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { name: true, slug: true } } },
    });
    const withStock = await Promise.all(
      batches.map(async (b: any) => ({ ...b, availableStock: await getAvailableStock(b.id) }))
    );
    return { batches: withStock };
  },

  actions: {
    'update-stock': async (prisma, body) => {
      const totalUnits = Number(body.totalUnits);
      if (!Number.isInteger(totalUnits) || totalUnits < 0) {
        throw new AdminValidationError('totalUnits must be a non-negative integer');
      }
      const batch = await prisma.batch.update({ where: { id: body.batchId }, data: { totalUnits } });
      return { batch: await withStock(batch) };
    },

    'update-details': async (prisma, body) => {
      const data: Record<string, unknown> = {};
      if (typeof body.batchCode === 'string') {
        const code = body.batchCode.trim().slice(0, 20);
        if (!code) throw new AdminValidationError('Batch code is required.');
        data.batchCode = code;
      }
      if ('releaseAt' in body) {
        if (!body.releaseAt) data.releaseAt = null;
        else {
          const d = new Date(body.releaseAt);
          if (Number.isNaN(d.getTime())) throw new AdminValidationError('Release date is not valid.');
          data.releaseAt = d;
        }
      }
      if ('totalUnits' in body) {
        const n = Number(body.totalUnits);
        if (!Number.isInteger(n) || n < 0) throw new AdminValidationError('totalUnits must be a non-negative integer');
        data.totalUnits = n;
      }
      try {
        const batch = await prisma.batch.update({ where: { id: body.batchId }, data });
        return { batch: await withStock(batch) };
      } catch (err: any) {
        if (err?.code === 'P2002') throw new AdminValidationError('That product already has a batch with this code.');
        throw err;
      }
    },

    'create-batch': async (prisma, body) => {
      const code = typeof body.batchCode === 'string' ? body.batchCode.trim().slice(0, 20) : '';
      const totalUnits = Number(body.totalUnits);
      if (!code) throw new AdminValidationError('Batch code is required.');
      if (!Number.isInteger(totalUnits) || totalUnits < 0) throw new AdminValidationError('totalUnits must be a non-negative integer');
      const status = VALID_STATUSES.includes(body.status) ? body.status : 'UPCOMING';
      const releaseAt = body.releaseAt ? new Date(body.releaseAt) : null;
      try {
        const batch = await prisma.batch.create({
          data: { productId: String(body.productId), batchCode: code, totalUnits, status, releaseAt },
          include: { product: { select: { name: true, slug: true } } },
        });
        return { batch: { ...batch, availableStock: totalUnits } };
      } catch (err: any) {
        if (err?.code === 'P2002') throw new AdminValidationError('That product already has a batch with this code.');
        throw err;
      }
    },

    'set-status': async (prisma, body) => {
      if (!VALID_STATUSES.includes(body.status)) {
        throw new AdminValidationError(`status must be one of ${VALID_STATUSES.join(', ')}`);
      }
      const batch = await prisma.batch.update({ where: { id: body.batchId }, data: { status: body.status } });
      return { batch: await withStock(batch) };
    },
  },
});
