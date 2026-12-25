export class ConfigurationError extends Error {}

export function proxyHops(env = process.env) {
  const value = env.TRUST_PROXY_HOPS ?? '0';
  if (!/^[0-5]$/.test(value)) {
    throw new ConfigurationError('TRUST_PROXY_HOPS must be an integer from 0 to 5.');
  }
  return Number(value);
}

// Errors name variables only: never include connection strings or secret values.
export function serverConfig(env = process.env) {
  if (!env.MONGO || !/^mongodb(?:\+srv)?:\/\//.test(env.MONGO)) {
    throw new ConfigurationError('MONGO must be a MongoDB connection URI.');
  }
  if (!env.JWT_SECRET?.trim()) throw new ConfigurationError('JWT_SECRET is required.');
  const production = env.NODE_ENV === 'production';
  if (production && env.JWT_SECRET.length < 32) {
    throw new ConfigurationError('JWT_SECRET must contain at least 32 characters in production.');
  }
  if (production && !/^[a-zA-Z0-9_.-]{3,40}$/.test(env.ADMIN_USERNAME || '')) {
    throw new ConfigurationError('ADMIN_USERNAME must contain 3–40 letters, numbers, dots, hyphens or underscores.');
  }
  if (production && !/^\$2[aby]\$(?:10|11|12|13|14|15)\$[./A-Za-z0-9]{53}$/.test(env.ADMIN_PASSWORD_HASH || '')) {
    throw new ConfigurationError('ADMIN_PASSWORD_HASH must be a bcrypt hash with cost 10–15 (not a plaintext password).');
  }
  const rawPort = env.PORT ?? '3000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError('PORT must be an integer from 1 to 65535.');
  }
  return { mongo: env.MONGO, port, production, trustProxy: proxyHops(env) };
}
