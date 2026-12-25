import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createApp, clientDistPath } from './app.js';
import { ConfigurationError, serverConfig } from './config.js';

// Render uses its environment settings, never local credential files.
if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: fileURLToPath(new URL('../.env.local', import.meta.url)), quiet: true });
  dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
  dotenv.config({ path: fileURLToPath(new URL('../.env.admin', import.meta.url)), quiet: true });
}

let server;
try {
  const config = serverConfig();
  if (config.production && !existsSync(path.join(clientDistPath, 'index.html'))) {
    throw new ConfigurationError('Client build is missing. Run npm run build before starting production.');
  }
  await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 10000 });
  const app = createApp({ serveClient: config.production, trustProxy: config.trustProxy });
  server = app.listen(config.port, config.production ? '0.0.0.0' : '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  console.log(`Server is running on port ${config.port}`);

  let stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    app.locals.shuttingDown = true;
    console.log('Shutting down HTTP server and database connections.');
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      process.exit(1);
    }, 25000);
    deadline.unref();
    try {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      await mongoose.disconnect();
      clearTimeout(deadline);
      process.exitCode = 0;
    } catch {
      console.error('Could not finish graceful shutdown.');
      process.exit(1);
    }
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
} catch (error) {
  console.error(error instanceof ConfigurationError
    ? error.message
    : error.syscall === 'listen'
      ? `Cannot listen on port ${error.port} (${error.code}). Choose an available PORT in .env.local for development.`
      : `Server startup failed (${error.name}${error.code ? `, ${error.code}` : ''}). Check database access and network settings.`);
  if (server) server.close();
  await mongoose.disconnect();
  process.exitCode = 1;
}
