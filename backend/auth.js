const crypto = require("crypto");
const { db } = require("./db");

const SESSION_COOKIE = "wss_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function getRequestToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] || null;
}

function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(tokenHash, userId, expiresAt, now.toISOString());

  return { rawToken, expiresAt };
}

function deleteSession(rawToken) {
  if (!rawToken) return;
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(rawToken));
}

function setSessionCookie(res, rawToken) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureFlag}`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    uid: row.id,
    fullName: row.full_name,
    email: row.email,
    mobileNumber: row.mobile_number,
    emergencyContactNumber: row.emergency_contact_number || "",
    bloodGroup: row.blood_group || "",
    homeAddress: row.home_address || "",
    medicalNotes: row.medical_notes || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function resolveUserFromRequest(req) {
  const rawToken = getRequestToken(req);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  return {
    user: sanitizeUser(row),
    rawToken
  };
}

function requireAuth(req, res, next) {
  const resolved = resolveUserFromRequest(req);
  if (!resolved) {
    return res.status(401).json({ error: "Authentication required. Please log in." });
  }
  req.user = resolved.user;
  req.sessionToken = resolved.rawToken;
  return next();
}

const rateWindows = new Map();

function createRateLimiter({ windowMs = 60_000, max = 25 } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "local";
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateWindows.get(key) || [];
    const recent = bucket.filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({
        error: "Too many requests. Please wait a minute before trying again."
      });
    }
    recent.push(now);
    rateWindows.set(key, recent);
    return next();
  };
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function validatePhone(phone) {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

module.exports = {
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  sanitizeUser,
  resolveUserFromRequest,
  requireAuth,
  createRateLimiter,
  validateEmail,
  validatePhone
};
