// POST /api/suggest-place — "where does yours happen?"
import { SuggestPlaceSchema } from '../lib/schemas/enquiry.js';
import { enquiryHandler } from './enquiryHandler.js';

export default enquiryHandler('suggest-place', SuggestPlaceSchema, (d) => ({
  subject: 'New place suggestion',
  replyTo: d.email,
  rows: [
    ['Place', d.place],
    ['Email', d.email],
  ],
}));
