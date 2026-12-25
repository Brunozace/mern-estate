import { mkdtemp, rm, realpath } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../api/app.js';
import User from '../api/models/user.model.js';
import Listing from '../api/models/listing.model.js';
import AdminSession from '../api/models/adminSession.model.js';
import TrafficDay from '../api/models/trafficDay.model.js';

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

export async function startLocalFixture({ serveClient = false } = {}) {
  // Never load .env or .env.admin. This fixture owns every resource it touches.
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mern-admin-test-'));
  const port = await unusedPort();
  const binary = process.env.TEST_MONGOD_BINARY || (process.platform === 'win32'
    ? ['C:/Program Files/MongoDB/Server/7.0/bin/mongod.exe', 'C:/Program Files/MongoDB/Server/6.0/bin/mongod.exe'].find(existsSync)
    : 'mongod');
  if (!binary) throw new Error('MongoDB binary unavailable. Set TEST_MONGOD_BINARY to a local mongod executable.');
  const child = spawn(binary, ['--dbpath', directory, '--port', String(port), '--bind_ip', '127.0.0.1', '--logpath', path.join(directory, 'mongod.log'), '--wiredTigerCacheSizeGB', '0.25'], { stdio: 'ignore', windowsHide: true });
  let spawnError;
  child.on('error', error => { spawnError = error; });
  const closed = new Promise(resolve => { child.once('exit', resolve); child.once('error', resolve); });
  const database = `mern_admin_test_${randomBytes(8).toString('hex')}`;
  const uri = `mongodb://127.0.0.1:${port}/${database}?directConnection=true`;
  const parsed = new URL(uri);
  if (parsed.hostname !== '127.0.0.1' || !parsed.pathname.startsWith('/mern_admin_test_')) throw new Error('Unsafe test database target');
  let server;
  async function cleanup() {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    if (mongoose.connection.readyState === 1) {
      // Shutdown only the exact process launched for this fixture.
      const options = await mongoose.connection.db.admin().command({ getCmdLineOpts: 1 });
      if (path.resolve(options.parsed.storage.dbPath) !== path.resolve(directory) || options.parsed.net.port !== port || options.parsed.net.bindIp !== '127.0.0.1') throw new Error('Refusing cleanup: MongoDB target changed');
      await mongoose.connection.dropDatabase();
      try { await mongoose.connection.db.admin().command({ shutdown: 1 }); } catch (error) {
        if (!['MongoNetworkError', 'MongoServerSelectionError'].includes(error.name)) throw error;
      }
    } else if (child.exitCode === null && !spawnError) child.kill();
    await mongoose.disconnect();
    await closed;
    const resolved = await realpath(directory);
    const root = await realpath(os.tmpdir());
    if (path.dirname(resolved) !== root || !path.basename(resolved).startsWith('mern-admin-test-')) throw new Error('Unsafe test cleanup path');
    await rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  try {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) throw new Error('Isolated mongod exited before becoming available');
      try { await mongoose.connect(uri, { serverSelectionTimeoutMS: 500 }); break; } catch (error) { if (attempt === 29) throw error; }
    }
    const options = await mongoose.connection.db.admin().command({ getCmdLineOpts: 1 });
    if (path.resolve(options.parsed.storage.dbPath) !== path.resolve(directory) || options.parsed.net.port !== port || options.parsed.net.bindIp !== '127.0.0.1') throw new Error('MongoDB does not match the disposable target');
    console.log(`Verified disposable MongoDB: 127.0.0.1:${port}/${database} (${directory})`);
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    process.env.ADMIN_USERNAME = 'test-admin';
    const password = 'Synthetic-Admin-Password-Only!';
    process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(password, 10);
    await Promise.all([User.init(), Listing.init(), AdminSession.init(), TrafficDay.init()]);
    const app = createApp({ serveClient });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}`;
    return { base, uri, database, directory, cleanup, password, username: process.env.ADMIN_USERNAME };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

export const syntheticListing = {
  name: 'Casa de prueba en Concepción', description: 'Propiedad sintética para pruebas locales.',
  address: 'Calle de Prueba 123', propertyType: 'house', regularPrice: 3000, discountPrice: 2900,
  bedrooms: 3, bathrooms: 2, parking: true, furnished: false, type: 'sale', offer: true,
  imageUrls: ['https://example.invalid/synthetic.jpg'],
};
