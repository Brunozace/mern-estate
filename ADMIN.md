# Administration

The private dashboard is at `/admin`. Its login is separate from ordinary user
accounts and Google login. There is no public admin signup or client-side role.

## First login

Run from the repository root:

```sh
npm run admin:setup
```

This generates username `admin` and a random password, printed once. Save the
password in your password manager. Only the bcrypt hash is stored in the ignored
`.env.admin` file. The setup script never connects to a database. An existing file
is not overwritten unless `--rotate` is explicitly passed.

Restart your backend and frontend with their usual development commands, then
visit `http://localhost:5173/admin` (or your Vite port). In development the server loads `.env.admin`.
If credentials are missing, admin login fails closed; there is no default password.

To intentionally replace local credentials and invalidate previous admin sessions
after restarting the backend:

```sh
npm run admin:setup -- --rotate
# Optional custom username:
npm run admin:setup -- --rotate --username=bruno
```

For production, configure `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` as server
secrets. Production startup does not read local `.env` files and requires these
variables; update deployed
secrets as well when rotating. Keep the hash's `$` characters intact. Never use a
`VITE_` prefix or put these values in frontend files. Serve production through
HTTPS and set `NODE_ENV=production`, which enables Secure cookies. Production
serves the compiled client, including direct `/admin` links.

## Features and behavior

- **Resumen:** account counts, published/hidden listings, recent registrations and
  users with a recorded successful login in the last 7 days.
- **Usuarios:** searchable, paginated directory, contact information, last login,
  listing counts, and a link to each owner's listings. Password hashes are excluded.
  Historical logins are not reconstructed; older accounts show “Sin registro”.
- **Anuncios:** search by name/address; filter by owner or visibility; inspect the
  description; hide/restore with a required reason and confirmation. There are no
  destructive admin delete actions or user suspension in this first version.
- **Tráfico:** 7/14/30-day page views, contact-button clicks and top properties.
  Counts are approximate client events, not unique visitors, live users, actual
  messages, or verified leads. Aggregates are grouped by UTC day and expire after
  90 days. Existing traffic cannot be recovered. No visitor identifier, IP, user
  agent, referrer or search text is stored. Browser DNT/GPC preferences are honored.
  Login/profile/admin pages are excluded; bots/repeated visits may affect counts.
- **Actividad:** last 100 moderation actions per existing listing, including the
  administrator, timestamp and reason. Visibility and history change atomically.
  This is a per-listing history, not an immutable audit archive: deleting a listing
  through the existing owner flow also deletes its history.

Old listings without a `visibility` field stay public. Hidden listings are excluded
from public search and detail APIs. Owners retain access via `/api/listing/own/:id`
to edit their listings, but cannot change visibility, ownership or moderation
history. Normal listing writes now allowlist editable fields for that reason.

Admin sessions use a separate random cookie and store only its SHA-256 hash in
MongoDB. Sessions expire after 8 hours, are revoked on logout, and are invalidated
by a change to configured credentials. Cookies are HttpOnly and SameSite=Strict.
Mutations require a per-session CSRF token and custom request header. Admin API
responses are not cached. No admin credentials/tokens are persisted in localStorage.

Login limits are 8 requests per IP per 15 minutes. Analytics is limited to 60 events
per IP per minute; both use bounded per-process memory. Behind a reverse proxy,
the default `TRUST_PROXY_HOPS=0` does not trust forwarded IP headers. The Render
Blueprint configures one adjacent trusted proxy. Verify the header chain before
adding another proxy or CDN; never blindly trust all forwarded headers. Use a
shared rate limiter when deploying multiple instances. Incorrect proxy settings
can put legitimate clients in the same bucket or allow forged IPs.

The existing ordinary Google login and user JWT lifecycle are still pending the
earlier security fixes. Those sessions are never accepted as admin authentication.
User login timestamps represent successful application logins, not independently
verified provider identities while that Google issue remains.

## Verification without production data

```sh
npm run test:admin
npm run build --prefix client
```

Tests start a new `mongod` with a fresh temporary data directory, random loopback
port and `mern_admin_test_*` database. They verify the running MongoDB command-line
options before inserting synthetic data. They never load `.env` or `.env.admin`,
never use the configured `MONGO`, and stop/remove their own resources afterward.
Set `TEST_MONGOD_BINARY` to your installed mongod if automatic discovery fails.
Tests fail rather than falling back to a configured database.

To explore the UI using synthetic data only, build the client and run:

```sh
node scripts/preview-admin.js
```

The script prints its random local URL and synthetic admin credentials. Its fixture
creates demo users, listings and traffic, and cleans up on Ctrl+C or after 20 minutes.
Those credentials are not your real admin login. No demo rows are added to your
configured project database.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Render configuration and launch blockers.
