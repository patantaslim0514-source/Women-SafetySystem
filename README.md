# GPS-Based Women Safety System with SOS Alert

A full-stack personal safety web application built for a college **Community Service Project (B.Tech CSE - Artificial Intelligence)**. It combines a responsive multi-page frontend, real browser GPS tracking with Leaflet + OpenStreetMap, a Node.js + Express REST API backend, and persistent SQLite database storage.

## Key Features

1. **Authentication & User Profile Isolation**
   - Salted `scrypt` password hashing (`crypto.scryptSync` + `timingSafeEqual`) and HTTP-only session cookies (`wss_session`).
   - Full validation for registration, login, and profile updates (including Blood Group, Home/Campus Area, and Emergency Medical Notes).
2. **Dashboard Safety Command Center (`dashboard.html`)**
   - Central **SOS Emergency** trigger with confirmation modal, optional situation note, and duplicate-request cooldown guard.
   - Embedded **Live Safety Map** (Leaflet + OpenStreetMap) displaying real browser GPS coordinates and active SOS pins.
   - Persistent **Commute Safety Check-In Timer** with overdue alert & one-click SOS escalation.
   - Dynamic **Safety Readiness Score** and **Night Safety Mode** (low-glare dark theme).
3. **Live GPS Tracking & Nearby Aid (`tracking.html`)**
   - Continuous `navigator.geolocation.watchPosition()` tracking with movement polyline, accuracy circle, and street address reverse-geocoding (OpenStreetMap Nominatim).
   - **Nearby Police Stations** and **Nearby Hospitals** finder via OpenStreetMap Overpass API.
   - Save real GPS snapshots to SQLite (`location_logs`) and share your Google Maps location link.
   - Never fabricates fake GPS coordinates if location permission is denied or unavailable.
4. **Emergency Contacts Management (`contacts.html`)**
   - Full CRUD (Add, Search, Edit, Delete with styled confirmation modal) stored in SQLite.
   - Primary contact flag, optional email & notes, and instant **Call (`tel:`)** & **WhatsApp (`wa.me`)** buttons.
5. **SOS Emergency Workflow & Live Guardian Tracker (`live-track.html`)**
   - Saves timestamped SOS alerts in SQLite and generates a unique **Live Guardian Share Link** (`/live-track.html?token=...`) with auto-refreshing GPS trail.
   - Honest notification reporting: dispatches real SMS via **Twilio** when `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` are configured in `.env`; otherwise honestly reports that automated SMS is not configured and provides instant **WhatsApp**, **Manual SMS (`sms:`)**, and **Call (`tel:`)** fallbacks.
   - Supports **Cancel Accidental Alert** and **Mark Safe**.
6. **Standalone Alarm & Fake-Call Deterrent (`alarm.html`)**
   - Web Audio API loud dual-tone warning siren + visual banner (independent of SOS database logging).
   - Customizable incoming **Fake Call** simulator with ringtone and call timer.
7. **Safety Guidance & Helplines (`guidance.html`)**
   - 7 categorized safety guides with live search & category chips, plus national emergency helplines (`112`, `1091`, `181`, `100`, `1930`, `1098`).

## Tech Stack

- **Frontend:** HTML5, CSS3 (Responsive Light + Night Safety Mode), Modular ES6 JavaScript, Leaflet.js + OpenStreetMap, Font Awesome
- **Backend:** Node.js (v24+), Express.js
- **Database:** SQLite (`node:sqlite` / `data/safety_system.db`)
- **Optional SMS / Webhook:** Twilio REST API, custom `SOS_WEBHOOK_URL`

## Running the Application

1. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` if you want to configure Twilio SMS credentials:
   ```bash
   cp .env.example .env
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open in your browser:
   - **Application URL:** `http://localhost:3000`
   - **Demo Account (Pre-seeded):** `demo@womensafety.edu` / `Safety@123`

## Running Automated Tests

```bash
npm test
```
