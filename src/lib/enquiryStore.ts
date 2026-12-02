// Saves an enquiry (quote / contact / place suggestion) to the database before
// any email is attempted. Returns null when there is no database or the write
// fails, so callers can fall back to email-only without losing the request.
import defaultPrisma from './prisma.js';

export type EnquiryRecord = {
  kind: string;
  name?: string | null;
  email: string;
  summary: string;
  details: [string, string][];
};

export async function saveEnquiry(record: EnquiryRecord, prisma: any = defaultPrisma): Promise<string | null> {
  if (!prisma) return null;
  try {
    const row = await prisma.enquiry.create({
      data: {
        kind: record.kind,
        name: record.name ? record.name.slice(0, 200) : null,
        email: record.email.slice(0, 320),
        summary: record.summary.slice(0, 300),
        details: record.details,
      },
      select: { id: true },
    });
    return row.id;
  } catch (err) {
    console.error(`[enquiry] Could not save ${record.kind} enquiry:`, err);
    return null;
  }
}

export async function markEnquiryEmailed(id: string, prisma: any = defaultPrisma): Promise<void> {
  if (!prisma) return;
  try {
    await prisma.enquiry.update({ where: { id }, data: { emailSent: true } });
  } catch (err) {
    console.error('[enquiry] Could not mark enquiry as emailed:', err);
  }
}
