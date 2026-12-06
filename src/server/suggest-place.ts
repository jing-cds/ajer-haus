// POST /api/suggest-place, "where does yours happen?"
import { SuggestPlaceSchema } from '../lib/schemas/enquiry.js';
import { enquiryHandler } from './enquiryHandler.js';

export default enquiryHandler('suggest-place', SuggestPlaceSchema, (d) => ({
  subject: 'New place suggestion',
  replyTo: d.email,
  copy: { heading: 'Thanks for suggesting a place', intro: 'We read every one. Here is a copy of what you sent us.' },
  rows: [
    ['Place', d.place],
    ['Email', d.email],
  ],
}));
