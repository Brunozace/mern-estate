import Listing from '../api/models/listing.model.js';
import { syntheticListing } from './local-fixture.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { createApp } from '../api/app.js';
import { ConfigurationError, proxyHops, serverConfig } from '../api/config.js';
import { startLocalFixture } from './local-fixture.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const sample = {
  NODE_ENV: 'production',
  MONGO: 'mongodb://127.0.0.1:27017/synthetic_config_only',
  JWT_SECRET: 'synthetic-secret-not-used-for-any-real-account',
  ADMIN_USERNAME: 'synthetic-admin',
  ADMIN_PASSWORD_HASH: '$2b$12$' + 'A'.repeat(53),
  PORT: '10000',
  TRUST_PROXY_HOPS: '1',
};

async function serve(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('production configuration validates names and shapes without exposing secrets', () => {
  assert.equal(serverConfig(sample).port, 10000);
  assert.equal(serverConfig(sample).trustProxy, 1);
  assert.equal(serverConfig({ ...sample, NODE_ENV: 'development', ADMIN_PASSWORD_HASH: '' }).production, false);
  for (const [key, value] of [
    ['MONGO', ''], ['MONGO', 'https://not-mongodb.invalid'], ['JWT_SECRET', 'short'],
    ['ADMIN_USERNAME', ''], ['ADMIN_PASSWORD_HASH', 'plaintext-is-not-a-hash'],
    ['PORT', '0'], ['PORT', '65536'], ['PORT', 'NaN'], ['PORT', '3e3'], ['TRUST_PROXY_HOPS', 'true'],
  ]) {
    assert.throws(() => serverConfig({ ...sample, [key]: value }), error => {
      assert.ok(error instanceof ConfigurationError);
      assert.ok(error.message.includes(key));
      assert.ok(!error.message.includes(sample.JWT_SECRET));
      assert.ok(!error.message.includes(sample.MONGO));
      return true;
    });
  }
  assert.equal(proxyHops({}), 0);
});

test('production startup ignores local .env credentials and fails before connecting when configuration is missing', () => {
  const result = spawnSync(process.execPath, ['api/index.js'], {
    cwd: root,
    env: { ...process.env, ...sample, MONGO: '' },
    encoding: 'utf8', timeout: 10000, windowsHide: true,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /MONGO must be/);
  assert.ok(!result.stderr.includes(sample.JWT_SECRET));
  assert.ok(!result.stdout.includes('Server is running'));
});

test('readiness is uncached and returns 503 during database failure or shutdown', async t => {
  let healthy = true;
  let failure = false;
  const app = createApp({ serveClient: false, trustProxy: 0, checkDatabase: async () => {
    if (failure) throw new Error('synthetic-private-database-details');
    return healthy;
  } });
  const base = await serve(t, app);
  const ok = await fetch(base + '/api/health');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await ok.json(), { status: 'ok' });
  healthy = false;
  assert.equal((await fetch(base + '/api/health')).status, 503);
  healthy = true; failure = true;
  const failed = await fetch(base + '/api/health');
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { status: 'unavailable' });
  failure = false; app.locals.shuttingDown = true;
  assert.equal((await fetch(base + '/api/health')).status, 503);
});

test('proxy trust is explicit and does not accept arbitrary leftmost forwarded IPs', async t => {
  for (const hops of [0, 1]) {
    const app = createApp({ serveClient: false, trustProxy: hops });
    // Test-only diagnostic, never part of the shipped application's routes.
    app.get('/proxy-check', (req, res) => res.json({ ip: req.ip }));
    const base = await serve(t, app);
    const result = await fetch(base + '/proxy-check', { headers: { 'X-Forwarded-For': '192.0.2.99, 198.51.100.23' } });
    assert.equal((await result.json()).ip, hops ? '198.51.100.23' : '127.0.0.1');
  }
});

test('Render production routing and startup use only a verified disposable MongoDB', { timeout: 60000 }, async t => {
  process.env.SITE_URL='https://example.invalid';
  const fixture = await startLocalFixture({ serveClient: true });
  t.after(fixture.cleanup);
  await t.test('serves direct React routes, hashed assets and JSON API failures correctly', async () => {
    for (const path of ['/', '/admin', '/admin/users', '/search', '/about', '/contacto', '/privacidad', '/terminos', '/index.html']) {
      const response = await fetch(fixture.base + path);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /text\/html/);
      assert.equal(response.headers.get('cache-control'), 'no-cache');
      const html = await response.text();
      assert.ok(html.includes('Doble Gestión Propiedades'));
      assert.ok(html.includes('lang="es-CL"'));
      if (path.startsWith('/admin')) assert.equal(response.headers.get('x-robots-tag'), 'noindex, follow');
      if (path === '/') {
        const asset = html.match(/src="(\/assets\/[^" ]+\.js)"/)?.[1];
        assert.ok(asset, 'Compile the client before running deployment tests');
        const js = await fetch(fixture.base + asset);
        assert.equal(js.status, 200);
        assert.match(js.headers.get('content-type'), /javascript/);
        assert.match(js.headers.get('cache-control'), /immutable/);
      }
    }
    const missing = await fetch(fixture.base+'/listing/0123456789abcdef01234567');
    assert.equal(missing.status,404);
    assert.match(missing.headers.get('x-robots-tag'),/noindex/);
    const missingApi = await fetch(fixture.base + '/api/not-a-route');
    assert.equal(missingApi.status, 404);
    assert.match(missingApi.headers.get('content-type'), /application\/json/);
    const missingAsset = await fetch(fixture.base + '/assets/not-a-bundle.js');
    assert.equal(missingAsset.status, 404);
    assert.ok(!(await missingAsset.text()).includes('<!doctype html>'));
    const health = await fetch(fixture.base + '/api/health');
    assert.equal(health.status, 200); // Runs a real ping against the verified fixture.
    assert.deepEqual(await health.json(), { status: 'ok' });
  });

  await t.test('listing metadata, sitemap and hidden listing exclusion',async()=>{
    const record=await Listing.create({...syntheticListing,userRef:'synthetic',name:'Casa & jardín <sur>'});
    const path='/listing/'+record.id;
    const html=await (await fetch(fixture.base+path)).text();
    assert.ok(html.includes('Casa &amp; jardín &lt;sur&gt;'));
    assert.ok(html.includes('https://example.invalid'+path));
    assert.ok(html.includes('RealEstateListing'));
    const sitemap=async()=> (await fetch(fixture.base+'/sitemap.xml')).text();
    assert.ok((await sitemap()).includes(path));
    assert.ok(!(await sitemap()).includes('/admin'));
    assert.ok((await (await fetch(fixture.base+'/robots.txt')).text()).includes('https://example.invalid/sitemap.xml'));
    await Listing.updateOne({_id:record.id},{visibility:'hidden'});
    assert.ok(!(await sitemap()).includes(path));
    const hidden=await fetch(fixture.base+path);
    assert.equal(hidden.status,404);
    assert.ok(!(await hidden.text()).includes('jardín'));
  });

  await t.test('starts the real production entrypoint on PORT and issues a Secure admin cookie', async () => {
    const probe = net.createServer();
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    const child = spawn(process.execPath, ['api/index.js'], {
      cwd: root,
      env: { ...process.env, ...sample, MONGO: fixture.uri, PORT: String(port), ADMIN_USERNAME: fixture.username, ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH },
      stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    });
    const closed = once(child, 'exit');
    let output = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { output += data; });
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { dispose(); reject(new Error('Production startup timed out')); }, 15000);
        const onData = () => { if (output.includes('Server is running on port')) { dispose(); resolve(); } };
        const onExit = () => { dispose(); reject(new Error('Production server exited before listening')); };
        const onError = () => { dispose(); reject(new Error('Could not start the local production process')); };
        function dispose() {
          clearTimeout(timer); child.stdout.off('data', onData); child.off('exit', onExit); child.off('error', onError);
        }
        child.stdout.on('data', onData); child.once('exit', onExit); child.once('error', onError);
      });
      const base = `http://127.0.0.1:${port}`;
      assert.equal((await fetch(base + '/api/health')).status, 200);
      assert.equal((await fetch(base + '/admin')).status, 200);
      const login = await fetch(base + '/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
        body: JSON.stringify({ username: fixture.username, password: fixture.password }),
      });
      assert.equal(login.status, 200);
      assert.match(login.headers.get('set-cookie'), /Secure/);
      assert.match(login.headers.get('set-cookie'), /HttpOnly/);
      assert.ok(!output.includes(fixture.uri));
      assert.ok(!output.includes(fixture.password));
    } finally {
      if (child.exitCode === null) child.kill();
      await closed;
    }
  });
});
