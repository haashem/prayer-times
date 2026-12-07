import { localStorage } from "@zos/storage";
import { PRAYER_KEYS } from "./prayer-cache";
import { appPreferences } from "./app-preferences";

export const PRAYER_HIGHLIGHT_KEY = "prayerHighlight";
export const HIGHLIGHT_OPTIONS = [
    { value: "current", labelKey: "currentPrayer" },
    { value: "next", labelKey: "nextPrayer" },
];
const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export function getPrayerHighlight(storage = localStorage) {
    try {
        return storage.getItem(PRAYER_HIGHLIGHT_KEY) === "next" ? "next" : "current";
    } catch (e) {
        return "current";
    }
}

export function setPrayerHighlight(value) {
    const mode = value === "next" ? "next" : "current";
    appPreferences.setItem(PRAYER_HIGHLIGHT_KEY, mode);
    return mode;
}

function timeToMinutes(value) {
    const parts = String(value || "").split(":");
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

export function getNextPrayerInfo({ today, tomorrow }, nowMinutes) {
    for (const key of PRAYER_KEYS) {
        const time = today.timings[key];
        const remainingMinutes = timeToMinutes(time) - nowMinutes;
        if (remainingMinutes > 0) return { key, time, remainingMinutes };
    }
    const time = (tomorrow && tomorrow.timings.Fajr) || today.timings.Fajr;
    return { key: "Fajr", time, remainingMinutes: 1440 - nowMinutes + timeToMinutes(time) };
}

export function getHighlightedPrayer(timings, nowMinutes, mode = getPrayerHighlight()) {
    // After sunrise, both modes point to Dhuhr until its start time.
    if (nowMinutes >= timeToMinutes(timings.Sunrise) && nowMinutes < timeToMinutes(timings.Dhuhr)) {
        return "Dhuhr";
    }
    const nextIndex = PRAYERS.findIndex((key) => {
        return timeToMinutes(timings[key]) > nowMinutes;
    });
    if (mode === "next") return PRAYERS[nextIndex < 0 ? 0 : nextIndex];
    return PRAYERS[nextIndex <= 0 ? PRAYERS.length - 1 : nextIndex - 1];
}
