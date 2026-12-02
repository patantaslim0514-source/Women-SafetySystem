const express = require("express");
const crypto = require("crypto");
const { db, hashPassword, verifyPassword } = require("./db");
const {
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
} = require("./auth");
const { getGatewayConfig, dispatchSosNotifications } = require("./notifications");

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

function formatContact(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || "",
    relationship: row.relationship,
    isPrimary: Boolean(row.is_primary),
    notes: row.notes || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function formatSosAlert(row, req) {
  const origin = req ? `${req.protocol}://${req.get("host")}` : "";
  const sharePath = `/live-track.html?token=${encodeURIComponent(row.share_token)}`;
  return {
    id: row.id,
    userId: row.user_id,
    shareToken: row.share_token,
    shareUrl: origin ? `${origin}${sharePath}` : sharePath,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracy: row.accuracy,
    address: row.address || "",
    mapsUrl: row.maps_url,
    message: row.message,
    situationNote: row.situation_note || "",
    triggerSource: row.trigger_source,
    status: row.status,
    deliveryStatus: row.delivery_status,
    deliveryMessage: row.delivery_message,
    notifiedCount: row.notified_count,
    smsSentCount: row.sms_sent_count,
    timestamp: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    cancelledAt: row.cancelled_at || null,
    resolvedAt: row.resolved_at || null
  };
}

function formatCheckIn(row) {
  return {
    id: row.id,
    destination: row.destination,
    durationMinutes: row.duration_minutes,
    status: row.status,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    completedAt: row.completed_at || null
  };
}

/* ============================================================================
   Health & System Status
   ============================================================================ */
router.get("/health", (_req, res) => {
  const gateway = getGatewayConfig();
  const counts = db.prepare("SELECT COUNT(*) AS users FROM users").get();
  res.json({
    status: "ok",
    database: "sqlite",
    registeredUsers: counts.users,
    smsGatewayConfigured: gateway.twilioConfigured,
    webhookConfigured: gateway.webhookConfigured,
    timestamp: new Date().toISOString()
  });
});

/* ============================================================================
   Authentication & Profile Routes
   ============================================================================ */
router.post("/auth/register", authLimiter, (req, res) => {
  const {
    fullName,
    email,
    mobileNumber,
    emergencyContactNumber,
    password
  } = req.body || {};

  const cleanName = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanMobile = String(mobileNumber || "").trim();
  const cleanEmergency = String(emergencyContactNumber || "").trim();
  const rawPassword = String(password || "");

  if (cleanName.length < 2) {
    return res.status(400).json({ error: "Full name must be at least 2 characters." });
  }
  if (!validateEmail(cleanEmail)) {
    return res.status(400).json({ error: "Please provide a valid email address." });
  }
  if (!validatePhone(cleanMobile)) {
    return res.status(400).json({ error: "Please provide a valid mobile number (10 to 15 digits)." });
  }
  if (!validatePhone(cleanEmergency)) {
    return res.status(400).json({ error: "Please provide a valid emergency contact number (10 to 15 digits)." });
  }
  if (cleanMobile.replace(/[^\d]/g, "") === cleanEmergency.replace(/[^\d]/g, "")) {
    return res.status(400).json({
      error: "Emergency contact number must be different from your own mobile number."
    });
  }
  if (rawPassword.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(cleanEmail);
  if (existing) {
    return res.status(409).json({
      code: "auth/email-already-in-use",
      error: "This email is already registered. Please log in instead."
    });
  }

  const userId = "user-" + crypto.randomUUID();
  const now = new Date().toISOString();
  const passHash = hashPassword(rawPassword);

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO users (
        id, full_name, email, mobile_number, emergency_contact_number,
        password_hash, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(userId, cleanName, cleanEmail, cleanMobile, cleanEmergency, passHash, now, now);

    db.prepare(
      `INSERT INTO emergency_contacts (
        id, user_id, name, phone, email, relationship, is_primary, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "contact-" + crypto.randomUUID(),
      userId,
      "Primary Emergency Contact",
      cleanEmergency,
      "",
      "Emergency Contact",
      1,
      "Added during registration",
      now,
      now
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return res.status(500).json({ error: "Could not register account." });
  }

  const { rawToken } = createSession(userId);
  setSessionCookie(res, rawToken);

  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  return res.status(201).json({
    user: sanitizeUser(userRow),
    token: rawToken
  });
});

router.post("/auth/login", authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!validateEmail(cleanEmail) || rawPassword.length < 1) {
    return res.status(400).json({ error: "Please enter a valid email and password." });
  }

  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);
  if (!row || !verifyPassword(rawPassword, row.password_hash)) {
    return res.status(401).json({
      code: "auth/invalid-credential",
      error: "Incorrect email or password. Please verify and try again."
    });
  }

  const { rawToken } = createSession(row.id);
  setSessionCookie(res, rawToken);

  return res.json({
    user: sanitizeUser(row),
    token: rawToken
  });
});

router.post("/auth/logout", (req, res) => {
  const resolved = resolveUserFromRequest(req);
  if (resolved?.rawToken) {
    deleteSession(resolved.rawToken);
  }
  clearSessionCookie(res);
  res.json({ success: true });
});

router.get("/auth/me", (req, res) => {
  const resolved = resolveUserFromRequest(req);
  if (!resolved) {
    return res.json({ user: null });
  }
  return res.json({ user: resolved.user });
});

router.put("/profile", requireAuth, (req, res) => {
  const {
    fullName,
    mobileNumber,
    emergencyContactNumber,
    bloodGroup,
    homeAddress,
    medicalNotes
  } = req.body || {};

  const cleanName = String(fullName || "").trim();
  const cleanMobile = String(mobileNumber || "").trim();
  const cleanEmergency = String(emergencyContactNumber || "").trim();
  const cleanBlood = String(bloodGroup || "").trim().slice(0, 12);
  const cleanAddress = String(homeAddress || "").trim().slice(0, 240);
  const cleanMedical = String(medicalNotes || "").trim().slice(0, 300);

  if (cleanName.length < 2) {
    return res.status(400).json({ error: "Full name must be at least 2 characters." });
  }
  if (!validatePhone(cleanMobile)) {
    return res.status(400).json({ error: "Enter a valid mobile number (10 to 15 digits)." });
  }
  if (cleanEmergency && !validatePhone(cleanEmergency)) {
    return res.status(400).json({ error: "Enter a valid primary emergency number." });
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE users
     SET full_name = ?, mobile_number = ?, emergency_contact_number = ?,
         blood_group = ?, home_address = ?, medical_notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    cleanName,
    cleanMobile,
    cleanEmergency,
    cleanBlood,
    cleanAddress,
    cleanMedical,
    now,
    req.user.uid
  );

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.uid);
  return res.json({ user: sanitizeUser(updated) });
});

/* ============================================================================
   Emergency Contacts CRUD
   ============================================================================ */
router.get("/contacts", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM emergency_contacts
       WHERE user_id = ?
       ORDER BY is_primary DESC, created_at DESC`
    )
    .all(req.user.uid);

  res.json({ contacts: rows.map(formatContact) });
});

router.post("/contacts", requireAuth, (req, res) => {
  const { name, phone, email, relationship, isPrimary, notes } = req.body || {};
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanRel = String(relationship || "").trim();
  const cleanNotes = String(notes || "").trim().slice(0, 200);
  const primaryFlag = isPrimary ? 1 : 0;

  if (cleanName.length < 2) {
    return res.status(400).json({ error: "Contact name must be at least 2 characters." });
  }
  if (!validatePhone(cleanPhone)) {
    return res.status(400).json({ error: "Enter a valid mobile number (10 to 15 digits)." });
  }
  if (cleanEmail && !validateEmail(cleanEmail)) {
    return res.status(400).json({ error: "Enter a valid email address or leave it blank." });
  }
  if (cleanRel.length < 2) {
    return res.status(400).json({ error: "Relationship is required (e.g., Mother, Sister, Friend)." });
  }

  const normalizedPhone = cleanPhone.replace(/[^\d]/g, "");
  const existing = db
    .prepare("SELECT id, phone FROM emergency_contacts WHERE user_id = ?")
    .all(req.user.uid);
  if (existing.some((c) => c.phone.replace(/[^\d]/g, "") === normalizedPhone)) {
    return res.status(409).json({ error: "This mobile number is already saved in your contacts." });
  }

  const now = new Date().toISOString();
  const contactId = "contact-" + crypto.randomUUID();

  db.exec("BEGIN");
  try {
    if (primaryFlag) {
      db.prepare("UPDATE emergency_contacts SET is_primary = 0 WHERE user_id = ?").run(
        req.user.uid
      );
    }
    db.prepare(
      `INSERT INTO emergency_contacts (
        id, user_id, name, phone, email, relationship, is_primary, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      contactId,
      req.user.uid,
      cleanName,
      cleanPhone,
      cleanEmail,
      cleanRel,
      primaryFlag,
      cleanNotes,
      now,
      now
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return res.status(500).json({ error: "Failed to save contact." });
  }

  const created = db.prepare("SELECT * FROM emergency_contacts WHERE id = ?").get(contactId);
  return res.status(201).json({ contact: formatContact(created) });
});

router.put("/contacts/:id", requireAuth, (req, res) => {
  const existing = db
    .prepare("SELECT * FROM emergency_contacts WHERE id = ? AND user_id = ?")
    .get(req.params.id, req.user.uid);

  if (!existing) {
    return res.status(404).json({ error: "Emergency contact not found." });
  }

  const { name, phone, email, relationship, isPrimary, notes } = req.body || {};
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanRel = String(relationship || "").trim();
  const cleanNotes = String(notes || "").trim().slice(0, 200);
  const primaryFlag = isPrimary ? 1 : 0;

  if (cleanName.length < 2) {
    return res.status(400).json({ error: "Contact name must be at least 2 characters." });
  }
  if (!validatePhone(cleanPhone)) {
    return res.status(400).json({ error: "Enter a valid mobile number (10 to 15 digits)." });
  }
  if (cleanEmail && !validateEmail(cleanEmail)) {
    return res.status(400).json({ error: "Enter a valid email address or leave it blank." });
  }
  if (cleanRel.length < 2) {
    return res.status(400).json({ error: "Relationship is required." });
  }

  const normalizedPhone = cleanPhone.replace(/[^\d]/g, "");
  const others = db
    .prepare("SELECT id, phone FROM emergency_contacts WHERE user_id = ? AND id != ?")
    .all(req.user.uid, req.params.id);
  if (others.some((c) => c.phone.replace(/[^\d]/g, "") === normalizedPhone)) {
    return res.status(409).json({ error: "Another contact already uses this mobile number." });
  }

  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    if (primaryFlag) {
      db.prepare("UPDATE emergency_contacts SET is_primary = 0 WHERE user_id = ?").run(
        req.user.uid
      );
    }
    db.prepare(
      `UPDATE emergency_contacts
       SET name = ?, phone = ?, email = ?, relationship = ?, is_primary = ?, notes = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      cleanName,
      cleanPhone,
      cleanEmail,
      cleanRel,
      primaryFlag,
      cleanNotes,
      now,
      req.params.id,
      req.user.uid
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return res.status(500).json({ error: "Failed to update contact." });
  }

  const updated = db.prepare("SELECT * FROM emergency_contacts WHERE id = ?").get(req.params.id);
  return res.json({ contact: formatContact(updated) });
});

router.delete("/contacts/:id", requireAuth, (req, res) => {
  const result = db
    .prepare("DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?")
    .run(req.params.id, req.user.uid);

  if (result.changes === 0) {
    return res.status(404).json({ error: "Emergency contact not found." });
  }
  return res.json({ success: true });
});

/* ============================================================================
   SOS Emergency Workflow Routes
   ============================================================================ */
router.get("/sos", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM sos_alerts
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 25`
    )
    .all(req.user.uid);

  const logsStmt = db.prepare("SELECT * FROM sos_dispatch_logs WHERE alert_id = ?");
  const alerts = rows.map((row) => {
    const dispatchLogs = logsStmt.all(row.id).map((l) => ({
      id: l.id,
      contactName: l.contact_name,
      contactPhone: l.contact_phone,
      channel: l.channel,
      status: l.status,
      providerRef: l.provider_ref,
      detail: l.detail,
      createdAt: l.created_at
    }));
    return { ...formatSosAlert(row, req), dispatchLogs };
  });

  res.json({ alerts });
});

router.post("/sos", requireAuth, async (req, res) => {
  const {
    latitude,
    longitude,
    accuracy,
    address,
    situationNote,
    triggerSource
  } = req.body || {};

  const lat = Number(latitude);
  const lng = Number(longitude);
  const acc = accuracy !== undefined && accuracy !== null ? Number(accuracy) : null;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return res.status(400).json({
      error: "Valid real GPS coordinates (latitude and longitude) are required to trigger an SOS alert."
    });
  }

  const cleanLat = Number(lat.toFixed(6));
  const cleanLng = Number(lng.toFixed(6));
  const mapsUrl = `https://www.google.com/maps?q=${cleanLat},${cleanLng}`;
  const cleanNote = String(situationNote || "").trim().slice(0, 220);
  const cleanAddress = String(address || "").trim().slice(0, 250);
  const cleanSource = ["DASHBOARD", "CHECKIN_TIMEOUT", "TRACKING_PAGE", "QUICK_NAV"].includes(
    triggerSource
  )
    ? triggerSource
    : "DASHBOARD";

  const message = cleanNote
    ? `EMERGENCY! ${req.user.fullName} needs help (${cleanNote}). Current location: ${mapsUrl}. Please respond immediately.`
    : `EMERGENCY! ${req.user.fullName} needs help. Current location: ${mapsUrl}. Please contact immediately.`;

  const contacts = db
    .prepare(
      `SELECT * FROM emergency_contacts
       WHERE user_id = ?
       ORDER BY is_primary DESC, created_at DESC`
    )
    .all(req.user.uid)
    .map(formatContact);

  const alertId = "sos-" + crypto.randomUUID();
  const shareToken = crypto.randomBytes(12).toString("hex");
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO sos_alerts (
      id, user_id, share_token, latitude, longitude, accuracy, address, maps_url,
      message, situation_note, trigger_source, status, delivery_status, delivery_message,
      notified_count, sms_sent_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'PENDING', '', ?, 0, ?, ?)`
  ).run(
    alertId,
    req.user.uid,
    shareToken,
    cleanLat,
    cleanLng,
    Number.isFinite(acc) ? Math.round(acc) : null,
    cleanAddress,
    mapsUrl,
    message,
    cleanNote,
    cleanSource,
    contacts.length,
    now,
    now
  );

  db.prepare(
    `INSERT INTO location_logs (
      id, user_id, alert_id, latitude, longitude, accuracy, address, source, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'SOS', ?)`
  ).run(
    "loc-" + crypto.randomUUID(),
    req.user.uid,
    alertId,
    cleanLat,
    cleanLng,
    Number.isFinite(acc) ? Math.round(acc) : null,
    cleanAddress,
    now
  );

  const shareUrl = `${req.protocol}://${req.get("host")}/live-track.html?token=${encodeURIComponent(
    shareToken
  )}`;

  const dispatchResult = await dispatchSosNotifications({
    alert: {
      id: alertId,
      latitude: cleanLat,
      longitude: cleanLng,
      mapsUrl,
      message,
      createdAt: now
    },
    user: req.user,
    contacts,
    shareUrl
  });

  const updateNow = new Date().toISOString();
  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE sos_alerts
       SET delivery_status = ?, delivery_message = ?, sms_sent_count = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      dispatchResult.deliveryStatus,
      dispatchResult.deliveryMessage,
      dispatchResult.smsSentCount,
      updateNow,
      alertId
    );

    const logStmt = db.prepare(
      `INSERT INTO sos_dispatch_logs (
        id, alert_id, contact_id, contact_name, contact_phone, channel, status, provider_ref, detail, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const log of dispatchResult.logs) {
      logStmt.run(
        log.id,
        log.alertId,
        log.contactId,
        log.contactName,
        log.contactPhone,
        log.channel,
        log.status,
        log.providerRef,
        log.detail,
        log.createdAt
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
  }

  const saved = db.prepare("SELECT * FROM sos_alerts WHERE id = ?").get(alertId);
  return res.status(201).json({
    alert: formatSosAlert(saved, req),
    contacts,
    dispatchLogs: dispatchResult.logs
  });
});

router.patch("/sos/:id/location", requireAuth, (req, res) => {
  const existing = db
    .prepare("SELECT * FROM sos_alerts WHERE id = ? AND user_id = ?")
    .get(req.params.id, req.user.uid);

  if (!existing) {
    return res.status(404).json({ error: "SOS alert not found." });
  }
  if (existing.status !== "ACTIVE") {
    return res.status(400).json({ error: "Only active SOS alerts can receive live GPS updates." });
  }

  const lat = Number(req.body?.latitude);
  const lng = Number(req.body?.longitude);
  const acc = req.body?.accuracy !== undefined ? Number(req.body.accuracy) : null;
  const address = String(req.body?.address || "").trim().slice(0, 250);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return res.status(400).json({ error: "Valid GPS coordinates are required." });
  }

  const cleanLat = Number(lat.toFixed(6));
  const cleanLng = Number(lng.toFixed(6));
  const mapsUrl = `https://www.google.com/maps?q=${cleanLat},${cleanLng}`;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE sos_alerts
     SET latitude = ?, longitude = ?, accuracy = ?, address = COALESCE(NULLIF(?, ''), address),
         maps_url = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    cleanLat,
    cleanLng,
    Number.isFinite(acc) ? Math.round(acc) : existing.accuracy,
    address,
    mapsUrl,
    now,
    existing.id
  );

  db.prepare(
    `INSERT INTO location_logs (
      id, user_id, alert_id, latitude, longitude, accuracy, address, source, recorded_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'SOS_LIVE', ?)`
  ).run(
    "loc-" + crypto.randomUUID(),
    req.user.uid,
    existing.id,
    cleanLat,
    cleanLng,
    Number.isFinite(acc) ? Math.round(acc) : null,
    address,
    now
  );

  const updated = db.prepare("SELECT * FROM sos_alerts WHERE id = ?").get(existing.id);
  res.json({ alert: formatSosAlert(updated, req) });
});

router.patch("/sos/:id/status", requireAuth, (req, res) => {
  const existing = db
    .prepare("SELECT * FROM sos_alerts WHERE id = ? AND user_id = ?")
    .get(req.params.id, req.user.uid);

  if (!existing) {
    return res.status(404).json({ error: "SOS alert not found." });
  }

  const nextStatus = String(req.body?.status || "").toUpperCase();
  if (!["CANCELLED", "RESOLVED"].includes(nextStatus)) {
    return res.status(400).json({ error: "Status must be CANCELLED or RESOLVED." });
  }

  const now = new Date().toISOString();
  if (nextStatus === "CANCELLED") {
    db.prepare(
      "UPDATE sos_alerts SET status = 'CANCELLED', cancelled_at = ?, updated_at = ? WHERE id = ?"
    ).run(now, now, existing.id);
  } else {
    db.prepare(
      "UPDATE sos_alerts SET status = 'RESOLVED', resolved_at = ?, updated_at = ? WHERE id = ?"
    ).run(now, now, existing.id);
  }

  const updated = db.prepare("SELECT * FROM sos_alerts WHERE id = ?").get(existing.id);
  res.json({ alert: formatSosAlert(updated, req) });
});

/* ============================================================================
   Public Live Guardian Share Endpoint
   ============================================================================ */
router.get("/live/:shareToken", (req, res) => {
  const token = String(req.params.shareToken || "").trim();
  const alertRow = db
    .prepare(
      `SELECT a.*, u.full_name, u.mobile_number, u.blood_group
       FROM sos_alerts a
       JOIN users u ON u.id = a.user_id
       WHERE a.share_token = ?`
    )
    .get(token);

  if (!alertRow) {
    return res.status(404).json({ error: "Live tracking link not found or expired." });
  }

  const trail = db
    .prepare(
      `SELECT latitude, longitude, accuracy, address, recorded_at
       FROM location_logs
       WHERE alert_id = ?
       ORDER BY recorded_at ASC
       LIMIT 100`
    )
    .all(alertRow.id);

  res.json({
    liveAlert: {
      id: alertRow.id,
      personName: alertRow.full_name,
      contactMobile: alertRow.mobile_number,
      bloodGroup: alertRow.blood_group || "",
      status: alertRow.status,
      latitude: alertRow.latitude,
      longitude: alertRow.longitude,
      accuracy: alertRow.accuracy,
      address: alertRow.address || "",
      mapsUrl: alertRow.maps_url,
      situationNote: alertRow.situation_note || "",
      createdAt: alertRow.created_at,
      updatedAt: alertRow.updated_at,
      resolvedAt: alertRow.resolved_at || null,
      cancelledAt: alertRow.cancelled_at || null,
      trail
    }
  });
});

/* ============================================================================
   GPS Location History Logs
   ============================================================================ */
router.get("/locations", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM location_logs
       WHERE user_id = ?
       ORDER BY recorded_at DESC
       LIMIT 30`
    )
    .all(req.user.uid);

  res.json({
    locations: rows.map((r) => ({
      id: r.id,
      alertId: r.alert_id,
      latitude: r.latitude,
      longitude: r.longitude,
      accuracy: r.accuracy,
      speed: r.speed,
      address: r.address,
      source: r.source,
      recordedAt: r.recorded_at
    }))
  });
});

router.post("/locations", requireAuth, (req, res) => {
  const lat = Number(req.body?.latitude);
  const lng = Number(req.body?.longitude);
  const acc = req.body?.accuracy !== undefined ? Number(req.body.accuracy) : null;
  const speed = req.body?.speed !== undefined && req.body?.speed !== null ? Number(req.body.speed) : null;
  const address = String(req.body?.address || "").trim().slice(0, 250);
  const source = String(req.body?.source || "TRACKING").slice(0, 24);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return res.status(400).json({ error: "Valid real GPS coordinates are required." });
  }

  const id = "loc-" + crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanLat = Number(lat.toFixed(6));
  const cleanLng = Number(lng.toFixed(6));

  db.prepare(
    `INSERT INTO location_logs (
      id, user_id, alert_id, latitude, longitude, accuracy, speed, address, source, recorded_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user.uid,
    cleanLat,
    cleanLng,
    Number.isFinite(acc) ? Math.round(acc) : null,
    Number.isFinite(speed) ? Number(speed.toFixed(2)) : null,
    address,
    source,
    now
  );

  res.status(201).json({
    location: {
      id,
      latitude: cleanLat,
      longitude: cleanLng,
      accuracy: Number.isFinite(acc) ? Math.round(acc) : null,
      address,
      source,
      recordedAt: now
    }
  });
});

/* ============================================================================
   Commute Check-In Timers
   ============================================================================ */
router.get("/checkins", requireAuth, (req, res) => {
  const active = db
    .prepare(
      `SELECT * FROM check_ins
       WHERE user_id = ? AND status IN ('ACTIVE', 'OVERDUE')
       ORDER BY started_at DESC
       LIMIT 1`
    )
    .get(req.user.uid);

  const history = db
    .prepare(
      `SELECT * FROM check_ins
       WHERE user_id = ?
       ORDER BY started_at DESC
       LIMIT 10`
    )
    .all(req.user.uid);

  res.json({
    activeCheckIn: active ? formatCheckIn(active) : null,
    history: history.map(formatCheckIn)
  });
});

router.post("/checkins", requireAuth, (req, res) => {
  const destination = String(req.body?.destination || "").trim().slice(0, 140) || "Solo Commute";
  const mins = Math.min(240, Math.max(1, Math.round(Number(req.body?.durationMinutes || 20))));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + mins * 60 * 1000);
  const id = "chk-" + crypto.randomUUID();

  db.exec("BEGIN");
  try {
    db.prepare(
      `UPDATE check_ins SET status = 'CANCELLED', completed_at = ?
       WHERE user_id = ? AND status IN ('ACTIVE', 'OVERDUE')`
    ).run(now.toISOString(), req.user.uid);

    db.prepare(
      `INSERT INTO check_ins (
        id, user_id, destination, duration_minutes, status, started_at, expires_at
      ) VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?)`
    ).run(id, req.user.uid, destination, mins, now.toISOString(), expiresAt.toISOString());

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return res.status(500).json({ error: "Failed to start check-in timer." });
  }

  const created = db.prepare("SELECT * FROM check_ins WHERE id = ?").get(id);
  res.status(201).json({ checkIn: formatCheckIn(created) });
});

router.patch("/checkins/:id", requireAuth, (req, res) => {
  const existing = db
    .prepare("SELECT * FROM check_ins WHERE id = ? AND user_id = ?")
    .get(req.params.id, req.user.uid);

  if (!existing) {
    return res.status(404).json({ error: "Check-in timer not found." });
  }

  const nextStatus = String(req.body?.status || "").toUpperCase();
  if (!["COMPLETED", "OVERDUE", "ESCALATED", "CANCELLED"].includes(nextStatus)) {
    return res.status(400).json({ error: "Invalid check-in status." });
  }

  const now = new Date().toISOString();
  const completedAt = nextStatus === "OVERDUE" ? null : now;
  db.prepare("UPDATE check_ins SET status = ?, completed_at = ? WHERE id = ?").run(
    nextStatus,
    completedAt,
    existing.id
  );

  const updated = db.prepare("SELECT * FROM check_ins WHERE id = ?").get(existing.id);
  res.json({ checkIn: formatCheckIn(updated) });
});

module.exports = router;
