// Optional synthetic preview. This never loads the project's database credentials.
import bcrypt from 'bcryptjs';
import User from '../api/models/user.model.js';
import Listing from '../api/models/listing.model.js';
import TrafficDay from '../api/models/trafficDay.model.js';
import { startLocalFixture, syntheticListing } from '../tests/local-fixture.js';

const fixture = await startLocalFixture({ serveClient: true });
const password = await bcrypt.hash('Synthetic-User-Only!', 10);
const users = await User.create([
  { username: 'Camila (demo)', email: 'camila@example.invalid', phone: '555-0101', password, lastLoginAt: new Date() },
  { username: 'Diego (demo)', email: 'diego@example.invalid', phone: '555-0102', password, lastLoginAt: new Date(Date.now() - 86400000) },
  { username: 'Valentina (demo)', email: 'valentina@example.invalid', password },
]);
const listings = await Listing.create([
  { ...syntheticListing, userRef: String(users[0]._id), name: 'Casa con jardín en Concepción (demo)', regularPrice: 4200 },
  { ...syntheticListing, userRef: String(users[1]._id), name: 'Departamento luminoso (demo)', propertyType: 'apartment', type: 'rent', regularPrice: 18, discountPrice: 16 },
  { ...syntheticListing, userRef: String(users[0]._id), name: 'Terreno en San Pedro (demo)', propertyType: 'land', visibility: 'hidden', moderationHistory: [{ action: 'hidden', actor: fixture.username, reason: 'Esperando revisar información de prueba', at: new Date() }] },
]);
const start = new Date(); start.setUTCHours(0, 0, 0, 0);
await TrafficDay.insertMany(Array.from({ length: 14 }, (_, i) => [
  { day: new Date(start.getTime() - i * 86400000), kind: 'page_view', path: '/', count: 18 + (i * 17) % 42 },
  { day: new Date(start.getTime() - i * 86400000), kind: 'page_view', path: `/listing/${listings[0]._id}`, listingId: listings[0]._id, count: 8 + (i * 11) % 22 },
  { day: new Date(start.getTime() - i * 86400000), kind: 'contact_click', path: `/listing/${listings[0]._id}`, listingId: listings[0]._id, count: 1 + i % 5 },
]).flat());
console.log(`SYNTHETIC PREVIEW ONLY: ${fixture.base}/admin\nUsername: ${fixture.username}\nPassword: ${fixture.password}\nPress Ctrl+C to remove all temporary preview data.`);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await fixture.cleanup();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// A bounded lifetime also cleans up previews if their terminal is disconnected.
setTimeout(stop, 20 * 60 * 1000).unref();
