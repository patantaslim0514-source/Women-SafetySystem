/**
 * ============================================================================
 * Women Safety System — Backend REST API Client
 * ============================================================================
 * Communicates with the Node.js + Express + SQLite backend over /api/*.
 * Session authentication uses secure HTTP-only cookies (credentials: "include").
 */

async function apiRequest(path, options = {}) {
  const config = {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  };

  if (config.body && typeof config.body !== "string") {
    config.body = JSON.stringify(config.body);
  }

  const response = await fetch(`/api${path}`, config);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = data.code || "";
    throw err;
  }

  return data;
}

export const SafetyAPI = {
  async getHealth() {
    return apiRequest("/health", { method: "GET" });
  },

  async getCurrentUser() {
    const data = await apiRequest("/auth/me", { method: "GET" });
    return data.user || null;
  },

  async registerUser(payload) {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: payload
    });
    window.dispatchEvent(new CustomEvent("wss-auth-change", { detail: data.user }));
    return data.user;
  },

  async loginUser(email, password) {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: { email, password }
    });
    window.dispatchEvent(new CustomEvent("wss-auth-change", { detail: data.user }));
    return data.user;
  },

  async logoutUser() {
    await apiRequest("/auth/logout", { method: "POST" });
    window.dispatchEvent(new CustomEvent("wss-auth-change", { detail: null }));
  },

  async updateProfile(updates) {
    const data = await apiRequest("/profile", {
      method: "PUT",
      body: updates
    });
    window.dispatchEvent(new CustomEvent("wss-auth-change", { detail: data.user }));
    return data.user;
  },

  async getContacts() {
    const data = await apiRequest("/contacts", { method: "GET" });
    return data.contacts || [];
  },

  async addContact(payload) {
    const data = await apiRequest("/contacts", {
      method: "POST",
      body: payload
    });
    return data.contact;
  },

  async updateContact(id, payload) {
    const data = await apiRequest(`/contacts/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: payload
    });
    return data.contact;
  },

  async deleteContact(id) {
    return apiRequest(`/contacts/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  async getSosAlerts() {
    const data = await apiRequest("/sos", { method: "GET" });
    return data.alerts || [];
  },

  async createSosAlert(payload) {
    return apiRequest("/sos", {
      method: "POST",
      body: payload
    });
  },

  async updateSosLocation(alertId, payload) {
    const data = await apiRequest(`/sos/${encodeURIComponent(alertId)}/location`, {
      method: "PATCH",
      body: payload
    });
    return data.alert;
  },

  async updateSosStatus(alertId, status) {
    const data = await apiRequest(`/sos/${encodeURIComponent(alertId)}/status`, {
      method: "PATCH",
      body: { status }
    });
    return data.alert;
  },

  async getLiveAlertByToken(shareToken) {
    const data = await apiRequest(`/live/${encodeURIComponent(shareToken)}`, {
      method: "GET"
    });
    return data.liveAlert;
  },

  async getLocations() {
    const data = await apiRequest("/locations", { method: "GET" });
    return data.locations || [];
  },

  async logLocation(payload) {
    const data = await apiRequest("/locations", {
      method: "POST",
      body: payload
    });
    return data.location;
  },

  async getCheckIns() {
    return apiRequest("/checkins", { method: "GET" });
  },

  async startCheckIn(payload) {
    const data = await apiRequest("/checkins", {
      method: "POST",
      body: payload
    });
    return data.checkIn;
  },

  async updateCheckInStatus(id, status) {
    const data = await apiRequest(`/checkins/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { status }
    });
    return data.checkIn;
  }
};
