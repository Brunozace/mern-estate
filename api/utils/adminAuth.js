import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import AdminSession from "../models/adminSession.model.js";
import { errorHandler } from "./error.js";

const COOKIE_NAME = "admin_session";
const SESSION_MS = 8 * 60 * 60 * 1000;
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");

function config() {
  const username = process.env.ADMIN_USERNAME;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  if (
    !username ||
    !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash || "")
  )
    return null;
  return {
    username,
    passwordHash,
    version: digest(`${username}:${passwordHash}`),
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/admin",
  };
}

export function requireAdminRequest(req, res, next) {
  // A custom header forces a preflight for cross-origin browser requests. The
  // application grants no CORS permissions, including on the login endpoint.
  if (
    req.get("X-Admin-Request") !== "1" ||
    req.get("Sec-Fetch-Site") === "cross-site"
  ) {
    return next(errorHandler(403, "Solicitud administrativa no permitida"));
  }
  next();
}

export async function loginAdmin(req, res, next) {
  const settings = config();
  if (!settings)
    return next(
      errorHandler(503, "El acceso administrativo aún no está configurado."),
    );
  const { username, password } = req.body || {};
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length > 80 ||
    password.length > 128
  ) {
    return next(
      errorHandler(400, "Ingresa un usuario y una contraseña válidos"),
    );
  }
  const valid = await bcrypt.compare(password, settings.passwordHash);
  if (!valid || username !== settings.username)
    return next(errorHandler(401, "Credenciales incorrectas"));
  const token = randomBytes(32).toString("hex");
  const previous = req.cookies[COOKIE_NAME];
  if (typeof previous === "string" && /^[a-f0-9]{64}$/.test(previous)) {
    await AdminSession.deleteOne({ tokenHash: digest(previous) });
  }
  const session = await AdminSession.create({
    tokenHash: digest(token),
    username: settings.username,
    credentialVersion: settings.version,
    csrfToken: randomBytes(32).toString("hex"),
    expiresAt: new Date(Date.now() + SESSION_MS),
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_MS });
  res.json({
    username: session.username,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
  });
}

export async function verifyAdmin(req, res, next) {
  const settings = config();
  const token = req.cookies[COOKIE_NAME];
  if (!settings || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return next(errorHandler(401, "Inicia sesión como administrador"));
  }
  const session = await AdminSession.findOne({
    tokenHash: digest(token),
    credentialVersion: settings.version,
    username: settings.username,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session)
    return next(errorHandler(401, "Tu sesión administrativa ha expirado"));
  req.admin = session;
  next();
}

export function requireAdminCsrf(req, res, next) {
  const supplied = Buffer.from(req.get("X-Admin-CSRF") || "");
  const expected = Buffer.from(req.admin.csrfToken);
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return next(errorHandler(403, "Recarga la página e intenta nuevamente"));
  }
  next();
}

export async function logoutAdmin(req, res) {
  await AdminSession.deleteOne({ _id: req.admin._id });
  res.clearCookie(COOKIE_NAME, cookieOptions()).json({ success: true });
}
