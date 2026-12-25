import express from 'express';
import { loginAdmin, logoutAdmin, verifyAdmin, requireAdminRequest, requireAdminCsrf } from '../utils/adminAuth.js';
import { rateLimit } from '../utils/rateLimit.js';
import { getAdminOverview, getAdminUsers, getAdminListings, moderateListing, getAdminActivity, getAdminTraffic } from '../controllers/admin.controller.js';

export function createAdminRouter() {
  const router = express.Router();
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.post('/login', requireAdminRequest, rateLimit({ max: 8, windowMs: 15 * 60 * 1000 }), loginAdmin);
  router.use(verifyAdmin);
  router.get('/session', (req, res) => res.json({ username: req.admin.username, csrfToken: req.admin.csrfToken, expiresAt: req.admin.expiresAt }));
  router.post('/logout', requireAdminRequest, requireAdminCsrf, logoutAdmin);
  router.get('/overview', getAdminOverview);
  router.get('/users', getAdminUsers);
  router.get('/listings', getAdminListings);
  router.patch('/listings/:id/visibility', requireAdminRequest, requireAdminCsrf, moderateListing);
  router.get('/activity', getAdminActivity);
  router.get('/traffic', getAdminTraffic);
  return router;
}
