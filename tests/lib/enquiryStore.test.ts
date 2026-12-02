import { describe, it, expect, vi } from 'vitest';
import { saveEnquiry, markEnquiryEmailed } from '../../src/lib/enquiryStore.js';

const record = { kind: 'quote', name: 'Sam', email: 'sam@example.com', summary: 'Gifting quote: Sam', details: [['Name', 'Sam']] as [string, string][] };

describe('enquiryStore', () => {
  it('saves the enquiry and returns its id', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'enq-1' });
    expect(await saveEnquiry(record, { enquiry: { create } })).toBe('enq-1');
    expect(create.mock.calls[0]![0].data).toMatchObject({ kind: 'quote', email: 'sam@example.com', details: record.details });
  });

  it('truncates over-long values and tolerates a missing name', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'x' });
    await saveEnquiry({ ...record, name: undefined, summary: 's'.repeat(500) }, { enquiry: { create } });
    const data = create.mock.calls[0]![0].data;
    expect(data.name).toBeNull();
    expect(data.summary).toHaveLength(300);
  });

  it('returns null with no database, and when the write fails', async () => {
    expect(await saveEnquiry(record, null)).toBeNull();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await saveEnquiry(record, { enquiry: { create: vi.fn().mockRejectedValue(new Error('down')) } })).toBeNull();
    spy.mockRestore();
  });

  it('marks an enquiry as emailed, and never throws', async () => {
    const update = vi.fn().mockResolvedValue({});
    await markEnquiryEmailed('enq-1', { enquiry: { update } });
    expect(update).toHaveBeenCalledWith({ where: { id: 'enq-1' }, data: { emailSent: true } });
    await markEnquiryEmailed('enq-1', null);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(markEnquiryEmailed('enq-1', { enquiry: { update: vi.fn().mockRejectedValue(new Error('x')) } })).resolves.toBeUndefined();
    spy.mockRestore();
  });
});
