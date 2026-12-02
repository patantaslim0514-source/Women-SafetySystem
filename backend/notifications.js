const crypto = require("crypto");

function getGatewayConfig() {
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const twilioFrom = (process.env.TWILIO_PHONE_NUMBER || "").trim();
  const webhookUrl = (process.env.SOS_WEBHOOK_URL || "").trim();

  return {
    twilioConfigured: Boolean(twilioSid && twilioToken && twilioFrom),
    twilioSid,
    twilioToken,
    twilioFrom,
    webhookConfigured: Boolean(webhookUrl && /^https?:\/\//i.test(webhookUrl)),
    webhookUrl
  };
}

async function sendTwilioSms({ sid, token, from, to, body }) {
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    sid
  )}/Messages.json`;
  const authHeader = Buffer.from(`${sid}:${token}`).toString("base64");
  const form = new URLSearchParams({
    From: from,
    To: to,
    Body: body
  });

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: form.toString()
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Twilio HTTP ${response.status}`);
  }
  return data.sid || "twilio-ok";
}

async function dispatchSosNotifications({ alert, user, contacts, shareUrl }) {
  const cfg = getGatewayConfig();
  const logs = [];
  const now = new Date().toISOString();

  if (!contacts || contacts.length === 0) {
    return {
      deliveryStatus: "NO_CONTACTS",
      deliveryMessage:
        "SOS alert saved in database and live guardian link created, but no emergency contacts are registered to notify.",
      smsSentCount: 0,
      logs
    };
  }

  let smsSentCount = 0;
  let smsFailedCount = 0;

  if (cfg.twilioConfigured) {
    const smsBody = `${alert.message}\nLive Tracker: ${shareUrl}`;
    for (const contact of contacts) {
      try {
        const providerRef = await sendTwilioSms({
          sid: cfg.twilioSid,
          token: cfg.twilioToken,
          from: cfg.twilioFrom,
          to: contact.phone,
          body: smsBody
        });
        smsSentCount += 1;
        logs.push({
          id: "log-" + crypto.randomUUID(),
          alertId: alert.id,
          contactId: contact.id,
          contactName: contact.name,
          contactPhone: contact.phone,
          channel: "TWILIO_SMS",
          status: "SENT",
          providerRef,
          detail: "SMS accepted by Twilio gateway.",
          createdAt: now
        });
      } catch (err) {
        smsFailedCount += 1;
        logs.push({
          id: "log-" + crypto.randomUUID(),
          alertId: alert.id,
          contactId: contact.id,
          contactName: contact.name,
          contactPhone: contact.phone,
          channel: "TWILIO_SMS",
          status: "FAILED",
          providerRef: "",
          detail: err.message,
          createdAt: now
        });
      }
    }
  } else {
    for (const contact of contacts) {
      logs.push({
        id: "log-" + crypto.randomUUID(),
        alertId: alert.id,
        contactId: contact.id,
        contactName: contact.name,
        contactPhone: contact.phone,
        channel: "TWILIO_SMS",
        status: "SKIPPED",
        providerRef: "",
        detail: "Twilio SMS gateway credentials not configured on server.",
        createdAt: now
      });
    }
  }

  if (cfg.webhookConfigured) {
    try {
      const resp = await fetch(cfg.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "SOS_ALERT",
          alertId: alert.id,
          userName: user.fullName,
          latitude: alert.latitude,
          longitude: alert.longitude,
          mapsUrl: alert.mapsUrl,
          shareUrl,
          timestamp: alert.createdAt
        })
      });
      logs.push({
        id: "log-" + crypto.randomUUID(),
        alertId: alert.id,
        contactId: null,
        contactName: "Emergency Webhook",
        contactPhone: cfg.webhookUrl,
        channel: "WEBHOOK",
        status: resp.ok ? "SENT" : "FAILED",
        providerRef: `HTTP_${resp.status}`,
        detail: resp.ok ? "Webhook delivered." : `Webhook returned HTTP ${resp.status}.`,
        createdAt: now
      });
    } catch (err) {
      logs.push({
        id: "log-" + crypto.randomUUID(),
        alertId: alert.id,
        contactId: null,
        contactName: "Emergency Webhook",
        contactPhone: cfg.webhookUrl,
        channel: "WEBHOOK",
        status: "FAILED",
        providerRef: "",
        detail: err.message,
        createdAt: now
      });
    }
  }

  if (cfg.twilioConfigured) {
    if (smsSentCount === contacts.length) {
      return {
        deliveryStatus: "SMS_SENT",
        deliveryMessage: `Alert saved in database and automated SMS dispatched to ${smsSentCount} contact(s) via Twilio.`,
        smsSentCount,
        logs
      };
    }
    if (smsSentCount > 0) {
      return {
        deliveryStatus: "PARTIAL_SMS_SENT",
        deliveryMessage: `Alert saved in database. ${smsSentCount} SMS sent, ${smsFailedCount} failed via Twilio. Use manual fallback below for failed contacts.`,
        smsSentCount,
        logs
      };
    }
    return {
      deliveryStatus: "SMS_DISPATCH_FAILED",
      deliveryMessage:
        "Alert saved in database, but Twilio SMS delivery failed for all contacts. Use WhatsApp / Manual SMS / Call buttons immediately.",
      smsSentCount: 0,
      logs
    };
  }

  return {
    deliveryStatus: "DB_RECORDED_SMS_NOT_CONFIGURED",
    deliveryMessage:
      "Alert saved in SQLite database & Live Guardian Link generated. Automated SMS was NOT sent because Twilio gateway env vars are not configured. Use WhatsApp / Manual SMS / Call buttons below to notify your contacts.",
    smsSentCount: 0,
    logs
  };
}

module.exports = {
  getGatewayConfig,
  dispatchSosNotifications
};
