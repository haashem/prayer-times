import { getTextLanguage } from "./display-i18n";

const PROMPTS = {
    english: "Tap to set up\nPrayer Times",
    farsi: "برای تنظیم\nاوقات شرعی لمس کنید",
    arabic: "اضغط لإعداد\nمواقيت الصلاة",
    bengali: "নামাজের সময় সেট করতে\nট্যাপ করুন",
    french: "Touchez pour configurer\nHeures de Prière",
    indonesian: "Ketuk untuk mengatur\nWaktu Salat",
    malay: "Ketik untuk menetapkan\nWaktu Solat",
    russian: "Нажмите для настройки\nвремени намаза",
    turkish: "Namaz Vakitleri'ni\nayarlamak için dokunun",
    urdu: "اوقاتِ نماز ترتیب دینے\nکے لیے چھوئیں",
};

export function getWidgetSetupText(language, twoLines) {
    const prompt = PROMPTS[getTextLanguage(language)] || PROMPTS.english;
    return twoLines ? prompt : prompt.replace("\n", " ");
}
