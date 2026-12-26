import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import User from '../api/models/user.model.js';
import Listing from '../api/models/listing.model.js';
import AdminSession from '../api/models/adminSession.model.js';
import TrafficDay from '../api/models/trafficDay.model.js';
import { startLocalFixture, syntheticListing } from './local-fixture.js';

test('Admin dashboard integration with an isolated, verified local database', { timeout: 90000 }, async t => {
  const fixture = await startLocalFixture();
  t.after(fixture.cleanup);
  async function request(path, { method = 'GET', body, cookie, csrf, headers = {} } = {}) {
    const result = await fetch(fixture.base + path, {
      method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(csrf ? { 'X-Admin-CSRF': csrf } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const raw = await result.text();
    return { status: result.status, data: raw ? JSON.parse(raw) : null, cookie: result.headers.get('set-cookie'), headers: result.headers };
  }
  const adminHeaders = { 'X-Admin-Request': '1' };
  const owner = { username: 'synthetic-owner', email: 'owner@example.invalid', phone: '555-0101', password: 'Synthetic-Owner-Only!' };
  const other = { username: 'synthetic-other', email: 'other@example.invalid', phone: '555-0102', password: 'Synthetic-Other-Only!' };
  let ownerCookie, otherCookie, ownerId, otherId, listingId, adminCookie, csrf;

  await t.test('creates two users, records real login time, and grants only regular sessions', async () => {
    assert.equal((await request('/api/auth/signup', { method: 'POST', body: { ...owner, role: 'admin' } })).status, 201);
    assert.equal((await request('/api/auth/signup', { method: 'POST', body: other })).status, 201);
    const a = await request('/api/auth/signin', { method: 'POST', body: owner });
    const b = await request('/api/auth/signin', { method: 'POST', body: other });
    assert.equal(a.status, 200); assert.equal(b.status, 200);
    ownerCookie = a.cookie.split(';')[0]; otherCookie = b.cookie.split(';')[0];
    ownerId = a.data._id; otherId = b.data._id;
    const dbUser = await User.findById(ownerId).select('+lastLoginAt').lean();
    assert.ok(dbUser.lastLoginAt instanceof Date);
    assert.equal(dbUser.role, undefined);
  });

  await t.test('blocks anonymous, normal JWT, and forged Google user sessions from admin endpoints', async () => {
    for (const path of ['/overview', '/users', '/listings', '/traffic', '/activity', '/session']) {
      assert.equal((await request('/api/admin' + path)).status, 401);
      assert.equal((await request('/api/admin' + path, { cookie: ownerCookie })).status, 401);
    }
    const google = await request('/api/auth/google', { method: 'POST', body: { email: owner.email, name: 'Synthetic name' } });
    assert.equal(google.status, 401);
    assert.equal(google.cookie, null);
    for (const idToken of [null, 17, {}, 'not-a-firebase-token']) {
      const rejected = await request('/api/auth/google', { method: 'POST', body: { idToken, email: owner.email } });
      assert.equal(rejected.status, 401);
      assert.equal(rejected.cookie, null);
    }
    assert.equal((await User.countDocuments({ email: owner.email })), 1);
  });

  await t.test('requires configured credentials, valid types and a same-origin request header', async () => {
    const hash = process.env.ADMIN_PASSWORD_HASH; delete process.env.ADMIN_PASSWORD_HASH;
    assert.equal((await request('/api/admin/login', { method: 'POST', headers: adminHeaders, body: { username: fixture.username, password: fixture.password } })).status, 503);
    process.env.ADMIN_PASSWORD_HASH = hash;
    assert.equal((await request('/api/admin/login', { method: 'POST', body: { username: fixture.username, password: fixture.password } })).status, 403);
    assert.equal((await request('/api/admin/login', { method: 'POST', headers: { ...adminHeaders, 'Sec-Fetch-Site': 'cross-site' }, body: { username: fixture.username, password: fixture.password } })).status, 403);
    assert.equal((await request('/api/admin/login', { method: 'POST', headers: adminHeaders, body: { username: { $ne: null }, password: fixture.password } })).status, 400);
    assert.equal((await request('/api/admin/login', { method: 'POST', headers: adminHeaders, body: { username: fixture.username, password: 'incorrect' } })).status, 401);
  });

  await t.test('logs in with separate admin credentials and stores only the session token hash', async () => {
    let login;
    process.env.NODE_ENV = 'production';
    try {
      login = await request('/api/admin/login', { method: 'POST', headers: adminHeaders, body: { username: fixture.username, password: fixture.password } });
    } finally {
      process.env.NODE_ENV = 'test';
    }
    assert.equal(login.status, 200);
    assert.match(login.cookie, /Secure/);
    adminCookie = login.cookie.split(';')[0]; csrf = login.data.csrfToken;
    assert.match(login.cookie, /HttpOnly/); assert.match(login.cookie, /SameSite=Strict/); assert.match(login.cookie, /Path=\/api\/admin/); assert.match(login.cookie, /Max-Age=28800/);
    const rawToken = adminCookie.split('=')[1];
    const session = await AdminSession.findOne().lean();
    assert.equal(session.tokenHash, createHash('sha256').update(rawToken).digest('hex'));
    assert.ok(!JSON.stringify(session).includes(rawToken));
    const resumed = await request('/api/admin/session', { cookie: adminCookie });
    assert.equal(resumed.status, 200); assert.equal(resumed.data.csrfToken, csrf);
    assert.equal(resumed.headers.get('cache-control'), 'no-store');
    const configuredUsername = process.env.ADMIN_USERNAME;
    process.env.ADMIN_USERNAME = 'rotated-admin';
    try {
      assert.equal((await request('/api/admin/session', { cookie: adminCookie })).status, 401);
    } finally {
      process.env.ADMIN_USERNAME = configuredUsername;
    }
  });

  await t.test('creates real listings, overrides ownership and protects moderation fields', async () => {
    const created = await request('/api/listing/create', { method: 'POST', cookie: ownerCookie, body: { ...syntheticListing, userRef: otherId, visibility: 'hidden', moderationHistory: [{ actor: 'fake' }] } });
    assert.equal(created.status, 201); listingId = created.data._id;
    const stored = await Listing.findById(listingId).select('+moderationHistory').lean();
    assert.equal(stored.userRef, ownerId); assert.equal(stored.visibility, 'published'); assert.equal(stored.moderationHistory, undefined);
    const otherListing = await request('/api/listing/create', { method: 'POST', cookie: otherCookie, body: { ...syntheticListing, name: 'Departamento de otra persona' } });
    assert.equal(otherListing.status, 201);
    assert.equal(created.data.currency, 'UF');
    const update = body => request('/api/listing/update/' + otherListing.data._id, {
      method: 'POST', cookie: otherCookie, body,
    });
    for (const propertyType of ['storage', 'warehouse']) {
      const result = await update({ propertyType, currency: 'CLP', regularPrice: 850000 });
      assert.equal(result.status, 200);
      const search = await request('/api/listing/get?propertyType=' + propertyType);
      assert.equal(search.data.length, 1);
      assert.equal(search.data[0].currency, 'CLP');
      assert.equal(search.data[0].regularPrice, 850000);
    }
    assert.equal((await update({ currency: 'USD' })).status, 400);
    assert.equal((await Listing.findById(otherListing.data._id)).currency, 'CLP');
    const photos = Array.from({ length: 20 }, (_, i) => `https://example.invalid/${i}.webp`);
    assert.equal((await update({ imageUrls: photos })).status, 200);
    assert.equal((await update({ imageUrls: [...photos, photos[0]] })).status, 400);
    assert.deepEqual((await Listing.findById(otherListing.data._id)).imageUrls, photos);
    await Listing.collection.updateOne({ _id: stored._id }, { $unset: { currency: 1 } });
    const sorted = await request('/api/listing/get?sort=regularPrice&order=asc');
    assert.deepEqual(sorted.data.map(item => item.currency), ['CLP', 'UF']);
    assert.ok(sorted.data.every(item => !('moderationHistory' in item)));
  });

  await t.test('paginates and searches users without leaking password hashes or session material', async () => {
    const result = await request('/api/admin/users?limit=1', { cookie: adminCookie });
    assert.equal(result.status, 200); assert.equal(result.data.total, 2); assert.equal(result.data.items.length, 1);
    const found = await request('/api/admin/users?q=synthetic-owner', { cookie: adminCookie });
    assert.equal(found.data.items[0].listingCount, 1); assert.ok(found.data.items[0].lastLoginAt);
    for (const user of found.data.items) { assert.equal(user.password, undefined); assert.equal(user.role, undefined); }
    assert.equal((await request('/api/admin/users?q=%2E%2A', { cookie: adminCookie })).data.total, 0);
    assert.equal((await request('/api/admin/users?limit=100000', { cookie: adminCookie })).status, 400);
    assert.equal((await request('/api/admin/listings?owner=' + ownerId, { cookie: adminCookie })).data.total, 1);
  });

  await t.test('rejects missing CSRF and non-admin moderation without changing the record', async () => {
    const body = { visibility: 'hidden', reason: 'Test moderation' };
    assert.equal((await request(`/api/admin/listings/${listingId}/visibility`, { method: 'PATCH', cookie: ownerCookie, headers: adminHeaders, body })).status, 401);
    assert.equal((await request(`/api/admin/listings/${listingId}/visibility`, { method: 'PATCH', cookie: adminCookie, headers: adminHeaders, body })).status, 403);
    assert.equal((await Listing.findById(listingId)).visibility, 'published');
  });

  await t.test('hides listing from search and detail, while preserving owner editing access', async () => {
    const hidden = await request(`/api/admin/listings/${listingId}/visibility`, { method: 'PATCH', cookie: adminCookie, csrf, headers: adminHeaders, body: { visibility: 'hidden', reason: 'Revisar descripción de prueba' } });
    assert.equal(hidden.status, 200);
    assert.equal((await Listing.findById(listingId)).visibility, 'hidden');
    assert.equal((await request(`/api/listing/get/${listingId}`)).status, 404);
    assert.ok(!(await request('/api/listing/get')).data.some(item => item._id === listingId));
    assert.equal((await request(`/api/listing/own/${listingId}`, { cookie: ownerCookie })).status, 200);
    assert.equal((await request(`/api/listing/own/${listingId}`, { cookie: otherCookie })).status, 404);
    const edited = await request(`/api/listing/update/${listingId}`, { method: 'POST', cookie: ownerCookie, body: { name: 'Descripción revisada', visibility: 'published', userRef: otherId, $set: { visibility: 'published' }, moderationHistory: [] } });
    assert.equal(edited.status, 200);
    const stored = await Listing.findById(listingId).select('+moderationHistory').lean();
    assert.equal(stored.visibility, 'hidden'); assert.equal(stored.userRef, ownerId); assert.equal(stored.name, 'Descripción revisada'); assert.equal(stored.moderationHistory.length, 1);
    assert.equal((await request(`/api/listing/update/${listingId}`, { method: 'POST', cookie: otherCookie, body: { name: 'Forbidden change' } })).status, 403);
    assert.equal((await Listing.findById(listingId)).name, 'Descripción revisada');
  });

  await t.test('restores visibility and records both moderation actions atomically', async () => {
    const body = { visibility: 'published', reason: 'Revisión completada' };
    assert.equal((await request(`/api/admin/listings/${listingId}/visibility`, { method: 'PATCH', cookie: adminCookie, csrf, headers: adminHeaders, body })).status, 200);
    assert.equal((await request(`/api/listing/get/${listingId}`)).status, 200);
    assert.equal((await request(`/api/admin/listings/${listingId}/visibility`, { method: 'PATCH', cookie: adminCookie, csrf, headers: adminHeaders, body })).status, 409);
    const stored = await Listing.findById(listingId).select('+moderationHistory').lean();
    assert.equal(stored.moderationHistory.length, 2); assert.equal(stored.moderationHistory[1].actor, fixture.username);
    const activity = await request('/api/admin/activity', { cookie: adminCookie });
    assert.equal(activity.data.total, 2); assert.equal(activity.data.items[0].reason, body.reason);
    const overview = await request('/api/admin/overview', { cookie: adminCookie });
    assert.equal(overview.data.users, 2); assert.equal(overview.data.published, 2); assert.equal(overview.data.hidden, 0);
  });

  await t.test('counts bounded public page events without retaining identity or search terms', async () => {
    const event = (kind, path) => request('/api/analytics/events', { method: 'POST', headers: { 'X-Traffic-Event': '1' }, body: { kind, path, ip: 'should-not-be-saved', email: 'private@example.invalid' } });
    assert.equal((await event('page_view', '/')).status, 204);
    assert.equal((await event('page_view', `/listing/${listingId}`)).status, 204);
    assert.equal((await event('contact_click', `/listing/${listingId}`)).status, 204);
    assert.equal((await event('page_view', '/admin')).status, 400);
    assert.equal((await event('page_view', '/search?searchTerm=private')).status, 400);
    assert.equal((await event('contact_click', '/')).status, 400);
    const traffic = await request('/api/admin/traffic?days=7', { cookie: adminCookie });
    assert.equal(traffic.data.daily.length, 7); assert.equal(traffic.data.views, 2); assert.equal(traffic.data.contacts, 1); assert.equal(traffic.data.top[0].views, 1);
    const docs = await TrafficDay.find().lean();
    assert.ok(!JSON.stringify(docs).includes('should-not-be-saved')); assert.ok(!JSON.stringify(docs).includes('private@example.invalid'));
  });

  await t.test('invalidates expired sessions and revokes copied cookies on logout', async () => {
    const tokenHash = createHash('sha256').update(adminCookie.split('=')[1]).digest('hex');
    await AdminSession.updateOne({ tokenHash }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await request('/api/admin/users', { cookie: adminCookie })).status, 401);
    await AdminSession.updateOne({ tokenHash }, { $set: { expiresAt: new Date(Date.now() + 100000) } });
    assert.equal((await request('/api/admin/logout', { method: 'POST', cookie: adminCookie, csrf, headers: adminHeaders })).status, 200);
    assert.equal(await AdminSession.countDocuments({ tokenHash }), 0);
    assert.equal((await request('/api/admin/users', { cookie: adminCookie })).status, 401);
  });

  await t.test('throttles repeated administrator login attempts', async () => {
    let result;
    for (let i = 0; i < 8; i++) result = await request('/api/admin/login', { method: 'POST', headers: adminHeaders, body: { username: fixture.username, password: 'wrong' } });
    assert.equal(result.status, 429); assert.ok(Number(result.headers.get('retry-after')) > 0);
  });
});
