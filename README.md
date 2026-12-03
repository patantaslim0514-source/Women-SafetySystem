# Samsthiti — GPS-Based Women Safety System with SOS Alert

A full-stack web application built for personal security and emergency response, combining **real-time GPS tracking**, **one-touch SOS alerts**, **trusted contact notifications**, **situation-based safety guidance**, **women safety awareness**, and **alarm/fake-call support** in a single unified platform.

---

## Abstract

Personal safety while traveling alone, at night, or in unfamiliar places requires both immediate technological assistance and clear, actionable guidance. **Samsthiti** provides a one-touch SOS emergency button to transmit live GPS coordinates and a private real-time tracking link to trusted contacts, alongside step-by-step safety instructions, preparedness tips, a loud panic alarm, and a configurable fake-call simulator.

## Core Problem & Solution

- **Problem**: In dangerous situations, individuals often cannot quickly communicate their exact location or decide the safest immediate action. Existing solutions frequently separate tracking/alerts from practical situation-based guidance.
- **Solution**: An integrated web platform uniting:
  1. Real-time GPS tracking & shareable live location link
  2. One-touch SOS emergency alert with contact dispatch & direct SMS/WhatsApp/call shortcuts
  3. Situation-based step-by-step safety guidance
  4. Women safety awareness tips & readiness checklist
  5. Optional loud panic siren & fake-call utility

---

## System Modules

1. **User Registration & Profile** (`PUT /api/profile`)
   - Register name, phone number, blood group, medical notes, safe address, and optional SOS countdown delay.
2. **GPS Tracking Module** (`POST /api/location`, `POST /api/location/status`, `GET /api/track`)
   - Captures real-time browser GPS coordinates (`navigator.geolocation`), displays an interactive coordinate trail canvas, supports simulated GPS movement for desktop testing, and generates a shareable live tracking URL (`/track.html?token=...`).
3. **SOS Emergency Module** (`POST /api/sos`, `POST /api/sos/:id/resolve`)
   - Prominent one-touch SOS button that records live coordinates, logs alerts for selected trusted contacts, displays an active SOS banner with SMS/WhatsApp/Call links, and allows marking the situation safe.
4. **Emergency Contact Module** (`GET/POST/PUT/DELETE /api/contacts`)
   - Manage trusted family members and friends (primary flag, SOS notification toggle) alongside 24x7 emergency helpline numbers.
5. **Safety Guidance Module** (`GET /api/resources`)
   - Step-by-step action instructions for high-stress situations: *Being Followed*, *Traveling Alone*, *Feeling Threatened*, and *Unfamiliar Places*.
6. **Women Safety Awareness Module** (`GET /api/resources`, `PUT /api/checklist`)
   - Safe-travel practices, self-protection awareness tips, and an interactive Emergency Preparedness Checklist with a live readiness percentage.
7. **Alarm & Alert Module**
   - Web Audio API loud panic siren (with optional visual strobe alert) and a configurable Fake Incoming Call screen with ringtone and call timer.

---

## Project Structure

```text
├── server.js              # Node.js HTTP & REST API server + static file server
├── package.json           # Project scripts and metadata
├── src/
│   ├── safetyData.js      # Helplines, situation guidance, awareness tips, checklist
│   └── storage.js         # JSON file persistence & domain logic
├── public/
│   ├── index.html         # Android-styled mobile app & PWA UI (with wide-view toggle)
│   ├── manifest.webmanifest # Installable Android PWA manifest
│   ├── sw.js              # Service worker for offline shell support
│   ├── track.html         # Live location & SOS view for emergency contacts
│   ├── css/styles.css     # Responsive Android mobile frame & desktop styling
│   └── js/
│       ├── app.js         # Main frontend controller
│       ├── audio.js       # Web Audio API siren & ringtone synthesizer
│       ├── map.js         # Live GPS radar & trail canvas renderer
│       └── track.js       # Live tracker polling view
├── android-app/           # Native Android Studio project + Samsthiti-debug.apk
│   ├── app/               # Java Activities, layouts, drawables, manifest
│   ├── build-apk.ps1      # Standalone APK build script using Android SDK tools
│   └── Samsthiti-debug.apk
└── tests/
    └── api.test.js        # Automated API & persistence tests
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+ (tested with Node.js v24) — zero external npm packages required.

### Run the Application

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

### Run Automated Tests

```bash
npm test
```
