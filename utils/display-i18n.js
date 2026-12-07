// Home and Settings load this catalog on every entry. The full catalog in
// i18n.js also includes the translations used inside individual settings pages.
import { localStorage } from "@zos/storage";
import { appPreferences } from "./app-preferences";
import { getDisplayHijriDate } from "./hijri-settings";

import indonesian from "./locales/indonesian";
import turkish from "./locales/turkish";
import urdu from "./locales/urdu";
import malay from "./locales/malay";
import bengali from "./locales/bengali";
import french from "./locales/french";
import russian from "./locales/russian";

// Locale metadata also drives the language picker and formatting.
const ADDITIONAL_LOCALES = { indonesian, turkish, urdu, malay, bengali, french, russian };

export const APP_LANGUAGE_KEY = "appLanguage";
export const DEFAULT_LANGUAGE = "english";

export const LANGUAGE_OPTIONS = [
    { value: "farsi", label: "فارسی" },
    { value: "arabic", label: "العربية" },
    { value: "arabic-latin", label: "العربية (123)" },
    { value: "english", label: "English" },
    ...Object.keys(ADDITIONAL_LOCALES).map((value) => ({ value, label: ADDITIONAL_LOCALES[value].label })),
];

let cachedAppLanguage = null;

const TRANSLATIONS = {
    english: {
        timeFormat: "Time format",
        prayerHighlight: "Prayer Highlight",
        hijriAdjustment: "Hijri Date Adjustment",
        hijriDateUnavailable: "Date unavailable",
        appName: "Prayer Times",
        help: "Help",
        adhkar: "Adhkar",
        prayerAlerts: "Prayer Alerts",
        prayerNotificationTitle: "{prayer} Prayer",
        am: "AM",
        pm: "PM",
        selectLanguage: "Language",
        contactUs: "Contact Us",
        supportDeveloper: "Support the Developer",
        calculationMethod: "Calculation Method",
        school: "School",
        detectingLocation: "Detecting location...",
        loadingPrayerTimes: "Loading prayer times...",
        locationDetectionFailed: "Location detection failed",
        checkPhoneConnection: "Check watch is connected to phone",
        noDataToday: "No data for today",
        failedLoadData: "Failed to load data",
        networkError: "Network error. Check connection.",
        qiblaCalibrate: "Rotate your wrist in a figure-8 to calibrate the compass",
        qiblaNoData: "No location data.\nOpen the app first to detect your city.",
        hourUnit: "h",
        minuteUnit: "m",
    },
    farsi: {
        timeFormat: "قالب زمان",
        prayerHighlight: "برجسته‌سازی نماز",
        hijriAdjustment: "تنظیم تاریخ قمری",
        hijriDateUnavailable: "تاریخ موجود نیست",
        appName: "اوقات شرعی",
        help: "راهنما",
        adhkar: "اذکار",
        prayerAlerts: "اعلان‌های نماز",
        prayerNotificationTitle: "نماز {prayer}",
        am: "ق.ظ",
        pm: "ب.ظ",
        selectLanguage: "انتخاب زبان",
        contactUs: "تماس با ما",
        supportDeveloper: "حمایت از توسعه‌دهنده",
        calculationMethod: "روش محاسبه",
        school: "مبنای عصر",
        detectingLocation: "در حال تشخیص موقعیت...",
        loadingPrayerTimes: "در حال دریافت اوقات شرعی...",
        locationDetectionFailed: "تشخیص موقعیت ناموفق بود",
        checkPhoneConnection: "اتصال ساعت به گوشی را بررسی کنید",
        noDataToday: "داده‌ای برای امروز نیست",
        failedLoadData: "دریافت داده ناموفق بود",
        networkError: "خطای شبکه. اتصال را بررسی کنید.",
        qiblaCalibrate: "برای کالیبره کردن قطب‌نما، مچ خود را به شکل ∞ حرکت دهید",
        qiblaNoData: "داده موقعیت وجود ندارد.\nابتدا برنامه را باز کنید تا شهر شما تشخیص داده شود.",
        hourUnit: "ساعت",
        minuteUnit: "دقیقه",
    },
    arabic: {
        timeFormat: "تنسيق الوقت",
        prayerHighlight: "تمييز الصلاة",
        hijriAdjustment: "تعديل التاريخ الهجري",
        hijriDateUnavailable: "التاريخ غير متوفر",
        appName: "مواقيت الصلاة",
        help: "المساعدة",
        adhkar: "الأذكار",
        prayerAlerts: "تنبيهات الصلاة",
        prayerNotificationTitle: "صلاة {prayer}",
        am: "ص",
        pm: "م",
        selectLanguage: "اختيار اللغة",
        contactUs: "اتصل بنا",
        supportDeveloper: "ادعم المطور",
        calculationMethod: "طريقة الحساب",
        school: "المذهب",
        detectingLocation: "جارٍ تحديد الموقع...",
        loadingPrayerTimes: "جارٍ تحميل مواقيت الصلاة...",
        locationDetectionFailed: "فشل تحديد الموقع",
        checkPhoneConnection: "تحقق من اتصال الساعة بالهاتف",
        noDataToday: "لا توجد بيانات لليوم",
        failedLoadData: "فشل تحميل البيانات",
        networkError: "خطأ في الشبكة. تحقق من الاتصال.",
        qiblaCalibrate: "حرّك معصمك على شكل ∞ لمعايرة البوصلة",
        qiblaNoData: "لا توجد بيانات موقع.\nافتح التطبيق أولاً لتحديد مدينتك.",
        hourUnit: "ساعة",
        minuteUnit: "دقيقة",
    },
};

const PRAYER_LABELS = {
    english: {
        Fajr: "Fajr",
        Sunrise: "Sunrise",
        Dhuhr: "Dhuhr",
        Asr: "Asr",
        Maghrib: "Maghrib",
        Isha: "Isha",
    },
    farsi: {
        Fajr: "صبح",
        Sunrise: "طلوع",
        Dhuhr: "ظهر",
        Asr: "عصر",
        Maghrib: "مغرب",
        Isha: "عشا",
    },
    arabic: {
        Fajr: "الفجر",
        Sunrise: "الشروق",
        Dhuhr: "الظهر",
        Asr: "العصر",
        Maghrib: "المغرب",
        Isha: "العشاء",
    },
};

const HIJRI_MONTHS = {
    farsi: [
        "محرم",
        "صفر",
        "ربیع‌الاول",
        "ربیع‌الثانی",
        "جمادی‌الاول",
        "جمادی‌الثانی",
        "رجب",
        "شعبان",
        "رمضان",
        "شوال",
        "ذی‌القعده",
        "ذی‌الحجه",
    ],
    arabic: [
        "محرم",
        "صفر",
        "ربيع الأول",
        "ربيع الآخر",
        "جمادى الأولى",
        "جمادى الآخرة",
        "رجب",
        "شعبان",
        "رمضان",
        "شوال",
        "ذو القعدة",
        "ذو الحجة",
    ],
};

const LOCAL_DIGITS = {
    farsi: ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"],
    arabic: ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"],
};

for (const language of Object.keys(ADDITIONAL_LOCALES)) {
    const locale = ADDITIONAL_LOCALES[language];
    TRANSLATIONS[language] = locale.translations;
    PRAYER_LABELS[language] = locale.prayers;
    HIJRI_MONTHS[language] = locale.months;
    if (locale.digits) LOCAL_DIGITS[language] = locale.digits;
}

const HIJRI_MONTH_EN_TO_INDEX = {
    muharram: 1,
    safar: 2,
    "rabi al awwal": 3,
    "rabi al thani": 4,
    "jumada al ula": 5,
    "jumada al awwal": 5,
    "jumada al akhirah": 6,
    "jumada al thani": 6,
    rajab: 7,
    shaban: 8,
    ramadan: 9,
    shawwal: 10,
    "dhu al qidah": 11,
    "dhu al qadah": 11,
    "dhu al hijjah": 12,
};

function normalizeMonthName(name) {
    const text = String(name || "").toLowerCase();
    const normalized = typeof text.normalize === "function" ? text.normalize("NFD") : text;
    return normalized
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z]+/g, " ")
        .trim();
}

function getHijriDateParts(hijri) {
    const dateParts = hijri && hijri.date ? String(hijri.date).split("-") : [];
    return {
        day: hijri && hijri.day ? hijri.day : dateParts[0],
        month: dateParts[1],
        year: hijri && hijri.year ? hijri.year : dateParts[2],
    };
}

function getHijriMonthNumber(hijri) {
    if (!hijri) return 0;
    if (hijri.month && hijri.month.number) {
        return Number(hijri.month.number);
    }

    const parts = getHijriDateParts(hijri);
    if (parts.month) {
        return Number(parts.month);
    }

    if (hijri.month && hijri.month.en) {
        return HIJRI_MONTH_EN_TO_INDEX[normalizeMonthName(hijri.month.en)] || 0;
    }

    return 0;
}

export function normalizeLanguage(language) {
    return typeof language === "string" &&
        (language === "arabic-latin" || Object.prototype.hasOwnProperty.call(TRANSLATIONS, language))
        ? language : DEFAULT_LANGUAGE;
}

// Share Arabic wording and layout while retaining the selected numeral style.
export function getTextLanguage(language) {
    const normalized = normalizeLanguage(language);
    return normalized === "arabic-latin" ? "arabic" : normalized;
}

export function getAppLanguage() {
    if (cachedAppLanguage !== null) {
        return cachedAppLanguage;
    }

    return refreshAppLanguage();
}

export function refreshAppLanguage(storage = localStorage) {
    try {
        cachedAppLanguage = normalizeLanguage(storage.getItem(APP_LANGUAGE_KEY));
    } catch (e) {
        cachedAppLanguage = DEFAULT_LANGUAGE;
    }
    return cachedAppLanguage;
}

export function setAppLanguage(language) {
    const normalized = normalizeLanguage(language);
    if (cachedAppLanguage !== normalized) {
        appPreferences.setItem(APP_LANGUAGE_KEY, normalized);
        cachedAppLanguage = normalized;
    }
    return normalized;
}

export function isRtl(language = getAppLanguage()) {
    const normalized = getTextLanguage(language);
    return normalized === "farsi" || normalized === "arabic" ||
        !!(ADDITIONAL_LOCALES[normalized] && ADDITIONAL_LOCALES[normalized].rtl);
}

export function t(key, language = getAppLanguage()) {
    const textLanguage = getTextLanguage(language);
    const text = (
        (TRANSLATIONS[textLanguage] && TRANSLATIONS[textLanguage][key]) ||
        TRANSLATIONS[DEFAULT_LANGUAGE][key] ||
        key
    );
    return localizeDigits(text, language);
}

export function getPrayerLabel(key, language = getAppLanguage()) {
    const normalized = getTextLanguage(language);
    return (
        (PRAYER_LABELS[normalized] && PRAYER_LABELS[normalized][key]) ||
        PRAYER_LABELS[DEFAULT_LANGUAGE][key] ||
        key
    );
}

export function localizeDigits(value, language = getAppLanguage()) {
    const normalized = normalizeLanguage(language);
    const digits = LOCAL_DIGITS[normalized];
    const text = String(value);
    if (!digits) return text;
    return text.replace(/[0-9]/g, (digit) => digits[Number(digit)]);
}

export function formatRemaining(totalMinutes, language = getAppLanguage()) {
    const normalized = normalizeLanguage(language);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const minute = t("minuteUnit", normalized);
    const hour = normalized === "urdu" && hours === 1 ? "گھنٹہ" : t("hourUnit", normalized);

    if (totalMinutes < 60) {
        return normalized === "english"
            ? `${localizeDigits(totalMinutes, normalized)}${minute}`
            : `${localizeDigits(totalMinutes, normalized)} ${minute}`;
    }

    const hourText = normalized === "english"
        ? `${localizeDigits(hours, normalized)}${hour}`
        : `${localizeDigits(hours, normalized)} ${hour}`;
    const minuteText = normalized === "english"
        ? `${localizeDigits(minutes, normalized)}${minute}`
        : `${localizeDigits(minutes, normalized)} ${minute}`;

    if (minutes === 0) return hourText;
    const locale = ADDITIONAL_LOCALES[normalized];
    const separator = locale ? (locale.separator || " ") : normalized === "english" ? " " : " و ";
    return `${hourText}${separator}${minuteText}`;
}

export function formatRelativeRemaining(remainingMinutes, language = getAppLanguage()) {
    const normalized = normalizeLanguage(language);
    const remaining = formatRemaining(remainingMinutes, normalized);

    const locale = ADDITIONAL_LOCALES[normalized];
    if (locale) return locale.relative.replace("{remaining}", remaining);
    if (normalized === "farsi") return `${remaining} مانده`;
    if (getTextLanguage(normalized) === "arabic") return `باقي ${remaining}`;
    return `in ${remaining}`;
}

export function formatNextPrayer(label, remainingMinutes, language = getAppLanguage()) {
    const normalized = normalizeLanguage(language);
    const locale = ADDITIONAL_LOCALES[normalized];
    if (locale) {
        return locale.next.replace("{label}", label).replace("{remaining}", formatRemaining(remainingMinutes, normalized));
    }
    if (!isRtl(normalized)) {
        return `${formatRemaining(remainingMinutes, normalized)} to ${label}`;
    }

    const hours = Math.floor(remainingMinutes / 60);
    const minutes = remainingMinutes % 60;
    const remaining = hours > 0
        ? `${localizeDigits(hours, normalized)}" ${localizeDigits(minutes, normalized)}'`
        : `${localizeDigits(minutes, normalized)} ${t("minuteUnit", normalized)}`;

    if (normalized === "farsi") return `${remaining} تا ${label}`;
    if (getTextLanguage(normalized) === "arabic") return `${remaining} حتى ${label}`;
    return "";
}

export function formatHijriDate(hijri, language = getAppLanguage(), monthCache) {
    if (!hijri) return "";
    hijri = getDisplayHijriDate(hijri, monthCache);
    if (!hijri) return t("hijriDateUnavailable", language);
    const normalized = normalizeLanguage(language);
    const parts = getHijriDateParts(hijri);
    const monthNumber = getHijriMonthNumber(hijri);
    let month = hijri.month && hijri.month.en;

    if (getTextLanguage(normalized) === "arabic") {
        month = (hijri.month && hijri.month.ar) || (HIJRI_MONTHS.arabic && HIJRI_MONTHS.arabic[monthNumber - 1]);
    } else if (HIJRI_MONTHS[normalized]) {
        month = HIJRI_MONTHS[normalized][monthNumber - 1];
    }

    return month && parts.day && parts.year
        ? `${localizeDigits(parts.day, normalized)} ${month} ${localizeDigits(parts.year, normalized)}`
        : "";
}
