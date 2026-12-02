const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const os = require("os");

const tempDbPath = path.join(os.tmpdir(), `wss-test-${Date.now()}.db`);
process.env.WSS_DB_PATH = tempDbPath;

const app = require("../server");

let server;
let baseUrl;

function extractCookies(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return setCookie.map((c) => c.split(";")[0]).join("; ");
}

async function req(urlPath, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers["Cookie"] = cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return { res, text, json, cookie: extractCookies(res) };
}

describe("Women Safety System Full-Stack Tests", () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    const { db } = require("../backend/db");
    db.close();
    for (const ext of ["", "-wal", "-shm"]) {
      const f = `${tempDbPath}${ext}`;
      if (fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch {
          // ignore cleanup lock on Windows
        }
      }
    }
  });

  test("GET /api/health reports SQLite connected and honest SMS gateway status", async () => {
    const { res, json } = await req("/api/health");
    assert.equal(res.status, 200);
    assert.equal(json.status, "ok");
    assert.equal(json.database, "sqlite");
    assert.equal(json.smsGatewayConfigured, false);
    assert.ok(json.registeredUsers >= 1);
  });

  test("All frontend HTML pages and JS/CSS assets are served with HTTP 200", async () => {
    const paths = [
      "/",
      "/index.html",
      "/login.html",
      "/register.html",
      "/dashboard.html",
      "/tracking.html",
      "/contacts.html",
      "/guidance.html",
      "/alarm.html",
      "/about.html",
      "/live-track.html",
      "/mobile-app.html",
      "/manifest.webmanifest",
      "/sw.js",
      "/assets/icon-192.png",
      "/assets/icon-512.png",
      "/css/style.css",
      "/js/api.js",
      "/js/auth.js",
      "/js/sos.js",
      "/js/dashboard.js",
      "/js/tracking.js",
      "/js/contacts.js",
      "/js/alarm.js",
      "/js/guidance.js",
      "/js/live-track.js"
    ];

    for (const p of paths) {
      const { res } = await req(p);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
    }
  });

  test("Demo login works and rejects invalid password", async () => {
    const bad = await req("/api/auth/login", {
      method: "POST",
      body: { email: "demo@womensafety.edu", password: "WrongPassword" }
    });
    assert.equal(bad.res.status, 401);

    const good = await req("/api/auth/login", {
      method: "POST",
      body: { email: "demo@womensafety.edu", password: "Safety@123" }
    });
    assert.equal(good.res.status, 200);
    assert.equal(good.json.user.email, "demo@womensafety.edu");
    assert.ok(good.cookie.includes("wss_session="));

    const me = await req("/api/auth/me", { cookie: good.cookie });
    assert.equal(me.res.status, 200);
    assert.equal(me.json.user.fullName, "Ananya Sharma");
  });

  test("Registration, Profile, Contacts CRUD, Check-In Timer, GPS Logs, SOS Workflow, and Logout", async () => {
    // 1. Reject invalid registration (same mobile & emergency phone)
    const invalidReg = await req("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Priya Nair",
        email: "priya@test.edu",
        mobileNumber: "9876543210",
        emergencyContactNumber: "9876543210",
        password: "Password123"
      }
    });
    assert.equal(invalidReg.res.status, 400);

    // 2. Valid registration
    const reg = await req("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Priya Nair",
        email: "priya@test.edu",
        mobileNumber: "+91 9876500001",
        emergencyContactNumber: "+91 9876500002",
        password: "Password123"
      }
    });
    assert.equal(reg.res.status, 201);
    const userCookie = reg.cookie;
    assert.ok(userCookie.includes("wss_session="));

    // 3. Duplicate email rejected
    const dupReg = await req("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Priya Duplicate",
        email: "priya@test.edu",
        mobileNumber: "+91 9876500003",
        emergencyContactNumber: "+91 9876500004",
        password: "Password123"
      }
    });
    assert.equal(dupReg.res.status, 409);

    // 4. Profile update
    const profRes = await req("/api/profile", {
      method: "PUT",
      cookie: userCookie,
      body: {
        fullName: "Priya Nair Updated",
        mobileNumber: "+91 9876500001",
        emergencyContactNumber: "+91 9876500002",
        bloodGroup: "A+",
        homeAddress: "Girls Hostel Block C",
        medicalNotes: "None"
      }
    });
    assert.equal(profRes.res.status, 200);
    assert.equal(profRes.json.user.fullName, "Priya Nair Updated");
    assert.equal(profRes.json.user.bloodGroup, "A+");

    // 5. Contacts CRUD (initial primary contact created during registration)
    const list1 = await req("/api/contacts", { cookie: userCookie });
    assert.equal(list1.res.status, 200);
    assert.equal(list1.json.contacts.length, 1);

    const addContact = await req("/api/contacts", {
      method: "POST",
      cookie: userCookie,
      body: {
        name: "Lakshmi Nair",
        phone: "+91 9988776655",
        email: "lakshmi@example.com",
        relationship: "Mother",
        isPrimary: true,
        notes: "Always reachable"
      }
    });
    assert.equal(addContact.res.status, 201);
    const contactId = addContact.json.contact.id;
    assert.equal(addContact.json.contact.isPrimary, true);

    // Duplicate phone rejected
    const dupContact = await req("/api/contacts", {
      method: "POST",
      cookie: userCookie,
      body: {
        name: "Another Name",
        phone: "+91 9988776655",
        relationship: "Sister"
      }
    });
    assert.equal(dupContact.res.status, 409);

    // Update contact
    const updContact = await req("/api/contacts/" + contactId, {
      method: "PUT",
      cookie: userCookie,
      body: {
        name: "Lakshmi Devi",
        phone: "+91 9988776655",
        email: "lakshmi@example.com",
        relationship: "Mother",
        isPrimary: true,
        notes: "Updated note"
      }
    });
    assert.equal(updContact.res.status, 200);
    assert.equal(updContact.json.contact.name, "Lakshmi Devi");

    // 6. Real GPS location logging (rejects 0,0 or invalid)
    const badLoc = await req("/api/locations", {
      method: "POST",
      cookie: userCookie,
      body: { latitude: 0, longitude: 0 }
    });
    assert.equal(badLoc.res.status, 400);

    const goodLoc = await req("/api/locations", {
      method: "POST",
      cookie: userCookie,
      body: {
        latitude: 17.385044,
        longitude: 78.486671,
        accuracy: 15,
        address: "Hyderabad Campus",
        source: "SNAPSHOT"
      }
    });
    assert.equal(goodLoc.res.status, 201);

    // 7. Commute Check-In Timer
    const chk = await req("/api/checkins", {
      method: "POST",
      cookie: userCookie,
      body: { destination: "Campus Gate to Hostel", durationMinutes: 15 }
    });
    assert.equal(chk.res.status, 201);
    const chkId = chk.json.checkIn.id;

    const chkDone = await req("/api/checkins/" + chkId, {
      method: "PATCH",
      cookie: userCookie,
      body: { status: "COMPLETED" }
    });
    assert.equal(chkDone.res.status, 200);
    assert.equal(chkDone.json.checkIn.status, "COMPLETED");

    // 8. SOS Workflow (rejects missing/fake 0,0 coords; honest SMS status; live guardian view; update location; mark safe)
    const badSos = await req("/api/sos", {
      method: "POST",
      cookie: userCookie,
      body: { latitude: 0, longitude: 0 }
    });
    assert.equal(badSos.res.status, 400);

    const sos = await req("/api/sos", {
      method: "POST",
      cookie: userCookie,
      body: {
        latitude: 17.385044,
        longitude: 78.486671,
        accuracy: 12,
        situationNote: "Need help near bus stop",
        triggerSource: "DASHBOARD"
      }
    });
    assert.equal(sos.res.status, 201);
    assert.equal(sos.json.alert.status, "ACTIVE");
    assert.equal(sos.json.alert.deliveryStatus, "DB_RECORDED_SMS_NOT_CONFIGURED");
    assert.equal(sos.json.alert.smsSentCount, 0);
    assert.ok(sos.json.alert.shareToken);

    const sosId = sos.json.alert.id;
    const shareToken = sos.json.alert.shareToken;

    // Live Guardian View works publicly via shareToken
    const live1 = await req("/api/live/" + shareToken);
    assert.equal(live1.res.status, 200);
    assert.equal(live1.json.liveAlert.personName, "Priya Nair Updated");
    assert.equal(live1.json.liveAlert.status, "ACTIVE");
    assert.equal(live1.json.liveAlert.trail.length, 1);

    // Update live SOS location
    const sosLocUpd = await req(`/api/sos/${sosId}/location`, {
      method: "PATCH",
      cookie: userCookie,
      body: { latitude: 17.3861, longitude: 78.4872, accuracy: 10 }
    });
    assert.equal(sosLocUpd.res.status, 200);

    const live2 = await req("/api/live/" + shareToken);
    assert.equal(live2.json.liveAlert.trail.length, 2);

    // Mark Safe
    const safeRes = await req(`/api/sos/${sosId}/status`, {
      method: "PATCH",
      cookie: userCookie,
      body: { status: "RESOLVED" }
    });
    assert.equal(safeRes.res.status, 200);
    assert.equal(safeRes.json.alert.status, "RESOLVED");

    // 9. Delete contact
    const delContact = await req("/api/contacts/" + contactId, {
      method: "DELETE",
      cookie: userCookie
    });
    assert.equal(delContact.res.status, 200);

    // 10. Logout invalidates session
    const out = await req("/api/auth/logout", { method: "POST", cookie: userCookie });
    assert.equal(out.res.status, 200);

    const unauth = await req("/api/contacts", { cookie: userCookie });
    assert.equal(unauth.res.status, 401);
  });
});
