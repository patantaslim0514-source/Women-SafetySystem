package com.samsthiti.womensafety;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class SafetyStore {
    private static final String PREFS_NAME = "samsthiti_prefs";
    private static final String KEY_PROFILE = "profile";
    private static final String KEY_CONTACTS = "contacts";
    private static final String KEY_ALERTS = "alerts";
    private static final String KEY_CHECKLIST = "checklist";
    private static final String KEY_AUTH_EMAIL = "auth_email";
    private static final String KEY_AUTH_PASSWORD = "auth_password";
    private static final String KEY_LOGGED_IN = "auth_logged_in";
    private static final String KEY_LANGUAGE = "app_language";

    private final SharedPreferences prefs;

    public static class Contact {
        public String id;
        public String name;
        public String phone;
        public String relation;

        public Contact(String id, String name, String phone, String relation) {
            this.id = id;
            this.name = name;
            this.phone = phone;
            this.relation = relation;
        }
    }

    public static class AlertLog {
        public String id;
        public String message;
        public String timestamp;
        public boolean active;
        public int recipientCount;

        public AlertLog(String id, String message, String timestamp, boolean active, int recipientCount) {
            this.id = id;
            this.message = message;
            this.timestamp = timestamp;
            this.active = active;
            this.recipientCount = recipientCount;
        }
    }

    public static class GuidanceItem {
        public String title;
        public String summary;
        public String[] keywords;
        public String[] steps;

        public GuidanceItem(String title, String summary, String[] keywords, String[] steps) {
            this.title = title;
            this.summary = summary;
            this.keywords = keywords;
            this.steps = steps;
        }
    }

    public static final String[][] HELPLINES = {
            {"National Emergency", "112"},
            {"Women Helpline", "181"},
            {"Women Police Helpline", "1091"},
            {"Police Control Room", "100"},
            {"Ambulance / Medical", "108"},
            {"Cyber Crime Helpline", "1930"}
    };

    public static final GuidanceItem[] GUIDANCE_ITEMS = {
            new GuidanceItem(
                    "Being Followed",
                    "Verify safely without revealing your home address.",
                    new String[]{"follow", "followed", "following", "chase", "chasing", "stalk", "stalking", "behind me", "venakala"},
                    new String[]{
                            "Do not head straight home; walk toward a well-lit public place.",
                            "Cross the street or change direction twice to confirm.",
                            "Press SOS to transmit your live GPS location to trusted contacts.",
                            "Use Fake Call or Loud Alarm to attract nearby attention."
                    }
            ),
            new GuidanceItem(
                    "Traveling Alone",
                    "Precautions for late commutes, cabs, and public transit.",
                    new String[]{"alone", "cab", "taxi", "auto", "uber", "ola", "bus", "driver", "route", "night", "travel", "wrong way"},
                    new String[]{
                            "Check vehicle plate and share your GPS location before boarding.",
                            "Sit in the rear seat behind the driver or near the aisle exit.",
                            "Keep navigation active to monitor route changes.",
                            "Press SOS immediately if the vehicle deviates unexpectedly."
                    }
            ),
            new GuidanceItem(
                    "Feeling Threatened",
                    "De-escalate quickly and move toward safety.",
                    new String[]{"help", "danger", "dangerous", "threat", "scared", "afraid", "unsafe", "attack", "harass", "grab", "panic", "emergency", "bachao", "kapadandi"},
                    new String[]{
                            "Trust your instincts and create physical distance right away.",
                            "Move near a security desk, open store, or group of people.",
                            "Schedule a Fake Call to step away naturally.",
                            "Activate the Loud Alarm and press SOS if danger escalates."
                    }
            ),
            new GuidanceItem(
                    "Unfamiliar Places",
                    "Stay oriented and keep emergency tools ready.",
                    new String[]{"lost", "unfamiliar", "unknown", "stranger", "dark", "isolated", "empty", "new place", "where am i"},
                    new String[]{
                            "Stay on main, well-lit streets rather than isolated shortcuts.",
                            "Note nearby police booths, hospitals, or 24-hour pharmacies.",
                            "Keep phone battery charged and GPS tracking active.",
                            "Share live coordinates only with authorized contacts."
                    }
            )
    };

    public static int matchGuidanceIndex(String spokenText) {
        if (spokenText == null) return 2;
        String lower = spokenText.toLowerCase(Locale.ROOT).trim();
        int bestIdx = -1;
        int bestScore = 0;

        for (int i = 0; i < GUIDANCE_ITEMS.length; i++) {
            int score = 0;
            for (String kw : GUIDANCE_ITEMS[i].keywords) {
                if (lower.contains(kw)) score++;
            }
            if (score > bestScore) {
                bestScore = score;
                bestIdx = i;
            }
        }
        return bestIdx >= 0 ? bestIdx : 2;
    }

    public static final String[][] AWARENESS_TIPS = {
            {"Safe-Travel Practices", "Share live GPS location with family or friends before solo night travel."},
            {"Self-Protection Awareness", "Maintain firm personal boundaries, use a strong voice, and keep everyday safety items accessible."},
            {"Emergency Preparedness", "Verify at least 2 trusted contacts and keep your medical notes updated."},
            {"Situational Vigilance", "Check ride details before entering cabs and stay alert in parking lots and stairwells."}
    };

    public static final String[] PREPAREDNESS_ITEMS = {
            "Profile updated with blood group and safe address",
            "Added at least 2 trusted emergency contacts",
            "Tested GPS location capture on device",
            "Reviewed step-by-step safety guidance",
            "Tested loud panic alarm and fake-call screen"
    };

    public SafetyStore(Context context) {
        this.prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public String getLanguage() {
        return prefs.getString(KEY_LANGUAGE, "en");
    }

    public void setLanguage(String lang) {
        if ("te".equals(lang) || "hi".equals(lang) || "en".equals(lang)) {
            prefs.edit().putString(KEY_LANGUAGE, lang).apply();
        }
    }

    public boolean hasAccount() {
        return !prefs.getString(KEY_AUTH_EMAIL, "").isEmpty();
    }

    public boolean isLoggedIn() {
        return prefs.getBoolean(KEY_LOGGED_IN, false);
    }

    public String registerAccount(String email, String password, String name) {
        String cleanEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            return "Please enter a valid email address.";
        }
        if (password == null || password.length() < 4) {
            return "Password must be at least 4 characters.";
        }
        prefs.edit()
                .putString(KEY_AUTH_EMAIL, cleanEmail)
                .putString(KEY_AUTH_PASSWORD, password)
                .putBoolean(KEY_LOGGED_IN, true)
                .apply();
        JSONObject p = getProfile();
        if (p.optString("name", "").isEmpty()) {
            String displayName = (name == null || name.trim().isEmpty()) ? cleanEmail.split("@")[0] : name.trim();
            saveProfile(displayName, p.optString("phone", ""), p.optString("blood", ""), p.optString("address", ""), p.optString("medical", ""));
        }
        return null;
    }

    public String loginAccount(String email, String password) {
        String cleanEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String savedEmail = prefs.getString(KEY_AUTH_EMAIL, "");
        String savedPass = prefs.getString(KEY_AUTH_PASSWORD, "");
        if (savedEmail.isEmpty()) {
            return "No account found. Please tap Create Account first.";
        }
        if (!cleanEmail.equals(savedEmail)) {
            return "Email does not match registered account.";
        }
        if (password == null || !password.equals(savedPass)) {
            return "Incorrect password.";
        }
        prefs.edit().putBoolean(KEY_LOGGED_IN, true).apply();
        return null;
    }

    public void logout() {
        prefs.edit().putBoolean(KEY_LOGGED_IN, false).apply();
    }

    public JSONObject getProfile() {
        try {
            String raw = prefs.getString(KEY_PROFILE, "{}");
            return new JSONObject(raw);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public void saveProfile(String name, String phone, String blood, String address, String medical) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("name", name);
            obj.put("phone", phone);
            obj.put("blood", blood);
            obj.put("address", address);
            obj.put("medical", medical);
            prefs.edit().putString(KEY_PROFILE, obj.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    public List<Contact> getContacts() {
        List<Contact> list = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_CONTACTS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                list.add(new Contact(
                        o.optString("id"),
                        o.optString("name"),
                        o.optString("phone"),
                        o.optString("relation", "Trusted Contact")
                ));
            }
        } catch (Exception ignored) {
        }
        return list;
    }

    public void addContact(String name, String phone, String relation) {
        List<Contact> list = getContacts();
        String id = "c_" + System.currentTimeMillis();
        list.add(new Contact(id, name, phone, relation.isEmpty() ? "Trusted Contact" : relation));
        saveContacts(list);
    }

    public void deleteContact(String id) {
        List<Contact> list = getContacts();
        List<Contact> filtered = new ArrayList<>();
        for (Contact c : list) {
            if (!c.id.equals(id)) filtered.add(c);
        }
        saveContacts(filtered);
    }

    private void saveContacts(List<Contact> list) {
        JSONArray arr = new JSONArray();
        for (Contact c : list) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", c.id);
                o.put("name", c.name);
                o.put("phone", c.phone);
                o.put("relation", c.relation);
                arr.put(o);
            } catch (Exception ignored) {
            }
        }
        prefs.edit().putString(KEY_CONTACTS, arr.toString()).apply();
    }

    public List<AlertLog> getAlerts() {
        List<AlertLog> list = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_ALERTS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                list.add(new AlertLog(
                        o.optString("id"),
                        o.optString("message"),
                        o.optString("timestamp"),
                        o.optBoolean("active", false),
                        o.optInt("recipientCount", 0)
                ));
            }
        } catch (Exception ignored) {
        }
        return list;
    }

    public AlertLog addAlert(String message, int recipientCount) {
        List<AlertLog> list = getAlerts();
        for (AlertLog item : list) {
            item.active = false;
        }
        String now = new SimpleDateFormat("hh:mm a, dd MMM", Locale.getDefault()).format(new Date());
        AlertLog created = new AlertLog("sos_" + System.currentTimeMillis(), message, now, true, recipientCount);
        list.add(0, created);
        if (list.size() > 20) {
            list = list.subList(0, 20);
        }
        saveAlerts(list);
        return created;
    }

    public void resolveActiveAlerts() {
        List<AlertLog> list = getAlerts();
        for (AlertLog item : list) {
            item.active = false;
        }
        saveAlerts(list);
    }

    private void saveAlerts(List<AlertLog> list) {
        JSONArray arr = new JSONArray();
        for (AlertLog a : list) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", a.id);
                o.put("message", a.message);
                o.put("timestamp", a.timestamp);
                o.put("active", a.active);
                o.put("recipientCount", a.recipientCount);
                arr.put(o);
            } catch (Exception ignored) {
            }
        }
        prefs.edit().putString(KEY_ALERTS, arr.toString()).apply();
    }

    public boolean isChecklistChecked(int index) {
        try {
            JSONObject obj = new JSONObject(prefs.getString(KEY_CHECKLIST, "{}"));
            return obj.optBoolean(String.valueOf(index), false);
        } catch (Exception e) {
            return false;
        }
    }

    public void setChecklistChecked(int index, boolean checked) {
        try {
            JSONObject obj = new JSONObject(prefs.getString(KEY_CHECKLIST, "{}"));
            obj.put(String.valueOf(index), checked);
            prefs.edit().putString(KEY_CHECKLIST, obj.toString()).apply();
        } catch (Exception ignored) {
        }
    }
}
