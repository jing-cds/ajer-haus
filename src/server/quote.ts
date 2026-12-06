// POST /api/quote, gifting quote request, emailed to the inbox with the logo attached.
import { QuoteSchema, QUOTE_TIERS, ADD_ONS } from '../lib/schemas/enquiry.js';
import { enquiryHandler } from './enquiryHandler.js';

export default enquiryHandler('quote', QuoteSchema, (q) => {
  const story = q.tier === 'story';
  return {
    subject: `Gifting quote: ${q.name.replace(/[\r\n]+/g, ' ')}`,
    replyTo: q.email,
    name: q.name,
    rows: [
      ['Name', q.name],
      ['Email', q.email],
      ['Phone', q.phone || 'Not given'],
      ['Option', QUOTE_TIERS[q.tier].label],
      ['Add-ons', q.addons.map((a) => ADD_ONS[a]).join(', ') || 'None'],
      ['Occasion', q.occasion],
      [story ? 'People' : 'Candles', String(q.quantity)],
      ['Needed by', q.neededBy],
      ['Logo', story ? 'Not applicable' : { upload: 'Attached', later: 'To be sent later', none: 'No logo' }[q.logoStatus]],
      ['Notes', q.notes || 'None'],
    ],
    copy: { heading: 'We have your gifting request', intro: 'Thank you. We reply with a quote within 2 to 3 business days. Here is a copy of what you sent us.' },
    attachments: !story && q.logoStatus === 'upload' && q.logo ? [q.logo] : undefined,
  };
});
