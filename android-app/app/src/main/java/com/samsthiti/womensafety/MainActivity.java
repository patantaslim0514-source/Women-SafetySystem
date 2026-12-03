package com.samsthiti.womensafety;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.telephony.SmsManager;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity implements LocationListener {
    private static final int REQ_PERMISSIONS = 101;
    private static final int REQ_SPEECH_INPUT = 102;
    private static final int REQ_AUDIO_PERM = 103;

    private SafetyStore store;
    private final SirenPlayer sirenPlayer = new SirenPlayer();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextToSpeech textToSpeech;
    private boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;

    private LocationManager locationManager;
    private Location lastLocation;
    private boolean gpsTrackingActive = false;
    private int selectedGuidanceIndex = 0;

    private LinearLayout tabSos, tabGps, tabContacts, tabGuidance, tabAwareness, tabAlarm, tabProfile;
    private View loginContainer, mainAppShell;
    private Button navSos, navGps, navContacts, navGuidance, navAwareness, navAlarm;
    private TextView tvHeaderStatus, tvSosContactsSummary, tvGpsCoordinates, tvActiveSosDetail, tvReadinessHeader, tvVoiceStatus;
    private TextView tvLoginTitle, tvLoginSub, tvLangLabel, tvSosTitle, tvGuidanceTitle, tvAwarenessTitle, tvAlarmTitle, tvFakeCallTitle, tvProfileTitle;
    private LinearLayout activeSosBanner, alertHistoryContainer, contactsContainer, helplinesContainer;
    private LinearLayout guidanceTabsRow, guidanceStepsContainer, awarenessTipsContainer, checklistContainer;
    private ProgressBar pbReadiness;
    private Button btnToggleGps, btnQuickAlarm, btnToggleSiren, btnVoiceListen, btnOpenProfile;
    private Button btnMainSos, btnQuickShareGps, btnQuickFakeCall, btnQuickGuidance, btnQuickVoiceGuide, btnResolveSos;
    private Button btnVoiceSpeak, btnVoiceStop, btnVoiceMatch, btnSaveProfile, btnLogout;
    private Button btnLangEn, btnLangTe, btnLangHi, btnProfLangEn, btnProfLangTe, btnProfLangHi;
    private Button btnAuthSignIn, btnAuthRegister, btnAuthSubmit;
    private EditText etSosNote, etContactName, etContactPhone, etContactRelation, etFakeCallerName, etVoiceKeywords;
    private EditText etProfileName, etProfilePhone, etProfileBlood, etProfileAddress, etProfileMedical;
    private EditText etAuthName, etAuthEmail, etAuthPassword;
    private boolean registerMode = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        store = new SafetyStore(this);
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);

        bindViews();
        initVoiceGuidance();
        wireActions();
        registerMode = !store.hasAccount();
        loadProfileIntoFields();
        applyLanguage();
        updateAuthVisibility();
        if (store.isLoggedIn()) {
            requestSafetyPermissions();
        }
    }

    private void bindViews() {
        loginContainer = findViewById(R.id.loginContainer);
        mainAppShell = findViewById(R.id.mainAppShell);
        tvLoginTitle = findViewById(R.id.tvLoginTitle);
        tvLoginSub = findViewById(R.id.tvLoginSub);
        tvLangLabel = findViewById(R.id.tvLangLabel);
        btnLangEn = findViewById(R.id.btnLangEn);
        btnLangTe = findViewById(R.id.btnLangTe);
        btnLangHi = findViewById(R.id.btnLangHi);
        btnAuthSignIn = findViewById(R.id.btnAuthSignIn);
        btnAuthRegister = findViewById(R.id.btnAuthRegister);
        btnAuthSubmit = findViewById(R.id.btnAuthSubmit);
        etAuthName = findViewById(R.id.etAuthName);
        etAuthEmail = findViewById(R.id.etAuthEmail);
        etAuthPassword = findViewById(R.id.etAuthPassword);

        tabSos = findViewById(R.id.tabSos);
        tabGps = findViewById(R.id.tabGps);
        tabContacts = findViewById(R.id.tabContacts);
        tabGuidance = findViewById(R.id.tabGuidance);
        tabAwareness = findViewById(R.id.tabAwareness);
        tabAlarm = findViewById(R.id.tabAlarm);
        tabProfile = findViewById(R.id.tabProfile);

        navSos = findViewById(R.id.navSos);
        navGps = findViewById(R.id.navGps);
        navContacts = findViewById(R.id.navContacts);
        navGuidance = findViewById(R.id.navGuidance);
        navAwareness = findViewById(R.id.navAwareness);
        navAlarm = findViewById(R.id.navAlarm);

        tvHeaderStatus = findViewById(R.id.tvHeaderStatus);
        tvSosContactsSummary = findViewById(R.id.tvSosContactsSummary);
        tvGpsCoordinates = findViewById(R.id.tvGpsCoordinates);
        tvActiveSosDetail = findViewById(R.id.tvActiveSosDetail);
        tvReadinessHeader = findViewById(R.id.tvReadinessHeader);
        tvVoiceStatus = findViewById(R.id.tvVoiceStatus);
        tvSosTitle = findViewById(R.id.tvSosTitle);
        tvGuidanceTitle = findViewById(R.id.tvGuidanceTitle);
        tvAwarenessTitle = findViewById(R.id.tvAwarenessTitle);
        tvAlarmTitle = findViewById(R.id.tvAlarmTitle);
        tvFakeCallTitle = findViewById(R.id.tvFakeCallTitle);
        tvProfileTitle = findViewById(R.id.tvProfileTitle);

        activeSosBanner = findViewById(R.id.activeSosBanner);
        alertHistoryContainer = findViewById(R.id.alertHistoryContainer);
        contactsContainer = findViewById(R.id.contactsContainer);
        helplinesContainer = findViewById(R.id.helplinesContainer);
        guidanceTabsRow = findViewById(R.id.guidanceTabsRow);
        guidanceStepsContainer = findViewById(R.id.guidanceStepsContainer);
        awarenessTipsContainer = findViewById(R.id.awarenessTipsContainer);
        checklistContainer = findViewById(R.id.checklistContainer);
        pbReadiness = findViewById(R.id.pbReadiness);

        btnToggleGps = findViewById(R.id.btnToggleGps);
        btnQuickAlarm = findViewById(R.id.btnQuickAlarm);
        btnToggleSiren = findViewById(R.id.btnToggleSiren);
        btnVoiceListen = findViewById(R.id.btnVoiceListen);
        btnOpenProfile = findViewById(R.id.btnOpenProfile);
        btnMainSos = findViewById(R.id.btnMainSos);
        btnQuickShareGps = findViewById(R.id.btnQuickShareGps);
        btnQuickFakeCall = findViewById(R.id.btnQuickFakeCall);
        btnQuickGuidance = findViewById(R.id.btnQuickGuidance);
        btnQuickVoiceGuide = findViewById(R.id.btnQuickVoiceGuide);
        btnResolveSos = findViewById(R.id.btnResolveSos);
        btnVoiceSpeak = findViewById(R.id.btnVoiceSpeak);
        btnVoiceStop = findViewById(R.id.btnVoiceStop);
        btnVoiceMatch = findViewById(R.id.btnVoiceMatch);
        btnSaveProfile = findViewById(R.id.btnSaveProfile);
        btnLogout = findViewById(R.id.btnLogout);
        btnProfLangEn = findViewById(R.id.btnProfLangEn);
        btnProfLangTe = findViewById(R.id.btnProfLangTe);
        btnProfLangHi = findViewById(R.id.btnProfLangHi);

        etSosNote = findViewById(R.id.etSosNote);
        etContactName = findViewById(R.id.etContactName);
        etContactPhone = findViewById(R.id.etContactPhone);
        etContactRelation = findViewById(R.id.etContactRelation);
        etFakeCallerName = findViewById(R.id.etFakeCallerName);
        etVoiceKeywords = findViewById(R.id.etVoiceKeywords);

        etProfileName = findViewById(R.id.etProfileName);
        etProfilePhone = findViewById(R.id.etProfilePhone);
        etProfileBlood = findViewById(R.id.etProfileBlood);
        etProfileAddress = findViewById(R.id.etProfileAddress);
        etProfileMedical = findViewById(R.id.etProfileMedical);
    }

    private void wireActions() {
        btnLangEn.setOnClickListener(v -> changeLanguage("en"));
        btnLangTe.setOnClickListener(v -> changeLanguage("te"));
        btnLangHi.setOnClickListener(v -> changeLanguage("hi"));
        btnProfLangEn.setOnClickListener(v -> changeLanguage("en"));
        btnProfLangTe.setOnClickListener(v -> changeLanguage("te"));
        btnProfLangHi.setOnClickListener(v -> changeLanguage("hi"));

        btnAuthSignIn.setOnClickListener(v -> {
            registerMode = false;
            applyLanguage();
        });
        btnAuthRegister.setOnClickListener(v -> {
            registerMode = true;
            applyLanguage();
        });

        btnAuthSubmit.setOnClickListener(v -> {
            String email = etAuthEmail.getText().toString().trim();
            String pass = etAuthPassword.getText().toString();
            String name = etAuthName.getText().toString().trim();
            String err = registerMode
                    ? store.registerAccount(email, pass, name)
                    : store.loginAccount(email, pass);
            if (err != null) {
                toast(err);
                return;
            }
            etAuthPassword.setText("");
            loadProfileIntoFields();
            updateAuthVisibility();
            applyLanguage();
            requestSafetyPermissions();
        });

        btnLogout.setOnClickListener(v -> {
            stopVoiceGuidance();
            if (sirenPlayer.isPlaying()) toggleAlarm();
            store.logout();
            updateAuthVisibility();
        });

        navSos.setOnClickListener(v -> showTab(tabSos, navSos));
        navGps.setOnClickListener(v -> showTab(tabGps, navGps));
        navContacts.setOnClickListener(v -> showTab(tabContacts, navContacts));
        navGuidance.setOnClickListener(v -> showTab(tabGuidance, navGuidance));
        navAwareness.setOnClickListener(v -> showTab(tabAwareness, navAwareness));
        navAlarm.setOnClickListener(v -> showTab(tabAlarm, navAlarm));
        findViewById(R.id.btnOpenProfile).setOnClickListener(v -> showTab(tabProfile, null));

        findViewById(R.id.btnMainSos).setOnClickListener(v -> triggerSos());
        findViewById(R.id.btnResolveSos).setOnClickListener(v -> {
            store.resolveActiveAlerts();
            if (sirenPlayer.isPlaying()) {
                toggleAlarm();
            }
            renderAll();
            toast("Marked as safe.");
        });

        findViewById(R.id.btnQuickShareGps).setOnClickListener(v -> shareCurrentLocation());
        findViewById(R.id.btnShareLocationText).setOnClickListener(v -> shareCurrentLocation());
        findViewById(R.id.btnQuickGuidance).setOnClickListener(v -> showTab(tabGuidance, navGuidance));
        findViewById(R.id.btnQuickVoiceGuide).setOnClickListener(v -> {
            showTab(tabGuidance, navGuidance);
            startVoiceListening();
        });
        btnVoiceListen.setOnClickListener(v -> startVoiceListening());
        findViewById(R.id.btnVoiceSpeak).setOnClickListener(v -> speakSelectedGuidance());
        findViewById(R.id.btnVoiceStop).setOnClickListener(v -> stopVoiceGuidance());
        findViewById(R.id.btnVoiceMatch).setOnClickListener(v ->
                processSpokenKeywords(etVoiceKeywords.getText().toString()));

        btnQuickAlarm.setOnClickListener(v -> toggleAlarm());
        btnToggleSiren.setOnClickListener(v -> toggleAlarm());

        findViewById(R.id.btnQuickFakeCall).setOnClickListener(v -> scheduleFakeCall(5));
        findViewById(R.id.btnFakeCallNow).setOnClickListener(v -> scheduleFakeCall(0));
        findViewById(R.id.btnFakeCall5s).setOnClickListener(v -> scheduleFakeCall(5));

        btnToggleGps.setOnClickListener(v -> {
            if (gpsTrackingActive) stopGpsTracking();
            else startGpsTracking();
        });

        findViewById(R.id.btnOpenMaps).setOnClickListener(v -> {
            if (lastLocation == null) {
                toast("Capture GPS coordinates first.");
                return;
            }
            String uri = String.format(Locale.US, "https://maps.google.com/?q=%.6f,%.6f",
                    lastLocation.getLatitude(), lastLocation.getLongitude());
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(uri)));
        });

        findViewById(R.id.btnAddContact).setOnClickListener(v -> {
            String name = etContactName.getText().toString().trim();
            String phone = etContactPhone.getText().toString().trim();
            String rel = etContactRelation.getText().toString().trim();
            if (name.isEmpty() || phone.length() < 5) {
                toast("Enter a valid name and phone number.");
                return;
            }
            store.addContact(name, phone, rel);
            etContactName.setText("");
            etContactPhone.setText("");
            etContactRelation.setText("");
            renderAll();
            toast("Trusted contact saved.");
        });

        findViewById(R.id.btnSaveProfile).setOnClickListener(v -> {
            String name = etProfileName.getText().toString().trim();
            String phone = etProfilePhone.getText().toString().trim();
            if (name.isEmpty() || phone.length() < 7) {
                toast("Name and valid phone number are required.");
                return;
            }
            store.saveProfile(
                    name,
                    phone,
                    etProfileBlood.getText().toString().trim(),
                    etProfileAddress.getText().toString().trim(),
                    etProfileMedical.getText().toString().trim()
            );
            toast("Profile saved.");
        });
    }

    private void showTab(LinearLayout targetTab, Button activeNav) {
        LinearLayout[] allTabs = {tabSos, tabGps, tabContacts, tabGuidance, tabAwareness, tabAlarm, tabProfile};
        for (LinearLayout t : allTabs) {
            t.setVisibility(t == targetTab ? View.VISIBLE : View.GONE);
        }

        Button[] allNavs = {navSos, navGps, navContacts, navGuidance, navAwareness, navAlarm};
        for (Button b : allNavs) {
            boolean selected = b == activeNav;
            b.setTextColor(selected ? Color.parseColor("#DC2626") : Color.parseColor("#475569"));
            b.setTypeface(null, selected ? Typeface.BOLD : Typeface.NORMAL);
        }
    }

    private void requestSafetyPermissions() {
        String[] perms = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.SEND_SMS,
                Manifest.permission.CALL_PHONE
        };
        boolean needRequest = false;
        for (String p : perms) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                needRequest = true;
                break;
            }
        }
        if (needRequest) {
            requestPermissions(perms, REQ_PERMISSIONS);
        } else {
            startGpsTracking();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERMISSIONS && hasLocationPermission()) {
            startGpsTracking();
        } else if (requestCode == REQ_AUDIO_PERM && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            startVoiceListening();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_SPEECH_INPUT && resultCode == RESULT_OK && data != null) {
            ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (results != null && !results.isEmpty()) {
                etVoiceKeywords.setText(results.get(0));
                processSpokenKeywords(results.get(0));
            }
        }
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void startGpsTracking() {
        if (!hasLocationPermission()) {
            requestSafetyPermissions();
            return;
        }
        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000, 2f, this);
                Location cached = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                if (cached != null) lastLocation = cached;
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 4000, 5f, this);
                if (lastLocation == null) {
                    lastLocation = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
                }
            }
            gpsTrackingActive = true;
            updateGpsUi();
        } catch (SecurityException e) {
            toast("Location permission required.");
        }
    }

    private void stopGpsTracking() {
        locationManager.removeUpdates(this);
        gpsTrackingActive = false;
        updateGpsUi();
    }

    @Override
    public void onLocationChanged(Location location) {
        lastLocation = location;
        updateGpsUi();
    }

    private void updateGpsUi() {
        btnToggleGps.setText(gpsTrackingActive ? "Stop GPS Tracking" : "Start GPS Tracking");
        if (lastLocation != null) {
            tvGpsCoordinates.setText(String.format(Locale.US,
                    "Latitude: %.6f\nLongitude: %.6f\nAccuracy: %.0fm",
                    lastLocation.getLatitude(),
                    lastLocation.getLongitude(),
                    lastLocation.getAccuracy()));
        } else {
            tvGpsCoordinates.setText(gpsTrackingActive ? "Acquiring GPS satellites..." : "GPS standby. Tap Start GPS Tracking.");
        }
        updateHeaderStatus();
    }

    private void updateHeaderStatus() {
        List<SafetyStore.AlertLog> alerts = store.getAlerts();
        boolean hasActiveSos = !alerts.isEmpty() && alerts.get(0).active;
        String gpsState = lastLocation != null ? "GPS Ready" : (gpsTrackingActive ? "GPS Searching" : "GPS Standby");
        tvHeaderStatus.setText(gpsState + " • " + (hasActiveSos ? "SOS ACTIVE" : "Safe"));
    }

    private void triggerSos() {
        if (sirenPlayer.isPlaying()) {
            toggleAlarm();
            toast("SOS alarm stopped.");
            return;
        }
        toggleAlarm();
        if (!gpsTrackingActive && hasLocationPermission()) {
            startGpsTracking();
        }
        List<SafetyStore.Contact> contacts = store.getContacts();
        JSONObject profile = store.getProfile();
        String sender = profile.optString("name", "Samsthiti User");
        if (sender.trim().isEmpty()) sender = "Samsthiti User";

        String note = etSosNote.getText().toString().trim();
        String locationText = lastLocation != null
                ? String.format(Locale.US, "https://maps.google.com/?q=%.6f,%.6f",
                lastLocation.getLatitude(), lastLocation.getLongitude())
                : "GPS location pending";

        String smsText = "EMERGENCY SOS from " + sender + "! Need urgent help. "
                + (note.isEmpty() ? "" : ("Note: " + note + " "))
                + "Live Location: " + locationText;

        int sentCount = 0;
        boolean hasSmsPerm = checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;

        if (!contacts.isEmpty() && hasSmsPerm) {
            try {
                SmsManager sms = getSystemService(SmsManager.class);
                if (sms != null) {
                    for (SafetyStore.Contact c : contacts) {
                        sms.sendTextMessage(c.phone, null, smsText, null, null);
                        sentCount++;
                    }
                }
            } catch (Exception ignored) {
            }
        }

        store.addAlert(smsText, contacts.size());
        etSosNote.setText("");
        renderAll();

        if (contacts.isEmpty()) {
            toast("SOS Alarm ON! Add trusted contacts to send location & call.");
            return;
        }

        if (sentCount > 0) {
            toast("Alarm ON • Live location sent to " + sentCount + " contact(s) & calling...");
        } else {
            Intent smsIntent = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + contacts.get(0).phone));
            smsIntent.putExtra("sms_body", smsText);
            try {
                startActivity(smsIntent);
            } catch (Exception ignored) {
            }
        }

        String callPhone = contacts.get(0).phone;
        boolean hasCallPerm = checkSelfPermission(Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
        Intent callIntent = new Intent(hasCallPerm ? Intent.ACTION_CALL : Intent.ACTION_DIAL,
                Uri.parse("tel:" + callPhone));
        try {
            startActivity(callIntent);
        } catch (Exception e) {
            toast("Unable to place call automatically.");
        }
    }

    private void shareCurrentLocation() {
        if (lastLocation == null) {
            toast("GPS coordinates not available yet. Start GPS Tracking first.");
            showTab(tabGps, navGps);
            return;
        }
        String text = String.format(Locale.US,
                "My live location (Samsthiti): https://maps.google.com/?q=%.6f,%.6f",
                lastLocation.getLatitude(), lastLocation.getLongitude());
        Intent share = new Intent(Intent.ACTION_SEND);
        share.setType("text/plain");
        share.putExtra(Intent.EXTRA_TEXT, text);
        startActivity(Intent.createChooser(share, "Share Live GPS Location"));
    }

    private void toggleAlarm() {
        String lang = store.getLanguage();
        if (sirenPlayer.isPlaying()) {
            sirenPlayer.stop();
            btnQuickAlarm.setText(I18n.get(lang, "loud_alarm"));
            btnToggleSiren.setText(I18n.get(lang, "loud_alarm"));
        } else {
            sirenPlayer.start();
            btnQuickAlarm.setText(I18n.get(lang, "stop_alarm"));
            btnToggleSiren.setText(I18n.get(lang, "stop_alarm"));
        }
    }

    private void scheduleFakeCall(int delaySeconds) {
        String caller = etFakeCallerName.getText().toString().trim();
        if (caller.isEmpty()) caller = "Dad";
        final String finalCaller = caller;

        if (delaySeconds <= 0) {
            launchFakeCall(finalCaller);
            return;
        }
        toast("Fake call ringing in " + delaySeconds + " seconds...");
        handler.postDelayed(() -> launchFakeCall(finalCaller), delaySeconds * 1000L);
    }

    private void launchFakeCall(String caller) {
        Intent intent = new Intent(this, FakeCallActivity.class);
        intent.putExtra("caller_name", caller);
        startActivity(intent);
    }

    private void loadProfileIntoFields() {
        JSONObject p = store.getProfile();
        etProfileName.setText(p.optString("name", ""));
        etProfilePhone.setText(p.optString("phone", ""));
        etProfileBlood.setText(p.optString("blood", ""));
        etProfileAddress.setText(p.optString("address", ""));
        etProfileMedical.setText(p.optString("medical", ""));
    }

    private void renderAll() {
        updateGpsUi();
        renderAlerts();
        renderContactsAndHelplines();
        renderGuidance();
        renderAwareness();
    }

    private void renderAlerts() {
        List<SafetyStore.Contact> contacts = store.getContacts();
        tvSosContactsSummary.setText(contacts.size() + " trusted contact(s) configured");

        List<SafetyStore.AlertLog> alerts = store.getAlerts();
        if (!alerts.isEmpty() && alerts.get(0).active) {
            activeSosBanner.setVisibility(View.VISIBLE);
            tvActiveSosDetail.setText("Triggered " + alerts.get(0).timestamp + " • " + alerts.get(0).message);
        } else {
            activeSosBanner.setVisibility(View.GONE);
        }

        alertHistoryContainer.removeAllViews();
        if (alerts.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No SOS alerts triggered yet.");
            empty.setTextColor(Color.parseColor("#475569"));
            alertHistoryContainer.addView(empty);
            return;
        }

        int limit = Math.min(alerts.size(), 5);
        for (int i = 0; i < limit; i++) {
            SafetyStore.AlertLog a = alerts.get(i);
            TextView tv = new TextView(this);
            tv.setText((a.active ? "[ACTIVE] " : "[RESOLVED] ") + a.timestamp + "\n" + a.message);
            tv.setTextColor(Color.parseColor("#0F172A"));
            tv.setTextSize(13f);
            tv.setPadding(12, 12, 12, 12);
            tv.setBackgroundResource(R.drawable.bg_input);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.bottomMargin = 10;
            tv.setLayoutParams(lp);
            alertHistoryContainer.addView(tv);
        }
    }

    private void renderContactsAndHelplines() {
        contactsContainer.removeAllViews();
        List<SafetyStore.Contact> contacts = store.getContacts();
        if (contacts.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No trusted contacts added yet.");
            empty.setTextColor(Color.parseColor("#475569"));
            contactsContainer.addView(empty);
        } else {
            for (SafetyStore.Contact c : contacts) {
                LinearLayout row = new LinearLayout(this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(14, 12, 14, 12);
                row.setBackgroundResource(R.drawable.bg_input);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                );
                lp.bottomMargin = 10;
                row.setLayoutParams(lp);

                TextView info = new TextView(this);
                info.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
                info.setText(c.name + " (" + c.relation + ")\n" + c.phone);
                info.setTextColor(Color.parseColor("#0F172A"));
                info.setTextSize(13f);

                Button btnCall = new Button(this);
                btnCall.setText("Call");
                btnCall.setAllCaps(false);
                btnCall.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + c.phone))));

                Button btnDel = new Button(this);
                btnDel.setText("Del");
                btnDel.setAllCaps(false);
                btnDel.setOnClickListener(v -> {
                    store.deleteContact(c.id);
                    renderAll();
                });

                row.addView(info);
                row.addView(btnCall);
                row.addView(btnDel);
                contactsContainer.addView(row);
            }
        }

        helplinesContainer.removeAllViews();
        for (String[] h : SafetyStore.HELPLINES) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(14, 10, 14, 10);
            row.setBackgroundResource(R.drawable.bg_input);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.bottomMargin = 8;
            row.setLayoutParams(lp);

            TextView tv = new TextView(this);
            tv.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            tv.setText(h[0] + " — " + h[1]);
            tv.setTextColor(Color.parseColor("#0F172A"));
            tv.setTypeface(null, Typeface.BOLD);

            Button dial = new Button(this);
            dial.setText("Dial " + h[1]);
            dial.setAllCaps(false);
            dial.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + h[1]))));

            row.addView(tv);
            row.addView(dial);
            helplinesContainer.addView(row);
        }
    }

    private void changeLanguage(String lang) {
        store.setLanguage(lang);
        if (ttsReady && textToSpeech != null) {
            textToSpeech.setLanguage(I18n.ttsLocale(lang));
        }
        applyLanguage();
    }

    private void updateAuthVisibility() {
        boolean loggedIn = store.isLoggedIn();
        loginContainer.setVisibility(loggedIn ? View.GONE : View.VISIBLE);
        mainAppShell.setVisibility(loggedIn ? View.VISIBLE : View.GONE);
    }

    private void applyLanguage() {
        String lang = store.getLanguage();

        tvLoginTitle.setText(I18n.get(lang, "login_title"));
        tvLoginSub.setText(I18n.get(lang, "login_sub"));
        tvLangLabel.setText(I18n.get(lang, "lang_label"));
        btnAuthSignIn.setText(I18n.get(lang, "sign_in"));
        btnAuthRegister.setText(I18n.get(lang, "create_acc"));
        etAuthName.setVisibility(registerMode ? View.VISIBLE : View.GONE);
        btnAuthSubmit.setText(registerMode ? I18n.get(lang, "reg_btn") : I18n.get(lang, "login_btn"));

        styleLangButton(btnLangEn, "en".equals(lang));
        styleLangButton(btnLangTe, "te".equals(lang));
        styleLangButton(btnLangHi, "hi".equals(lang));
        styleLangButton(btnProfLangEn, "en".equals(lang));
        styleLangButton(btnProfLangTe, "te".equals(lang));
        styleLangButton(btnProfLangHi, "hi".equals(lang));

        styleLangButton(btnAuthSignIn, !registerMode);
        styleLangButton(btnAuthRegister, registerMode);

        navSos.setText(I18n.get(lang, "nav_sos"));
        navGps.setText(I18n.get(lang, "nav_gps"));
        navContacts.setText(I18n.get(lang, "nav_contacts"));
        navGuidance.setText(I18n.get(lang, "nav_guide"));
        navAwareness.setText(I18n.get(lang, "nav_tips"));
        navAlarm.setText(I18n.get(lang, "nav_alarm"));
        btnOpenProfile.setText(I18n.get(lang, "profile"));

        tvSosTitle.setText(I18n.get(lang, "sos_title"));
        btnMainSos.setText(I18n.get(lang, "sos_btn"));
        btnQuickShareGps.setText(I18n.get(lang, "share_gps"));
        btnQuickAlarm.setText(sirenPlayer.isPlaying() ? I18n.get(lang, "stop_alarm") : I18n.get(lang, "loud_alarm"));
        btnToggleSiren.setText(sirenPlayer.isPlaying() ? I18n.get(lang, "stop_alarm") : I18n.get(lang, "loud_alarm"));
        btnQuickFakeCall.setText(I18n.get(lang, "fake_call"));
        btnQuickGuidance.setText(I18n.get(lang, "safety_help"));
        btnQuickVoiceGuide.setText(I18n.get(lang, "voice_btn"));
        btnResolveSos.setText(I18n.get(lang, "mark_safe"));

        tvGuidanceTitle.setText(I18n.get(lang, "guidance_title"));
        btnVoiceListen.setText(I18n.get(lang, "voice_speak"));
        btnVoiceSpeak.setText(I18n.get(lang, "voice_read"));
        btnVoiceStop.setText(I18n.get(lang, "voice_stop"));
        btnVoiceMatch.setText(I18n.get(lang, "voice_go"));

        tvAwarenessTitle.setText(I18n.get(lang, "awareness_title"));
        tvAlarmTitle.setText(I18n.get(lang, "alarm_title"));
        tvFakeCallTitle.setText(I18n.get(lang, "fake_call_title"));
        tvProfileTitle.setText(I18n.get(lang, "profile_title"));
        btnSaveProfile.setText(I18n.get(lang, "save_profile"));
        btnLogout.setText(I18n.get(lang, "logout"));

        renderAll();
    }

    private void styleLangButton(Button btn, boolean active) {
        btn.setBackgroundResource(active ? R.drawable.bg_btn_primary : R.drawable.bg_btn_outline);
        btn.setTextColor(active ? Color.WHITE : Color.parseColor("#0F172A"));
    }

    private void renderGuidance() {
        String lang = store.getLanguage();
        guidanceTabsRow.removeAllViews();
        for (int i = 0; i < SafetyStore.GUIDANCE_ITEMS.length; i++) {
            final int idx = i;
            String[] localized = I18n.guidanceTitleAndSteps(lang, i);
            Button btn = new Button(this);
            btn.setText(localized[0]);
            btn.setAllCaps(false);
            btn.setTextSize(12f);
            btn.setPadding(24, 10, 24, 10);
            boolean selected = (i == selectedGuidanceIndex);
            btn.setBackgroundResource(selected ? R.drawable.bg_btn_primary : R.drawable.bg_btn_outline);
            btn.setTextColor(selected ? Color.WHITE : Color.parseColor("#0F172A"));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.rightMargin = 10;
            btn.setLayoutParams(lp);
            btn.setOnClickListener(v -> {
                selectedGuidanceIndex = idx;
                renderGuidance();
            });
            guidanceTabsRow.addView(btn);
        }

        guidanceStepsContainer.removeAllViews();
        String[] localizedCurrent = I18n.guidanceTitleAndSteps(lang, selectedGuidanceIndex);
        TextView summary = new TextView(this);
        summary.setText(localizedCurrent[1]);
        summary.setTextColor(Color.parseColor("#475569"));
        summary.setTextSize(13f);
        summary.setPadding(0, 0, 0, 12);
        guidanceStepsContainer.addView(summary);

        for (int i = 2; i < localizedCurrent.length; i++) {
            TextView stepTv = new TextView(this);
            stepTv.setText((i - 1) + ". " + localizedCurrent[i]);
            stepTv.setTextColor(Color.parseColor("#0F172A"));
            stepTv.setTextSize(14f);
            stepTv.setPadding(16, 14, 16, 14);
            stepTv.setBackgroundResource(R.drawable.bg_input);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.bottomMargin = 10;
            stepTv.setLayoutParams(lp);
            guidanceStepsContainer.addView(stepTv);
        }
    }

    private void renderAwareness() {
        checklistContainer.removeAllViews();
        int checkedCount = 0;
        int total = SafetyStore.PREPAREDNESS_ITEMS.length;

        for (int i = 0; i < total; i++) {
            final int idx = i;
            boolean checked = store.isChecklistChecked(i);
            if (checked) checkedCount++;

            CheckBox cb = new CheckBox(this);
            cb.setText(SafetyStore.PREPAREDNESS_ITEMS[i]);
            cb.setChecked(checked);
            cb.setTextColor(Color.parseColor("#0F172A"));
            cb.setTextSize(13f);
            cb.setPadding(8, 12, 8, 12);
            cb.setOnCheckedChangeListener((buttonView, isChecked) -> {
                store.setChecklistChecked(idx, isChecked);
                renderAwareness();
            });
            checklistContainer.addView(cb);
        }

        int pct = Math.round((checkedCount * 100f) / total);
        tvReadinessHeader.setText("Emergency Preparedness Checklist (" + pct + "%)");
        pbReadiness.setProgress(pct);

        awarenessTipsContainer.removeAllViews();
        for (String[] tip : SafetyStore.AWARENESS_TIPS) {
            TextView tv = new TextView(this);
            tv.setText(tip[0] + "\n" + tip[1]);
            tv.setTextColor(Color.parseColor("#0F172A"));
            tv.setTextSize(13f);
            tv.setPadding(14, 12, 14, 12);
            tv.setBackgroundResource(R.drawable.bg_input);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            lp.bottomMargin = 10;
            tv.setLayoutParams(lp);
            awarenessTipsContainer.addView(tv);
        }
    }

    private void initVoiceGuidance() {
        textToSpeech = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                textToSpeech.setLanguage(I18n.ttsLocale(store.getLanguage()));
                textToSpeech.setSpeechRate(0.95f);
                ttsReady = true;
            }
        });
    }

    private void startVoiceListening() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO_PERM);
            return;
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
        }
        String lang = store.getLanguage();
        String speechTag = I18n.speechLangTag(lang);

        if (SpeechRecognizer.isRecognitionAvailable(this)) {
            if (speechRecognizer != null) {
                speechRecognizer.destroy();
            }
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) {
                    tvVoiceStatus.setText("Listening... Speak keywords (e.g. following me, cab, help)");
                    btnVoiceListen.setText("...");
                }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {
                    btnVoiceListen.setText(I18n.get(lang, "voice_speak"));
                }
                @Override public void onError(int error) {
                    btnVoiceListen.setText(I18n.get(lang, "voice_speak"));
                    if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_SERVER) {
                        launchSpeechIntentFallback(speechTag);
                    } else {
                        tvVoiceStatus.setText("Try Speak again, tap Read Aloud, or enter keywords.");
                    }
                }
                @Override public void onResults(Bundle results) {
                    btnVoiceListen.setText(I18n.get(lang, "voice_speak"));
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty()) {
                        String spoken = matches.get(0);
                        etVoiceKeywords.setText(spoken);
                        processSpokenKeywords(spoken);
                    }
                }
                @Override public void onPartialResults(Bundle partialResults) {}
                @Override public void onEvent(int eventType, Bundle params) {}
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechTag);
            speechRecognizer.startListening(intent);
        } else {
            launchSpeechIntentFallback(speechTag);
        }
    }

    private void launchSpeechIntentFallback(String speechTag) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechTag);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak your situation keywords");
        try {
            startActivityForResult(intent, REQ_SPEECH_INPUT);
        } catch (Exception e) {
            tvVoiceStatus.setText("Type keywords and tap Go, or select a situation below.");
        }
    }

    private void processSpokenKeywords(String spokenText) {
        String clean = spokenText == null ? "" : spokenText.trim();
        if (clean.isEmpty()) {
            toast("Speak or enter situation keywords first.");
            return;
        }
        selectedGuidanceIndex = SafetyStore.matchGuidanceIndex(clean);
        renderGuidance();
        speakSelectedGuidance();
    }

    private void speakSelectedGuidance() {
        String lang = store.getLanguage();
        String[] localized = I18n.guidanceTitleAndSteps(lang, selectedGuidanceIndex);
        tvVoiceStatus.setText("Speaking: " + localized[0]);
        if (!ttsReady || textToSpeech == null) {
            toast("Voice engine initializing... try again.");
            return;
        }
        textToSpeech.setLanguage(I18n.ttsLocale(lang));
        StringBuilder sb = new StringBuilder();
        sb.append(localized[0]).append(". ").append(localized[1]).append(" ");
        for (int i = 2; i < localized.length; i++) {
            sb.append((i - 1)).append(". ").append(localized[i]).append(" ");
        }
        textToSpeech.speak(sb.toString(), TextToSpeech.QUEUE_FLUSH, null, "guidance_tts");
    }

    private void stopVoiceGuidance() {
        if (speechRecognizer != null) {
            speechRecognizer.stopListening();
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
        }
        btnVoiceListen.setText("Speak");
        tvVoiceStatus.setText("Voice guidance stopped.");
    }

    private void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        sirenPlayer.stop();
        if (speechRecognizer != null) {
            speechRecognizer.destroy();
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
        }
        if (locationManager != null) {
            locationManager.removeUpdates(this);
        }
    }
}
