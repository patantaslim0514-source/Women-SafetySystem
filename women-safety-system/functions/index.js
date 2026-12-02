/**
 * ============================================================================
 * Women Safety System — Secure Backend Notification Service
 * Firebase Cloud Functions + Twilio SMS API
 * ============================================================================
 * Credentials are stored in Firebase Secret Manager (never in frontend JS):
 *   firebase functions:secrets:set TWILIO_ACCOUNT_SID
 *   firebase functions:secrets:set TWILIO_AUTH_TOKEN
 *   firebase functions:secrets:set TWILIO_PHONE_NUMBER
 */

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const twilio = require("twilio");

admin.initializeApp();

const TWILIO_ACCOUNT_SID = defineSecret("TWILIO_ACCOUNT_SID");
const TWILIO_AUTH_TOKEN = defineSecret("TWILIO_AUTH_TOKEN");
const TWILIO_PHONE_NUMBER = defineSecret("TWILIO_PHONE_NUMBER");

exports.sendSosNotification = onRequest(
  {
    cors: true,
    secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER]
  },
  async (req, res) => {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method Not Allowed" });
    }

    try {
      const authHeader = req.headers.authorization || "";
      if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing Firebase ID token." });
      }

      const idToken = authHeader.split("Bearer ")[1];
      const decoded = await admin.auth().verifyIdToken(idToken);
      const uid = decoded.uid;

      const { alertId, message, mapsUrl } = req.body || {};
      if (!alertId || !message || !mapsUrl) {
        return res.status(400).json({ error: "Missing alertId, message, or mapsUrl." });
      }

      // Fetch trusted contacts directly from the authenticated user's Firestore collection
      const contactsSnap = await admin
        .firestore()
        .collection("users")
        .doc(uid)
        .collection("contacts")
        .get();

      if (contactsSnap.empty) {
        return res.status(400).json({ error: "No emergency contacts registered for this user." });
      }

      const client = twilio(TWILIO_ACCOUNT_SID.value(), TWILIO_AUTH_TOKEN.value());
      const fromNumber = TWILIO_PHONE_NUMBER.value();

      const results = [];
      for (const docSnap of contactsSnap.docs) {
        const contact = docSnap.data();
        if (!contact.phone) continue;

        const sms = await client.messages.create({
          body: message,
          from: fromNumber,
          to: contact.phone
        });
        results.push({ contactId: docSnap.id, sid: sms.sid });
      }

      await admin
        .firestore()
        .collection("users")
        .doc(uid)
        .collection("sosAlerts")
        .doc(alertId)
        .set(
          {
            deliveryStatus: "SENT",
            sentCount: results.length,
            dispatchedAt: admin.firestore.FieldValue.serverTimestamp()
          },
          { merge: true }
        );

      return res.status(200).json({
        success: true,
        sentCount: results.length
      });
    } catch (err) {
      console.error("SOS backend dispatch error:", err);
      return res.status(500).json({
        error: "Failed to dispatch emergency SMS notifications."
      });
    }
  }
);
