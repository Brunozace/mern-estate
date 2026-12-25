import express from 'express';
import Listing from '../models/listing.model.js';
import TrafficDay from '../models/trafficDay.model.js';
import { rateLimit } from '../utils/rateLimit.js';
import { errorHandler } from '../utils/error.js';

export function createAnalyticsRouter() {
  const router = express.Router();
  router.post('/events', rateLimit({ max: 60, windowMs: 60000 }), async (req, res) => {
    const { kind, path } = req.body || {};
    if (!['page_view', 'contact_click'].includes(kind) || typeof path !== 'string' || path.length > 80) throw errorHandler(400, 'Evento inválido');
    if (req.get('X-Traffic-Event') !== '1' || req.get('Sec-Fetch-Site') === 'cross-site') throw errorHandler(403, 'Evento no permitido');
    const match = /^\/listing\/([a-f0-9]{24})$/.exec(path);
    if ((!match && !['/', '/about', '/search'].includes(path)) || (kind === 'contact_click' && !match)) throw errorHandler(400, 'Página inválida');
    if (match && !await Listing.exists({ _id: match[1], visibility: { $ne: 'hidden' } })) return res.sendStatus(204);
    const day = new Date(); day.setUTCHours(0, 0, 0, 0);
    const filter = { day, kind, path };
    try {
      await TrafficDay.updateOne(filter, { $inc: { count: 1 }, $setOnInsert: { listingId: match?.[1] || null } }, { upsert: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      // Two first events of the day may race to insert the unique aggregate.
      await TrafficDay.updateOne(filter, { $inc: { count: 1 } });
    }
    res.sendStatus(204);
  });
  return router;
}
