import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';

const username = process.argv.find(arg => arg.startsWith('--username='))?.slice(11) || 'admin';
const rotate = process.argv.includes('--rotate');
if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) throw new Error('Use a username with 3–40 letters, numbers, dots, hyphens or underscores.');
const password = randomBytes(24).toString('base64url');
const passwordHash = await bcrypt.hash(password, 12);
const target = new URL('../.env.admin', import.meta.url);
try {
  await writeFile(target, `# Server-only admin access. Never use VITE_ variables for these values.\nADMIN_USERNAME=${username}\nADMIN_PASSWORD_HASH='${passwordHash}'\n`, { flag: rotate ? 'w' : 'wx', mode: 0o600 });
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('Admin credentials already exist. Use npm run admin:setup -- --rotate to replace them intentionally.');
  process.exit(1);
}
console.log(`Admin credentials created locally. No database connection was made.\nUsername: ${username}\nPassword: ${password}\nSave this password now; only its hash is stored. Restart the backend, then open /admin.\n${rotate ? 'Existing admin sessions will be invalid after restart.' : ''}`);
