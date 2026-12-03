'use strict';

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { URL } = require('node:url');
const { SafetyStore } = require('./src/storage');
const {
  EMERGENCY_HELPLINES,
  SAFETY_GUIDANCE,
  AWARENESS_TIPS,
  PREPAREDNESS_CHECKLIST
} = require('./src/safetyData');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined) {
      if (typeof req.body === 'object' && req.body !== null) {
        resolve(req.body);
        return;
      }
      try {
        resolve(JSON.parse(String(req.body)));
      } catch (_err) {
        reject(new Error('Invalid JSON payload'));
      }
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function createRequestHandler(options = {}) {
  const defaultDbPath = process.env.VERCEL
    ? path.join(os.tmpdir(), 'samsthiti-data', 'db.json')
    : path.join(__dirname, 'data', 'db.json');
  const dbPath = options.dbPath || defaultDbPath;
  const publicDir = options.publicDir || path.join(__dirname, 'public');
  const store = new SafetyStore(dbPath);

  const handler = async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();

    try {
      // API Routes
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { ok: true, timestamp: new Date().toISOString() });
      }

      if (pathname === '/api/state' && method === 'GET') {
        return sendJson(res, 200, {
          ...store.getPublicState(),
          resources: {
            helplines: EMERGENCY_HELPLINES,
            guidance: SAFETY_GUIDANCE,
            awarenessTips: AWARENESS_TIPS,
            preparednessChecklist: PREPAREDNESS_CHECKLIST
          }
        });
      }

      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.registerAccount(body);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 201, { auth: result.data, profile: store.state.profile });
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.loginAccount(body);
        if (result.error) return sendJson(res, result.status || 401, { error: result.error });
        return sendJson(res, 200, { auth: result.data, profile: store.state.profile });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const result = store.logoutAccount();
        return sendJson(res, 200, { auth: result.data });
      }

      if (pathname === '/api/auth/language' && method === 'PUT') {
        const body = await readJsonBody(req);
        const result = store.setLanguage(body.language);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 200, result.data);
      }

      if (pathname === '/api/profile' && method === 'PUT') {
        const body = await readJsonBody(req);
        const result = store.updateProfile(body);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 200, { profile: result.data });
      }

      if (pathname === '/api/contacts' && method === 'GET') {
        return sendJson(res, 200, { contacts: store.state.contacts });
      }

      if (pathname === '/api/contacts' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.addContact(body);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 201, { contact: result.data });
      }

      if (pathname.startsWith('/api/contacts/')) {
        const contactId = decodeURIComponent(pathname.slice('/api/contacts/'.length));
        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const result = store.updateContact(contactId, body);
          if (result.error) return sendJson(res, result.status || 400, { error: result.error });
          return sendJson(res, 200, { contact: result.data });
        }
        if (method === 'DELETE') {
          const result = store.deleteContact(contactId);
          if (result.error) return sendJson(res, result.status || 404, { error: result.error });
          return sendJson(res, 200, result.data);
        }
      }

      if (pathname === '/api/location' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.updateLocation(body);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 200, { tracking: result.data });
      }

      if (pathname === '/api/location/status' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.setTrackingStatus(body.isActive);
        return sendJson(res, 200, { tracking: result.data });
      }

      if (pathname === '/api/location/token' && method === 'POST') {
        const result = store.regenerateShareToken();
        return sendJson(res, 200, { tracking: result.data });
      }

      if (pathname === '/api/track' && method === 'GET') {
        const token = parsedUrl.searchParams.get('token');
        const result = store.getShareSessionView(token);
        if (result.error) return sendJson(res, result.status || 404, { error: result.error });
        return sendJson(res, 200, result.data);
      }

      if (pathname === '/api/sos' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.triggerSos(body);
        return sendJson(res, 201, { alert: result.data });
      }

      if (pathname.startsWith('/api/sos/') && pathname.endsWith('/resolve') && method === 'POST') {
        const alertId = decodeURIComponent(
          pathname.slice('/api/sos/'.length, pathname.length - '/resolve'.length)
        );
        const result = store.resolveSos(alertId);
        if (result.error) return sendJson(res, result.status || 404, { error: result.error });
        return sendJson(res, 200, { alert: result.data });
      }

      if (pathname === '/api/checklist' && method === 'PUT') {
        const body = await readJsonBody(req);
        const result = store.toggleChecklistItem(body.id, body.checked);
        if (result.error) return sendJson(res, 400, { error: result.error });
        return sendJson(res, 200, { checklist: result.data });
      }

      if (pathname === '/api/resources' && method === 'GET') {
        return sendJson(res, 200, {
          helplines: EMERGENCY_HELPLINES,
          guidance: SAFETY_GUIDANCE,
          awarenessTips: AWARENESS_TIPS,
          preparednessChecklist: PREPAREDNESS_CHECKLIST
        });
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'API endpoint not found.' });
      }

      // Static file serving
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Method Not Allowed');
      }

      const requestedPath = pathname === '/' ? '/index.html' : pathname;
      const safeRelative = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.join(publicDir, safeRelative);

      if (!fullPath.startsWith(publicDir)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Forbidden');
      }

      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }

      const ext = path.extname(fullPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = fs.readFileSync(fullPath);
      res.writeHead(200, { 'Content-Type': contentType });
      return res.end(method === 'HEAD' ? undefined : content);
    } catch (err) {
      const status = err.message === 'Invalid JSON payload' ? 400 : 500;
      return sendJson(res, status, { error: err.message || 'Internal Server Error' });
    }
  };

  return { handler, store };
}

function createAppServer(options = {}) {
  const { handler, store } = createRequestHandler(options);
  const server = http.createServer(handler);
  return { server, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { server } = createAppServer();
  server.listen(port, () => {
    console.log(`GPS-Based Women Safety System running at http://localhost:${port}`);
  });
}

module.exports = { createAppServer, createRequestHandler };
