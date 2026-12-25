# Deploying Doble Gestión to Render

Start with a staging database and synthetic accounts. The current Google login trusts an email supplied by the browser. Before accepting real accounts, disable that endpoint or verify provider-issued ID tokens on the server and address the ordinary user session expiry and revocation issues.

1. Review and push the application, both lockfiles and `render.yaml` to your intended branch. Keep local `.env` files private.
2. In Render, select **New → Blueprint**, choose the repository and branch, and review the single `doble-gestion` Node web service. Confirm the service name is available. The Blueprint selects free compute and manual subsequent deploys. Applying it starts the first deploy.
3. Supply `MONGO` with a database-specific Atlas URI. Give the database user read/write access to the intended database. Allowlist the service's **Connect → Outbound** ranges in Atlas and retry the deploy if the first connection timed out.
4. Set `ADMIN_PASSWORD_HASH` to a bcrypt hash for a fresh deployment-only password. Run `npm run admin:setup` in a fresh checkout with dependencies installed to generate one. Store the printed password privately and enter the raw hash without surrounding quotes in Render. The Blueprint sets username `admin` and generates `JWT_SECRET`.
5. Supply the public settings `VITE_FIREBASE_API_KEY` for the Firebase project in `client/src/firebase.js`, `VITE_CLOUDINARY_CLOUD_NAME`, and `VITE_CLOUDINARY_UPLOAD_PRESET` for a restricted unsigned image preset. Rebuild after changing these settings. Keep server credentials out of all `VITE_` variables.
6. Check `/api/health` for HTTP 200, refresh `/admin` directly and sign in over HTTPS. Check listing search and uploads with staging data. Once Google sign-in is secured, authorize the deployed hostname in Firebase Authentication before testing it.

The service runs from the repository root. Render builds with `npm ci --omit=dev && npm run build` and starts with `npm start`. For local deployment checks, build the client and run `npm run test:deployment` with a local MongoDB binary available. The test starts its own disposable database.

[Render Blueprint reference](https://render.com/docs/blueprint-spec) · [Outbound IP ranges](https://render.com/docs/outbound-ip-addresses)
