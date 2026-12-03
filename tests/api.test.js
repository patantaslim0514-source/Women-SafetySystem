'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAppServer } = require('../server');

async function startTestServer() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'samsthiti-test-'));
  const dbPath = path.join(tempDir, 'db.json');
  const { server } = createAppServer({ dbPath });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  };
}

test('GET /api/health and /api/state return valid initial structure', async () => {
  const ctx = await startTestServer();
  try {
    const healthRes = await fetch(`${ctx.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    const stateRes = await fetch(`${ctx.baseUrl}/api/state`);
    assert.equal(stateRes.status, 200);
    const state = await stateRes.json();
    assert.ok(state.tracking.shareToken);
    assert.ok(Array.isArray(state.contacts));
    assert.ok(Array.isArray(state.resources.guidance));
    assert.ok(state.resources.guidance.length >= 4);
    assert.ok(Array.isArray(state.resources.guidance[0].keywords));
    assert.ok(state.resources.guidance[0].keywords.length > 0);
    assert.ok(Array.isArray(state.resources.helplines));
  } finally {
    await ctx.close();
  }
});

test('Profile registration and validation work properly', async () => {
  const ctx = await startTestServer();
  try {
    const badRes = await fetch(`${ctx.baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', phone: '123' })
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${ctx.baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        phone: '+91 9000012345',
        bloodGroup: 'O+',
        sosDelaySeconds: 3
      })
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.profile.name, 'Test User');
    assert.equal(data.profile.sosDelaySeconds, 3);
  } finally {
    await ctx.close();
  }
});

test('Emergency contacts CRUD and SOS trigger/resolve flow', async () => {
  const ctx = await startTestServer();
  try {
    // Create contact
    const createRes = await fetch(`${ctx.baseUrl}/api/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Emergency Guardian',
        phone: '+91 9876543210',
        relation: 'Parent',
        isPrimary: true
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const contactId = created.contact.id;

    // Update contact
    const updateRes = await fetch(`${ctx.baseUrl}/api/contacts/${contactId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relation: 'Mother' })
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.contact.relation, 'Mother');

    // Update GPS location
    const locRes = await fetch(`${ctx.baseUrl}/api/location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: 17.385, lng: 78.4867, accuracy: 12, source: 'gps', isActive: true })
    });
    assert.equal(locRes.status, 200);
    const locData = await locRes.json();
    assert.equal(locData.tracking.currentLocation.lat, 17.385);
    assert.equal(locData.tracking.isActive, true);

    // Trigger SOS
    const sosRes = await fetch(`${ctx.baseUrl}/api/sos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Need immediate assistance' })
    });
    assert.equal(sosRes.status, 201);
    const sosData = await sosRes.json();
    assert.equal(sosData.alert.status, 'active');
    assert.equal(sosData.alert.recipients.length, 1);
    assert.equal(sosData.alert.recipients[0].name, 'Emergency Guardian');
    assert.equal(sosData.alert.location.lat, 17.385);

    // Verify public share tracker view
    const trackRes = await fetch(`${ctx.baseUrl}/api/track?token=${locData.tracking.shareToken}`);
    assert.equal(trackRes.status, 200);
    const trackData = await trackRes.json();
    assert.equal(trackData.activeAlert.id, sosData.alert.id);
    assert.equal(trackData.currentLocation.lng, 78.4867);

    // Resolve SOS
    const resolveRes = await fetch(`${ctx.baseUrl}/api/sos/${sosData.alert.id}/resolve`, {
      method: 'POST'
    });
    assert.equal(resolveRes.status, 200);
    const resolved = await resolveRes.json();
    assert.equal(resolved.alert.status, 'resolved');

    // Delete contact
    const delRes = await fetch(`${ctx.baseUrl}/api/contacts/${contactId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
  } finally {
    await ctx.close();
  }
});

test('Checklist toggle and static files serve cleanly', async () => {
  const ctx = await startTestServer();
  try {
    const checkRes = await fetch(`${ctx.baseUrl}/api/checklist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'prep-1', checked: true })
    });
    assert.equal(checkRes.status, 200);
    const checkData = await checkRes.json();
    assert.equal(checkData.checklist['prep-1'], true);

    const htmlRes = await fetch(`${ctx.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Samsthiti/);

    const trackHtmlRes = await fetch(`${ctx.baseUrl}/track.html`);
    assert.equal(trackHtmlRes.status, 200);
  } finally {
    await ctx.close();
  }
});

test('Auth register, login, language switch, and logout flow', async () => {
  const ctx = await startTestServer();
  try {
    const regRes = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'user@example.com',
        password: 'secret123',
        name: 'Demo User',
        language: 'te'
      })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.auth.loggedIn, true);
    assert.equal(regData.auth.language, 'te');

    const logoutRes = await fetch(`${ctx.baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    const logoutData = await logoutRes.json();
    assert.equal(logoutData.auth.loggedIn, false);

    const badLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'secret123', language: 'hi' })
    });
    assert.equal(okLogin.status, 200);
    const okData = await okLogin.json();
    assert.equal(okData.auth.loggedIn, true);
    assert.equal(okData.auth.language, 'hi');

    const langRes = await fetch(`${ctx.baseUrl}/api/auth/language`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'te' })
    });
    assert.equal(langRes.status, 200);
    const langData = await langRes.json();
    assert.equal(langData.language, 'te');
  } finally {
    await ctx.close();
  }
});
