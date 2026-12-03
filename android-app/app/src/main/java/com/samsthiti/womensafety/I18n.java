package com.samsthiti.womensafety;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class I18n {
    private static final Map<String, Map<String, String>> STRINGS = new HashMap<>();

    static {
        Map<String, String> en = new HashMap<>();
        en.put("login_title", "Welcome to Samsthiti");
        en.put("login_sub", "Login with email & password and select your language.");
        en.put("lang_label", "Select App Language");
        en.put("sign_in", "Sign In");
        en.put("create_acc", "Create Account");
        en.put("login_btn", "Sign In & Continue");
        en.put("reg_btn", "Create Account & Continue");
        en.put("logout", "Logout");
        en.put("sos_title", "One-Touch SOS Emergency");
        en.put("sos_btn", "SOS\nSEND ALERT");
        en.put("share_gps", "Share GPS");
        en.put("loud_alarm", "Loud Alarm");
        en.put("stop_alarm", "Stop Alarm");
        en.put("fake_call", "Fake Call (5s)");
        en.put("safety_help", "Safety Help");
        en.put("voice_btn", "Voice Safety Guidance (Speak Situation)");
        en.put("nav_sos", "SOS");
        en.put("nav_gps", "GPS");
        en.put("nav_contacts", "Contacts");
        en.put("nav_guide", "Guide");
        en.put("nav_tips", "Tips");
        en.put("nav_alarm", "Alarm");
        en.put("profile", "Profile");
        en.put("mark_safe", "Mark I Am Safe");
        en.put("guidance_title", "Situation-Based Safety Guidance");
        en.put("voice_card", "Voice Keyword Guidance");
        en.put("voice_speak", "Speak");
        en.put("voice_read", "Read Aloud");
        en.put("voice_stop", "Stop");
        en.put("voice_go", "Go");
        en.put("gps_title", "Real-Time GPS Tracking");
        en.put("start_gps", "Start GPS Tracking");
        en.put("stop_gps", "Stop GPS Tracking");
        en.put("open_maps", "Open in Maps");
        en.put("add_contact", "Add Trusted Contact");
        en.put("save_contact", "Save Emergency Contact");
        en.put("helplines", "24x7 Emergency Helplines");
        en.put("awareness_title", "Women Safety Awareness & Tips");
        en.put("alarm_title", "Loud Panic Alarm");
        en.put("fake_call_title", "Fake Incoming Call");
        en.put("profile_title", "User Registration & Profile");
        en.put("save_profile", "Save Profile");
        STRINGS.put("en", en);

        Map<String, String> te = new HashMap<>();
        te.put("login_title", "సంస్థితికి స్వాగతం");
        te.put("login_sub", "ఈమెయిల్ & పాస్‌వర్డ్‌తో లాగిన్ అయి భాషను ఎంచుకోండి.");
        te.put("lang_label", "యాప్ భాషను ఎంచుకోండి");
        te.put("sign_in", "లాగిన్");
        te.put("create_acc", "కొత్త ఖాతా");
        te.put("login_btn", "లాగిన్ చేసి కొనసాగండి");
        te.put("reg_btn", "ఖాతా సృష్టించి కొనసాగండి");
        te.put("logout", "లాగ్ అవుట్");
        te.put("sos_title", "వన్-టచ్ SOS అత్యవసరం");
        te.put("sos_btn", "SOS\nఅలర్ట్ పంపండి");
        te.put("share_gps", "GPS షేర్");
        te.put("loud_alarm", "పెద్ద అలారం");
        te.put("stop_alarm", "అలారం ఆపు");
        te.put("fake_call", "ఫేక్ కాల్ (5s)");
        te.put("safety_help", "సలహాలు");
        te.put("voice_btn", "వాయిస్ భద్రతా సలహా (మాట్లాడండి)");
        te.put("nav_sos", "SOS");
        te.put("nav_gps", "GPS");
        te.put("nav_contacts", "కాంటాక్ట్స్");
        te.put("nav_guide", "సలహాలు");
        te.put("nav_tips", "చిట్కాలు");
        te.put("nav_alarm", "అలారం");
        te.put("profile", "ప్రొఫైల్");
        te.put("mark_safe", "నేను సురక్షితం");
        te.put("guidance_title", "పరిస్థితిని బట్టి భద్రతా సలహాలు");
        te.put("voice_card", "వాయిస్ కీవర్డ్ సలహా");
        te.put("voice_speak", "మాట్లాడు");
        te.put("voice_read", "వినిపించు");
        te.put("voice_stop", "ఆపు");
        te.put("voice_go", "వెతుకు");
        te.put("gps_title", "రియల్-టైమ్ GPS ట్రాకింగ్");
        te.put("start_gps", "ట్రాకింగ్ ప్రారంభించు");
        te.put("stop_gps", "ట్రాకింగ్ ఆపు");
        te.put("open_maps", "మ్యాప్స్‌లో చూడండి");
        te.put("add_contact", "నమ్మకమైన కాంటాక్ట్ జోడించండి");
        te.put("save_contact", "కాంటాక్ట్ సేవ్ చేయి");
        te.put("helplines", "24x7 అత్యవసర నంబర్లు");
        te.put("awareness_title", "మహిళా భద్రతా చిట్కాలు");
        te.put("alarm_title", "పెద్ద ప్యానిక్ అలారం");
        te.put("fake_call_title", "ఫేక్ ఇన్‌కమింగ్ కాల్");
        te.put("profile_title", "రిజిస్ట్రేషన్ & ప్రొఫైల్");
        te.put("save_profile", "ప్రొఫైల్ సేవ్ చేయి");
        STRINGS.put("te", te);

        Map<String, String> hi = new HashMap<>();
        hi.put("login_title", "संस्थिति में आपका स्वागत है");
        hi.put("login_sub", "ईमेल और पासवर्ड से लॉगिन करें और भाषा चुनें।");
        hi.put("lang_label", "ऐप की भाषा चुनें");
        hi.put("sign_in", "लॉगिन");
        hi.put("create_acc", "नया खाता");
        hi.put("login_btn", "लॉगिन करें और आगे बढ़ें");
        hi.put("reg_btn", "खाता बनाएं और आगे बढ़ें");
        hi.put("logout", "लॉग आउट");
        hi.put("sos_title", "वन-टच SOS आपातकाल");
        hi.put("sos_btn", "SOS\nअलर्ट भेजें");
        hi.put("share_gps", "GPS शेयर");
        hi.put("loud_alarm", "तेज़ अलार्म");
        hi.put("stop_alarm", "अलार्म बंद");
        hi.put("fake_call", "फ़ेक कॉल (5s)");
        hi.put("safety_help", "सलाह");
        hi.put("voice_btn", "वॉयस सुरक्षा सलाह (स्थिति बोलें)");
        hi.put("nav_sos", "SOS");
        hi.put("nav_gps", "GPS");
        hi.put("nav_contacts", "संपर्क");
        hi.put("nav_guide", "सलाह");
        hi.put("nav_tips", "सुझाव");
        hi.put("nav_alarm", "अलार्म");
        hi.put("profile", "प्रोफ़ाइल");
        hi.put("mark_safe", "मैं सुरक्षित हूँ");
        hi.put("guidance_title", "परिस्थिति आधारित सुरक्षा सलाह");
        hi.put("voice_card", "वॉयस कीवर्ड सलाह");
        hi.put("voice_speak", "बोलें");
        hi.put("voice_read", "सुनें");
        hi.put("voice_stop", "रोकें");
        hi.put("voice_go", "खोजें");
        hi.put("gps_title", "रियल-टाइम GPS ट्रैकिंग");
        hi.put("start_gps", "ट्रैकिंग शुरू करें");
        hi.put("stop_gps", "ट्रैकिंग रोकें");
        hi.put("open_maps", "मैप्स में खोलें");
        hi.put("add_contact", "विश्वसनीय संपर्क जोड़ें");
        hi.put("save_contact", "संपर्क सहेजें");
        hi.put("helplines", "24x7 हेल्पलाइन नंबर");
        hi.put("awareness_title", "महिला सुरक्षा सुझाव");
        hi.put("alarm_title", "तेज़ पैनिक अलार्म");
        hi.put("fake_call_title", "फ़ेक इनकमिंग कॉल");
        hi.put("profile_title", "पंजीकरण और प्रोफ़ाइल");
        hi.put("save_profile", "प्रोफ़ाइल सहेजें");
        STRINGS.put("hi", hi);
    }

    public static String get(String lang, String key) {
        Map<String, String> map = STRINGS.get(lang);
        if (map != null && map.containsKey(key)) {
            return map.get(key);
        }
        Map<String, String> fallback = STRINGS.get("en");
        return fallback != null && fallback.containsKey(key) ? fallback.get(key) : key;
    }

    public static String speechLangTag(String lang) {
        if ("te".equals(lang)) return "te-IN";
        if ("hi".equals(lang)) return "hi-IN";
        return "en-IN";
    }

    public static Locale ttsLocale(String lang) {
        if ("te".equals(lang)) return Locale.forLanguageTag("te-IN");
        if ("hi".equals(lang)) return Locale.forLanguageTag("hi-IN");
        return Locale.US;
    }

    public static String[] guidanceTitleAndSteps(String lang, int index) {
        SafetyStore.GuidanceItem base = SafetyStore.GUIDANCE_ITEMS[index];
        if ("te".equals(lang)) {
            if (index == 0) {
                return new String[]{
                        "మిమ్మల్ని ఎవరైనా వెంబడిస్తుంటే",
                        "ఇంటి చిరునామా తెలియకుండా సురక్షిత ప్రదేశానికి చేరుకునే దశలు.",
                        "నేరుగా ఇంటికి వెళ్లవద్దు; వెలుతురు ఉన్న రద్దీ ప్రదేశానికి వెళ్లండి.",
                        "రెండుసార్లు దిశ మార్చి మిమ్మల్ని వెంబడిస్తున్నారా అని నిర్ధారించుకోండి.",
                        "మీ లైవ్ GPS లొకేషన్‌ను పంపడానికి SOS బటన్ నొక్కండి.",
                        "నమ్మకమైన వారికి కాల్ చేయండి లేదా ఫేక్ కాల్ / పెద్ద అలారం ఉపయోగించండి."
                };
            } else if (index == 1) {
                return new String[]{
                        "ఒంటరిగా ప్రయాణిస్తున్నప్పుడు",
                        "క్యాబ్, ఆటో లేదా బస్సులో ఒంటరిగా ప్రయాణించేటప్పుడు జాగ్రత్తలు.",
                        "ఎక్కే ముందు వాహన నంబర్ ప్లేట్ చూసి GPS లొకేషన్ షేర్ చేయండి.",
                        "డ్రైవర్ వెనుక సీటులో లేదా బయటికి దిగడానికి సులభంగా ఉండే సీటులో కూర్చోండి.",
                        "మార్గం సరిగా ఉందో లేదో ఫోన్ మ్యాప్‌లో గమనించండి.",
                        "మార్గం మారితే వెంటనే SOS నొక్కి కుటుంబ సభ్యులకు తెలియజేయండి."
                };
            } else if (index == 2) {
                return new String[]{
                        "భయంగా లేదా ప్రమాదంగా అనిపిస్తే",
                        "తక్షణమే దూరం పాటించి సురక్షితంగా బయటపడే మార్గాలు.",
                        "మీ అంతర్దృష్టిని నమ్మండి మరియు వెంటనే శారీరక దూరం పాటించండి.",
                        "సెక్యూరిటీ డెస్క్, తెరిచి ఉన్న షాప్ లేదా జనసమూహం దగ్గరికి వెళ్లండి.",
                        "బయటపడటానికి ఫేక్ కాల్ షెడ్యూల్ చేయండి.",
                        "ప్రమాదం పెరిగితే పెద్ద అలారం ఆన్ చేసి SOS నొక్కండి."
                };
            } else {
                return new String[]{
                        "తెలియని ప్రదేశాల్లో ఉన్నప్పుడు",
                        "కొత్త ప్రాంతాల్లో సురక్షితంగా ఉండే పద్ధతులు.",
                        "చీకటి సందుల కంటే వెలుతురు ఉన్న ప్రధాన రహదారులపైనే నడవండి.",
                        "దగ్గరలోని పోలీస్ బూత్, ఆసుపత్రి లేదా 24 గంటల మెడికల్ షాప్ గమనించండి.",
                        "ఫోన్ బ్యాటరీ మరియు GPS ట్రాకింగ్ ఆన్‌లో ఉంచండి.",
                        "లైవ్ లొకేషన్‌ను నమ్మకమైన కాంటాక్ట్స్‌తో మాత్రమే షేర్ చేయండి."
                };
            }
        } else if ("hi".equals(lang)) {
            if (index == 0) {
                return new String[]{
                        "यदि कोई आपका पीछा कर रहा है",
                        "घर का पता बताए बिना सुरक्षित स्थान पर पहुँचने के कदम।",
                        "सीधे घर न जाएं; रोशनी वाले भीड़भाड़ वाले स्थान पर जाएं।",
                        "पुष्टि करने के लिए दो बार सड़क पार करें या दिशा बदलें।",
                        "लाइव GPS लोकेशन भेजने के लिए SOS दबाएं।",
                        "ध्यान आकर्षित करने के लिए फ़ेक कॉल या तेज़ अलार्म का उपयोग करें।"
                };
            } else if (index == 1) {
                return new String[]{
                        "अकेले यात्रा करते समय",
                        "कैब, ऑटो या बस में अकेले सफर के दौरान सावधानियां।",
                        "बैठने से पहले गाड़ी का नंबर जांचें और GPS लोकेशन शेयर करें।",
                        "ड्राइवर के पीछे वाली सीट पर या दरवाज़े के पास बैठें।",
                        "रास्ता जांचने के लिए नेविगेशन चालू रखें।",
                        "रास्ता बदलने पर तुरंत SOS दबाएं।"
                };
            } else if (index == 2) {
                return new String[]{
                        "खतरा महसूस होने पर",
                        "तुरंत दूरी बनाने और सुरक्षित निकलने के उपाय।",
                        "अपनी अंतरात्मा पर भरोसा करें और तुरंत दूरी बनाएं।",
                        "सुरक्षा गार्ड, खुली दुकान या लोगों के समूह के पास जाएं।",
                        "वहां से निकलने के लिए फ़ेक कॉल का उपयोग करें।",
                        "खतरा बढ़ने पर तेज़ अलार्म चालू करें और SOS दबाएं।"
                };
            } else {
                return new String[]{
                        "अनजान स्थान पर होने पर",
                        "नए इलाके में सुरक्षित रहने के तरीके।",
                        "सुनसान गलियों की बजाय रोशनी वाली मुख्य सड़कों पर चलें।",
                        "पास के पुलिस बूथ, अस्पताल या मेडिकल स्टोर को ध्यान में रखें।",
                        "फ़ोन बैटरी और GPS ट्रैकिंग चालू रखें।",
                        "लाइव लोकेशन केवल विश्वसनीय संपर्कों को भेजें।"
                };
            }
        }
        String[] out = new String[2 + base.steps.length];
        out[0] = base.title;
        out[1] = base.summary;
        System.arraycopy(base.steps, 0, out, 2, base.steps.length);
        return out;
    }
}
