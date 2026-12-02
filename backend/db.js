const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_PATH = process.env.WSS_DB_PATH || path.join(DATA_DIR, "safety_system.db");

if (DB_PATH !== ":memory:") {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile_number TEXT NOT NULL,
      emergency_contact_number TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      blood_group TEXT NOT NULL DEFAULT '',
      home_address TEXT NOT NULL DEFAULT '',
      medical_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      relationship TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sos_alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      share_token TEXT NOT NULL UNIQUE,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy REAL,
      address TEXT NOT NULL DEFAULT '',
      maps_url TEXT NOT NULL,
      message TEXT NOT NULL,
      situation_note TEXT NOT NULL DEFAULT '',
      trigger_source TEXT NOT NULL DEFAULT 'DASHBOARD',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      delivery_status TEXT NOT NULL DEFAULT 'PENDING',
      delivery_message TEXT NOT NULL DEFAULT '',
      notified_count INTEGER NOT NULL DEFAULT 0,
      sms_sent_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      cancelled_at TEXT,
      resolved_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sos_dispatch_logs (
      id TEXT PRIMARY KEY,
      alert_id TEXT NOT NULL,
      contact_id TEXT,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      channel TEXT NOT NULL,
      status TEXT NOT NULL,
      provider_ref TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (alert_id) REFERENCES sos_alerts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS location_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      alert_id TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy REAL,
      speed REAL,
      address TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'TRACKING',
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (alert_id) REFERENCES sos_alerts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS check_ins (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      destination TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      completed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_user ON emergency_contacts(user_id);
    CREATE INDEX IF NOT EXISTS idx_sos_user ON sos_alerts(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sos_share ON sos_alerts(share_token);
    CREATE INDEX IF NOT EXISTS idx_loc_user ON location_logs(user_id, recorded_at DESC);
    CREATE INDEX IF NOT EXISTS idx_checkin_user ON check_ins(user_id, started_at DESC);
  `);
}

function seedDemoAccount() {
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get("demo@womensafety.edu");
  if (existing) return;

  const now = new Date().toISOString();
  const demoId = "user-demo-001";
  const passHash = hashPassword("Safety@123");

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO users (
        id, full_name, email, mobile_number, emergency_contact_number,
        password_hash, blood_group, home_address, medical_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      demoId,
      "Ananya Sharma",
      "demo@womensafety.edu",
      "+91 9876543210",
      "+91 9848011223",
      passHash,
      "O+",
      "CSE-AI Campus Hostel Block B",
      "No known allergies",
      now,
      now
    );

    db.prepare(
      `INSERT INTO emergency_contacts (
        id, user_id, name, phone, email, relationship, is_primary, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "contact-demo-1",
      demoId,
      "Meera Sharma",
      "+91 9848011223",
      "meera.sharma@example.com",
      "Mother",
      1,
      "Primary guardian contact",
      now,
      now
    );

    db.prepare(
      `INSERT INTO emergency_contacts (
        id, user_id, name, phone, email, relationship, is_primary, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "contact-demo-2",
      demoId,
      "Kavya Reddy",
      "+91 9123456780",
      "",
      "Sister",
      0,
      "Lives nearby campus",
      now,
      now
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

initSchema();
seedDemoAccount();

module.exports = {
  db,
  DB_PATH,
  hashPassword,
  verifyPassword
};
