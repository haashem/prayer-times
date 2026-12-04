import { PRAYER_VIBRATION_TRANSLATIONS } from "./prayer-vibration-locales";
import { ADHKAR_TRANSLATIONS } from "./adhkar-locales";
import { details as bengali } from "./locales/bengali";
import { details as french } from "./locales/french";
import { details as indonesian } from "./locales/indonesian";
import { details as malay } from "./locales/malay";
import { details as russian } from "./locales/russian";
import { details as turkish } from "./locales/turkish";
import { details as urdu } from "./locales/urdu";
import { getAppLanguage, getTextLanguage, localizeDigits, t as displayText } from "./display-i18n";
export * from "./display-i18n";

const DETAIL_TRANSLATIONS = {
    english: {
        timeFormat24: "24-hour",
        timeFormat12: "12-hour (AM/PM)",
        timeFormatInfo: "Choose how prayer times are displayed.",
        currentPrayer: "Current prayer",
        nextPrayer: "Next prayer",
        prayerHighlightInfo: "Choose which prayer to highlight on the home screen.",
        methodInfo: "Local official prayer timetables may differ.",
        method3: "Muslim World League (default)",
        method2: "North America (ISNA)",
        method5: "Egyptian Survey",
        method4: "Umm al-Qura, Makkah",
        method1: "Karachi",
        method7: "Tehran University",
        method0: "Shia Ithna-Ashari",
        method8: "Persian Gulf",
        method9: "Kuwait",
        method10: "Qatar",
        method11: "Singapore (MUIS)",
        method12: "France (UOIF)",
        method13: "Turkey (experimental)",
        method14: "Russia",
        method15: "Moonsighting Committee",
        method16: "Dubai (experimental)",
        method17: "Malaysia (JAKIM)",
        method18: "Tunisia",
        method19: "Algeria",
        method20: "Indonesia (KEMENAG)",
        method21: "Morocco",
        method22: "Lisbon, Portugal",
        method23: "Jordan",
        hijriMinusTwo: "−2 days",
        hijriMinusOne: "−1 day",
        hijriNoAdjustment: "No change",
        hijriPlusOne: "+1 day",
        hijriPlusTwo: "+2 days",
        hijriAdjustmentInfo: "Shift the Hijri date to match your local calendar. Prayer times stay the same. If an adjusted date is unavailable, choose No change to show the original date.",
        settings: "Settings",
        timeForPrayer: "Time for",
        prayerAlertInfo: "Fajr uses an alarm, and the other prayers use notifications. To make Fajr ring, turn off Do Not Disturb and Sleep Mode on your watch.",
        fajrSystemModeWarning: "Fajr alarm blocked.\nPlease turn off Sleep Mode and Do Not Disturb in watch system settings.",
        testFajrAlarm: "Test Fajr Alarm",
        testAlarmScheduled: "Starting alarm…",
        testPrayerNotification: "Test Notification",
        testNotificationScheduled: "Sending notification…",
        location: "Location",
        autoDetect: "Auto detect",
        addCitiesInZepp: "Add up to 5 cities in the Zepp app",
        scanToDonate: "Scan to donate securely",
        schoolShafaei: "Shafaei",
        schoolHanafi: "Hanafi",
        schoolInfo: "Sets the juristic school used for Asr only. Shafaei: shadow equals object height. Hanafi: shadow is twice object height.",
        helpIntro:
            "This app detects your location and fetches accurate local prayer times.\n\n" +
            "For the best results:\n" +
            "• Connect to Wi-Fi\n" +
            "• Disconnect from VPN\n" +
            "• Turn off iCloud Private\n" +
            "  Relay on iPhone",
        helpCalculation:
            "Prayer times use the calculation method chosen in Settings. Local official timetables may differ.\n\n" +
            "Asr time follows the selected school. Shafaei begins when an object's shadow equals its height; Hanafi begins at twice its height.",
        noPrayerData: "No prayer data",
        tapSetupPrayerTimes: "Tap to set up Prayer Times",
        tapSetupPrayerTimesTwoLine: "Tap to set up\nPrayer Times",
    },
    farsi: {
        timeFormat24: "۲۴ ساعته",
        timeFormat12: "۱۲ ساعته (AM/PM)",
        timeFormatInfo: "نحوه نمایش اوقات نماز را انتخاب کنید.",
        currentPrayer: "نماز فعلی",
        nextPrayer: "نماز بعدی",
        prayerHighlightInfo: "نمازی را که در صفحه اصلی برجسته می‌شود انتخاب کنید.",
        methodInfo: "اوقات شرعی تقویم رسمی محلی ممکن است متفاوت باشد.",
        method3: "اتحادیه جهانی مسلمانان (پیش‌فرض)",
        method2: "آمریکای شمالی (ISNA)",
        method5: "سازمان نقشه‌برداری مصر",
        method4: "ام‌القری، مکه",
        method1: "کراچی",
        method7: "دانشگاه تهران",
        method0: "شیعه اثناعشری",
        method8: "خلیج فارس",
        method9: "کویت",
        method10: "قطر",
        method11: "سنگاپور",
        method12: "فرانسه",
        method13: "ترکیه (آزمایشی)",
        method14: "روسیه",
        method15: "کمیته رؤیت هلال",
        method16: "دبی (آزمایشی)",
        method17: "مالزی",
        method18: "تونس",
        method19: "الجزایر",
        method20: "اندونزی",
        method21: "مراکش",
        method22: "لیسبون، پرتغال",
        method23: "اردن",
        hijriMinusTwo: "۲ روز قبل",
        hijriMinusOne: "۱ روز قبل",
        hijriNoAdjustment: "بدون تغییر",
        hijriPlusOne: "۱ روز بعد",
        hijriPlusTwo: "۲ روز بعد",
        hijriAdjustmentInfo: "تاریخ قمری را با تقویم محلی خود هماهنگ کنید. اوقات شرعی تغییر نمی‌کند. اگر تاریخ تنظیم‌شده موجود نیست، برای نمایش تاریخ اصلی «بدون تغییر» را انتخاب کنید.",
        settings: "تنظیمات",
        timeForPrayer: "نماز",
        prayerAlertInfo: "برای اذان صبح از زنگ استفاده می‌شود و برای بقیه نمازها اعلان ارسال می‌شود. برای زنگ خوردن اذان صبح، حالت »مزاحم نشوید« و »حالت خواب« را در ساعت خود خاموش کنید.",
        fajrSystemModeWarning: "برای فعال شدن زنگ نماز صبح، حالت »مزاحم نشوید« و »خواب« را در تنظیمات ساعت غیر فعال کنید.",
        testFajrAlarm: "آزمایش هشدار صبح",
        testAlarmScheduled: "در حال اجرای هشدار…",
        testPrayerNotification: "آزمایش اعلان",
        testNotificationScheduled: "در حال ارسال اعلان…",
        location: "موقعیت",
        autoDetect: "تشخیص خودکار",
        // Keep the sentence RTL while isolating the Latin brand name as LTR.
        addCitiesInZepp: "\u2067می‌توانید تا ۵ شهر در برنامه \u2066Zepp\u2069 اضافه کنید\u2069",
        scanToDonate: "برای حمایت اسکن کنید",
        schoolShafaei: "شافعی",
        schoolHanafi: "حنفی",
        schoolInfo: "این گزینه فقط مبنای محاسبه وقت عصر را مشخص می‌کند. شافعی: وقتی سایه به اندازه ارتفاع جسم است. حنفی: وقتی سایه دو برابر ارتفاع جسم است.",
        helpIntro:
            "این برنامه موقعیت شما را تشخیص می‌دهد و اوقات شرعی دقیق محلی را دریافت می‌کند.\n\n" +
            "برای بهترین نتیجه:\n" +
            "• به Wi-Fi وصل شوید\n" +
            "• VPN را قطع کنید\n" +
            "• iCloud Private Relay را در iPhone خاموش کنید",
        helpCalculation:
            "اوقات شرعی با روش انتخاب‌شده در تنظیمات محاسبه می‌شود. تقویم رسمی محلی ممکن است متفاوت باشد.\n\n" +
            "وقت عصر بر اساس مذهب انتخاب‌شده است؛ شافعی وقتی سایه جسم برابر ارتفاع آن شود و حنفی وقتی دو برابر شود.",
        noPrayerData: "داده اوقات شرعی نیست",
        tapSetupPrayerTimes: "برای تنظیم اوقات شرعی لمس کنید",
        tapSetupPrayerTimesTwoLine: "برای تنظیم\nاوقات شرعی لمس کنید",
    },
    arabic: {
        timeFormat24: "24 ساعة",
        timeFormat12: "12 ساعة (AM/PM)",
        timeFormatInfo: "اختر طريقة عرض أوقات الصلاة.",
        currentPrayer: "الصلاة الحالية",
        nextPrayer: "الصلاة القادمة",
        prayerHighlightInfo: "اختر الصلاة التي تريد تمييزها في الشاشة الرئيسية.",
        methodInfo: "قد تختلف مواقيت الصلاة الرسمية المحلية.",
        method3: "رابطة العالم الإسلامي (الافتراضي)",
        method2: "أمريكا الشمالية (ISNA)",
        method5: "الهيئة المصرية للمساحة",
        method4: "أم القرى، مكة",
        method1: "كراتشي",
        method7: "جامعة طهران",
        method0: "الشيعة الاثنا عشرية",
        method8: "الخليج الفارسي",
        method9: "الكويت",
        method10: "قطر",
        method11: "سنغافورة",
        method12: "فرنسا",
        method13: "تركيا (تجريبي)",
        method14: "روسيا",
        method15: "لجنة رؤية الهلال",
        method16: "دبي (تجريبي)",
        method17: "ماليزيا",
        method18: "تونس",
        method19: "الجزائر",
        method20: "إندونيسيا",
        method21: "المغرب",
        method22: "لشبونة، البرتغال",
        method23: "الأردن",
        hijriMinusTwo: "قبل يومين",
        hijriMinusOne: "قبل يوم",
        hijriNoAdjustment: "بدون تعديل",
        hijriPlusOne: "بعد يوم",
        hijriPlusTwo: "بعد يومين",
        hijriAdjustmentInfo: "عدّل التاريخ الهجري ليتوافق مع تقويمك المحلي. لا تتغير أوقات الصلاة. إذا لم يتوفر التاريخ المعدّل، اختر «بدون تعديل» لعرض التاريخ الأصلي.",
        settings: "الإعدادات",
        timeForPrayer: "الصلاة",
        prayerAlertInfo: "يُستخدم الرنين لأذان الفجر، وتُرسل إشعارات لبقية الصلوات. لكي يرن أذان الفجر، أوقف وضع »عدم الإزعاج« و»وضع النوم« في ساعتك.",
        fajrSystemModeWarning: "لتفعيل رنين صلاة الفجر، أوقف وضع »عدم الإزعاج« و»النوم« من إعدادات الساعة.",
        testFajrAlarm: "اختبار منبّه الفجر",
        testAlarmScheduled: "جارٍ تشغيل المنبّه…",
        testPrayerNotification: "اختبار الإشعار",
        testNotificationScheduled: "جارٍ إرسال الإشعار…",
        location: "الموقع",
        autoDetect: "تحديد تلقائي",
        // Keep the sentence RTL while isolating the Latin brand name as LTR.
        addCitiesInZepp: "\u2067يمكنك إضافة ما يصل إلى 5 مدن في تطبيق \u2066Zepp\u2069\u2069",
        scanToDonate: "امسح الرمز للتبرع بأمان",
        schoolShafaei: "شافعي",
        schoolHanafi: "حنفي",
        schoolInfo: "هذا الخيار يخص حساب وقت العصر فقط. الشافعي: عندما يساوي الظل طول الجسم. الحنفي: عندما يبلغ الظل ضعف طول الجسم.",
        helpIntro:
            "يكتشف هذا التطبيق موقعك ويجلب مواقيت الصلاة المحلية بدقة.\n\n" +
            "لأفضل النتائج:\n" +
            "• اتصل بشبكة Wi-Fi\n" +
            "• افصل VPN\n" +
            "• أوقف iCloud Private Relay على iPhone",
        helpCalculation:
            "تُحسب المواقيت بالطريقة المختارة في الإعدادات. قد تختلف المواقيت الرسمية المحلية.\n\n" +
            "يتبع وقت العصر المذهب المختار؛ الشافعي عندما يصبح ظل الجسم مساوياً لطوله، والحنفي عندما يصبح ضعف طوله.",
        noPrayerData: "لا توجد بيانات للصلاة",
        tapSetupPrayerTimes: "اضغط لإعداد مواقيت الصلاة",
        tapSetupPrayerTimesTwoLine: "اضغط لإعداد\nمواقيت الصلاة",
    },
    indonesian, turkish, urdu, malay, bengali, french, russian,
};

export function t(key, language = getAppLanguage()) {
    const locale = getTextLanguage(language);
    const text = PRAYER_VIBRATION_TRANSLATIONS[locale][key] ||
        ADHKAR_TRANSLATIONS[locale][key] || DETAIL_TRANSLATIONS[locale][key] ||
        DETAIL_TRANSLATIONS.english[key];
    return text ? localizeDigits(text, language) : displayText(key, language);
}
