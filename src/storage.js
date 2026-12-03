'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SUPPORTED_LANGUAGES = ['en', 'te', 'hi'];

function hashPassword(password, salt = crypto.randomBytes(8).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(String(password), salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function createDefaultState() {
  const shareToken = crypto.randomBytes(6).toString('hex');
  return {
    auth: {
      accounts: [],
      currentUser: null,
      language: 'en'
    },
    profile: {
      name: '',
      phone: '',
      bloodGroup: '',
      medicalNotes: '',
      safeAddress: '',
      sosDelaySeconds: 0,
      registeredAt: null
    },
    contacts: [],
    tracking: {
      isActive: false,
      shareToken,
      currentLocation: null,
      history: []
    },
    alerts: [],
    checklist: {}
  };
}

class SafetyStore {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.ensureDirectory();
    this.state = this.load();
  }

  ensureDirectory() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        const defaults = createDefaultState();
        return {
          ...defaults,
          ...parsed,
          auth: {
            ...defaults.auth,
            ...(parsed.auth || {}),
            accounts: Array.isArray(parsed.auth?.accounts) ? parsed.auth.accounts : [],
            language: SUPPORTED_LANGUAGES.includes(parsed.auth?.language) ? parsed.auth.language : 'en'
          },
          profile: { ...defaults.profile, ...(parsed.profile || {}) },
          tracking: {
            ...defaults.tracking,
            ...(parsed.tracking || {}),
            history: Array.isArray(parsed.tracking?.history) ? parsed.tracking.history : []
          },
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
          checklist: parsed.checklist && typeof parsed.checklist === 'object' ? parsed.checklist : {}
        };
      }
    } catch (_err) {
      // Fall back to fresh default state if file is unreadable/corrupted
    }
    const fresh = createDefaultState();
    this.save(fresh);
    return fresh;
  }

  save(stateToSave = this.state) {
    this.ensureDirectory();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(stateToSave, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  getPublicState() {
    return {
      auth: {
        loggedIn: Boolean(this.state.auth?.currentUser),
        user: this.state.auth?.currentUser || null,
        language: this.state.auth?.language || 'en',
        hasAccounts: (this.state.auth?.accounts?.length || 0) > 0
      },
      profile: this.state.profile,
      contacts: this.state.contacts,
      tracking: this.state.tracking,
      alerts: this.state.alerts,
      checklist: this.state.checklist
    };
  }

  setLanguage(lang) {
    const code = String(lang ?? '').trim().toLowerCase();
    if (!SUPPORTED_LANGUAGES.includes(code)) {
      return { error: 'Unsupported language. Choose en, te, or hi.' };
    }
    this.state.auth.language = code;
    this.save();
    return { data: { language: code } };
  }

  registerAccount(payload) {
    const email = String(payload.email ?? '').trim().toLowerCase();
    const password = String(payload.password ?? '');
    const name = String(payload.name ?? '').trim();
    const phone = String(payload.phone ?? '').trim();
    const lang = String(payload.language ?? this.state.auth.language ?? 'en').trim().toLowerCase();

    if (!email || !email.includes('@') || !email.includes('.')) {
      return { error: 'Please enter a valid email address.' };
    }
    if (password.length < 4) {
      return { error: 'Password must be at least 4 characters.' };
    }
    if (this.state.auth.accounts.some((a) => a.email === email)) {
      return { error: 'An account with this email already exists. Please login.' };
    }

    const displayName = name || email.split('@')[0];
    const account = {
      id: `usr_${crypto.randomBytes(4).toString('hex')}`,
      email,
      passwordHash: hashPassword(password),
      name: displayName,
      phone,
      createdAt: new Date().toISOString()
    };

    this.state.auth.accounts.push(account);
    this.state.auth.currentUser = { id: account.id, email: account.email, name: account.name };
    if (SUPPORTED_LANGUAGES.includes(lang)) {
      this.state.auth.language = lang;
    }
    if (!this.state.profile.name) {
      this.state.profile.name = displayName;
    }
    if (phone && !this.state.profile.phone) {
      this.state.profile.phone = phone;
    }

    this.save();
    return {
      data: {
        loggedIn: true,
        user: this.state.auth.currentUser,
        language: this.state.auth.language,
        hasAccounts: true
      }
    };
  }

  loginAccount(payload) {
    const email = String(payload.email ?? '').trim().toLowerCase();
    const password = String(payload.password ?? '');
    const lang = String(payload.language ?? this.state.auth.language ?? 'en').trim().toLowerCase();

    if (!email || !email.includes('@')) {
      return { error: 'Please enter a valid email address.', status: 400 };
    }
    if (!password) {
      return { error: 'Please enter your password.', status: 400 };
    }

    const account = this.state.auth.accounts.find((a) => a.email === email);
    if (!account) {
      return { error: 'Account not found. Please register first.', status: 401 };
    }
    if (!verifyPassword(password, account.passwordHash)) {
      return { error: 'Incorrect password.', status: 401 };
    }

    this.state.auth.currentUser = { id: account.id, email: account.email, name: account.name };
    if (SUPPORTED_LANGUAGES.includes(lang)) {
      this.state.auth.language = lang;
    }
    this.save();
    return {
      data: {
        loggedIn: true,
        user: this.state.auth.currentUser,
        language: this.state.auth.language,
        hasAccounts: true
      }
    };
  }

  logoutAccount() {
    this.state.auth.currentUser = null;
    this.save();
    return {
      data: {
        loggedIn: false,
        user: null,
        language: this.state.auth.language,
        hasAccounts: this.state.auth.accounts.length > 0
      }
    };
  }

  updateProfile(payload) {
    const name = String(payload.name ?? '').trim();
    const phone = String(payload.phone ?? '').trim();
    if (!name) {
      return { error: 'Full name is required.' };
    }
    if (!phone || phone.length < 7) {
      return { error: 'A valid phone number is required.' };
    }

    const delay = Number(payload.sosDelaySeconds);
    const sosDelaySeconds = Number.isFinite(delay) && delay >= 0 && delay <= 10 ? Math.round(delay) : 0;

    this.state.profile = {
      name,
      phone,
      bloodGroup: String(payload.bloodGroup ?? '').trim().slice(0, 12),
      medicalNotes: String(payload.medicalNotes ?? '').trim().slice(0, 240),
      safeAddress: String(payload.safeAddress ?? '').trim().slice(0, 240),
      sosDelaySeconds,
      registeredAt: this.state.profile.registeredAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.save();
    return { data: this.state.profile };
  }

  addContact(payload) {
    const name = String(payload.name ?? '').trim();
    const phone = String(payload.phone ?? '').trim();
    const relation = String(payload.relation ?? 'Trusted Contact').trim();
    const email = String(payload.email ?? '').trim();
    const isPrimary = Boolean(payload.isPrimary);

    if (!name) {
      return { error: 'Contact name is required.' };
    }
    if (!phone || phone.length < 5) {
      return { error: 'A valid contact phone number is required.' };
    }

    const contact = {
      id: `cnt_${crypto.randomBytes(4).toString('hex')}`,
      name,
      phone,
      relation: relation || 'Trusted Contact',
      email,
      isPrimary,
      notifyOnSos: payload.notifyOnSos !== false,
      createdAt: new Date().toISOString()
    };

    this.state.contacts.push(contact);
    this.save();
    return { data: contact };
  }

  updateContact(id, payload) {
    const index = this.state.contacts.findIndex((c) => c.id === id);
    if (index === -1) {
      return { error: 'Contact not found.', status: 404 };
    }

    const existing = this.state.contacts[index];
    const name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
    const phone = payload.phone !== undefined ? String(payload.phone).trim() : existing.phone;
    if (!name || !phone || phone.length < 5) {
      return { error: 'Valid name and phone number are required.', status: 400 };
    }

    const updated = {
      ...existing,
      name,
      phone,
      relation: payload.relation !== undefined ? String(payload.relation).trim() : existing.relation,
      email: payload.email !== undefined ? String(payload.email).trim() : existing.email,
      isPrimary: payload.isPrimary !== undefined ? Boolean(payload.isPrimary) : existing.isPrimary,
      notifyOnSos: payload.notifyOnSos !== undefined ? Boolean(payload.notifyOnSos) : existing.notifyOnSos,
      updatedAt: new Date().toISOString()
    };

    this.state.contacts[index] = updated;
    this.save();
    return { data: updated };
  }

  deleteContact(id) {
    const before = this.state.contacts.length;
    this.state.contacts = this.state.contacts.filter((c) => c.id !== id);
    if (this.state.contacts.length === before) {
      return { error: 'Contact not found.', status: 404 };
    }
    this.save();
    return { data: { deletedId: id } };
  }

  updateLocation(payload) {
    const lat = Number(payload.lat);
    const lng = Number(payload.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return { error: 'Invalid latitude.' };
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { error: 'Invalid longitude.' };
    }

    const entry = {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      accuracy: Number.isFinite(Number(payload.accuracy)) ? Math.round(Number(payload.accuracy)) : null,
      source: payload.source === 'simulated' ? 'simulated' : 'gps',
      timestamp: new Date().toISOString()
    };

    if (payload.isActive !== undefined) {
      this.state.tracking.isActive = Boolean(payload.isActive);
    }
    this.state.tracking.currentLocation = entry;
    this.state.tracking.history.unshift(entry);
    if (this.state.tracking.history.length > 50) {
      this.state.tracking.history = this.state.tracking.history.slice(0, 50);
    }

    this.save();
    return { data: this.state.tracking };
  }

  setTrackingStatus(isActive) {
    this.state.tracking.isActive = Boolean(isActive);
    this.save();
    return { data: this.state.tracking };
  }

  regenerateShareToken() {
    this.state.tracking.shareToken = crypto.randomBytes(6).toString('hex');
    this.save();
    return { data: this.state.tracking };
  }

  triggerSos(payload = {}) {
    const location = payload.location && Number.isFinite(Number(payload.location.lat)) && Number.isFinite(Number(payload.location.lng))
      ? {
          lat: Number(Number(payload.location.lat).toFixed(6)),
          lng: Number(Number(payload.location.lng).toFixed(6)),
          accuracy: Number.isFinite(Number(payload.location.accuracy)) ? Math.round(Number(payload.location.accuracy)) : null,
          source: payload.location.source === 'simulated' ? 'simulated' : 'gps'
        }
      : this.state.tracking.currentLocation;

    if (location) {
      this.state.tracking.currentLocation = {
        ...location,
        timestamp: new Date().toISOString()
      };
      this.state.tracking.isActive = true;
    }

    const selectedIds = Array.isArray(payload.contactIds) ? payload.contactIds : null;
    const recipients = this.state.contacts
      .filter((c) => (selectedIds ? selectedIds.includes(c.id) : c.notifyOnSos !== false))
      .map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        relation: c.relation,
        status: 'dispatched',
        dispatchedAt: new Date().toISOString()
      }));

    const mapsUrl = location ? `https://maps.google.com/?q=${location.lat},${location.lng}` : null;
    const sharePath = `/track.html?token=${this.state.tracking.shareToken}`;
    const senderName = this.state.profile.name || 'User';
    const customMsg = String(payload.message ?? '').trim();
    const alertText = customMsg || `EMERGENCY SOS from ${senderName}! I need immediate help.${location ? ` Location: ${location.lat}, ${location.lng} (${mapsUrl})` : ' GPS location pending.'}`;

    const alertRecord = {
      id: `sos_${crypto.randomBytes(4).toString('hex')}`,
      status: 'active',
      triggeredAt: new Date().toISOString(),
      resolvedAt: null,
      senderName,
      message: alertText,
      location,
      mapsUrl,
      sharePath,
      recipients
    };

    this.state.alerts.unshift(alertRecord);
    if (this.state.alerts.length > 30) {
      this.state.alerts = this.state.alerts.slice(0, 30);
    }

    this.save();
    return { data: alertRecord };
  }

  resolveSos(id) {
    const alert = this.state.alerts.find((a) => a.id === id);
    if (!alert) {
      return { error: 'SOS alert not found.', status: 404 };
    }
    alert.status = 'resolved';
    alert.resolvedAt = new Date().toISOString();
    this.save();
    return { data: alert };
  }

  toggleChecklistItem(id, checked) {
    if (!id) {
      return { error: 'Checklist item id is required.' };
    }
    this.state.checklist[id] = Boolean(checked);
    this.save();
    return { data: this.state.checklist };
  }

  getShareSessionView(token) {
    if (!token || token !== this.state.tracking.shareToken) {
      return { error: 'Invalid or expired live tracking token.', status: 404 };
    }
    const activeAlert = this.state.alerts.find((a) => a.status === 'active') || null;
    return {
      data: {
        userName: this.state.profile.name || 'Samsthiti User',
        bloodGroup: this.state.profile.bloodGroup || '',
        medicalNotes: this.state.profile.medicalNotes || '',
        isActive: this.state.tracking.isActive,
        currentLocation: this.state.tracking.currentLocation,
        history: this.state.tracking.history.slice(0, 20),
        activeAlert,
        latestAlert: this.state.alerts[0] || null,
        updatedAt: new Date().toISOString()
      }
    };
  }
}

module.exports = {
  SafetyStore,
  createDefaultState
};
