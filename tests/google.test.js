import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import User from '../api/models/user.model.js';
import { startLocalFixture } from './local-fixture.js';

test('Google sign-in binds a verified identity and rejects legacy sessions', async t => {
  const fixture = await startLocalFixture();
  t.after(fixture.cleanup);
  const auth = getAuth(initializeApp({ projectId: 'mern-estate-83de3' }, 'google-signin'));
  const email = 'owner@example.invalid';
  const owner = await User.create({ username: 'owner', email, password: 'unused' });
  const login = idToken => fetch(fixture.base + '/api/auth/google', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, email, name: 'Ignored' }),
  });
  const claims = { uid: 'synthetic', email, email_verified: true, firebase: { sign_in_provider: 'google.com' } };
  // Stub the SDK boundary only. The route, session and database are real.
  t.mock.method(auth, 'verifyIdToken', async token => {
    if (token === 'unverified') return { ...claims, email_verified: false };
    if (token === 'password') return { ...claims, firebase: { sign_in_provider: 'password' } };
    if (token === 'collision') return claims;
    if (token === 'valid') return { ...claims, email: 'new@example.invalid' };
    throw new Error('verification failed');
  });
  for (const token of ['rejected', 'unverified', 'password', 'collision']) {
    const result = await login(token);
    assert.equal(result.status, token === 'collision' ? 409 : 401);
    assert.equal(result.headers.get('set-cookie'), null);
  }
  assert.equal(await User.countDocuments(), 1);
  const first = await login('valid');
  assert.equal(first.status, 200);
  const user = await first.json();
  assert.equal(user.email, 'new@example.invalid');
  assert.equal(user.googleUid, undefined);
  assert.equal(user.password, undefined);
  const again = await login('valid');
  assert.equal((await again.json())._id, user._id);
  assert.equal(await User.countDocuments(), 2);
  assert.equal((await User.findById(owner.id).select('+googleUid +lastLoginAt')).googleUid, undefined);
  const listings = cookie => fetch(fixture.base + '/api/user/listings/' + user._id, { headers: { cookie } });
  assert.equal((await listings(again.headers.get('set-cookie').split(';')[0])).status, 200);
  const old = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  assert.equal((await listings('access_token=' + old)).status, 403);
});
