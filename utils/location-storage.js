import { localStorage } from "@zos/storage";
import { PRAYER_CACHE_KEY, PRAYER_TODAY_CACHE_KEY } from "./prayer-cache";
import { deferPrayerNotificationScheduleInvalidation } from "./prayer-notifications";

const LOCATION_SETTINGS_KEY = "locationSettingsV1";

export function getAppCache() {
  try {
    const app = getApp();
    return app && app._options ? app._options.globalData : null;
  } catch (e) {
    return null;
  }
}

export function getLocationKey(location) {
  if (!location) return "";
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  if (!isFinite(latitude) || !isFinite(longitude)) return "";
  return latitude.toFixed(5) + "," + longitude.toFixed(5);
}

function normalizeLocationSettings(result) {
  const source = result || {};
  const cities = Array.isArray(source.cities)
    ? source.cities
        .filter((city) => city && city.name && getLocationKey(city))
        .slice(0, 5)
    : [];
  const requestedDefault = source.defaultCityKey || "auto";
  const defaultCityKey = cities.some((city) => getLocationKey(city) === requestedDefault)
    ? requestedDefault
    : "auto";
  return { cities, defaultCityKey };
}

export function saveLocationSettings(result) {
  const settings = normalizeLocationSettings(result);
  const json = JSON.stringify(settings);
  const cache = getAppCache();
  if (!cache || cache.locationSettingsJson !== json) {
    localStorage.setItem(LOCATION_SETTINGS_KEY, json);
    if (cache) cache.locationSettingsJson = json;
  }
  return settings;
}

export function readLocationSettings() {
  try {
    const stored = localStorage.getItem(LOCATION_SETTINGS_KEY);
    if (!stored) return null;
    return normalizeLocationSettings(
      typeof stored === "string" ? JSON.parse(stored) : stored
    );
  } catch (e) {
    return null;
  }
}

export function readStoredLocation() {
  const appCache = getAppCache();
  if (appCache && appCache.location) return appCache.location;

  try {
    const stored = localStorage.getItem("location");
    const location = stored
      ? (typeof stored === "string" ? JSON.parse(stored) : stored)
      : null;
    if (appCache) appCache.location = location;
    return location;
  } catch (e) {
    return null;
  }
}

export function clearPrayerCaches() {
  localStorage.removeItem(PRAYER_CACHE_KEY);
  localStorage.removeItem(PRAYER_TODAY_CACHE_KEY);

  const appCache = getAppCache();
  if (appCache) {
    appCache.prayerCache = null;
    appCache.prayerData = null;
    appCache.prayerDayKey = null;
  }
  deferPrayerNotificationScheduleInvalidation();
}

export function persistLocation(location, mode, defaultCityKey) {
  const appCache = getAppCache();
  const saved = appCache && appCache.savedLocationSelection;
  const json = location ? JSON.stringify(location) : null;
  if (saved && saved.json === json && saved.mode === mode && saved.defaultCityKey === defaultCityKey) return false;

  const previousLocation = readStoredLocation();
  const previousKey = getLocationKey(previousLocation);
  const nextKey = getLocationKey(location);
  const changed = previousKey !== nextKey || Boolean(previousLocation) !== Boolean(location);

  if (appCache) appCache.savedLocationSelection = null;
  localStorage.setItem("locationMode", mode);
  localStorage.setItem("defaultCityKey", defaultCityKey);
  if (location) localStorage.setItem("location", json);
  else localStorage.removeItem("location");

  if (changed) clearPrayerCaches();
  if (appCache) {
    appCache.location = location || null;
    appCache.savedLocationSelection = { json, mode, defaultCityKey };
  }
  return changed;
}

export function persistLocationChoice(city, defaultCityKey) {
  const previousDefaultCityKey = localStorage.getItem("defaultCityKey") || "auto";
  let location = null;
  if (city) {
    location = {
      city: city.name,
      country: "",
      latitude: city.latitude,
      longitude: city.longitude,
    };
  } else if (defaultCityKey === "auto" && previousDefaultCityKey === "auto") {
    location = readStoredLocation();
  }
  const changed = persistLocation(
    location,
    defaultCityKey === "auto" ? "auto" : "city",
    defaultCityKey
  );
  const settings = readLocationSettings();
  if (settings) saveLocationSettings({ ...settings, defaultCityKey });
  return changed;
}

export function getPersistedLocationSelection() {
  const location = readStoredLocation();
  if (!location) return null;
  const cache = getAppCache();
  const saved = cache && cache.savedLocationSelection;
  return {
    location,
    mode: saved ? saved.mode : localStorage.getItem("locationMode") || "auto",
    defaultCityKey: saved ? saved.defaultCityKey : localStorage.getItem("defaultCityKey") || "auto",
  };
}

export function getConfiguredLocationSelection(result) {
  const settings = normalizeLocationSettings(result);
  const cities = settings.cities;
  const defaultCityKey = settings.defaultCityKey;
  const city = cities.find((item) => getLocationKey(item) === defaultCityKey);

  if (city) {
    return {
      location: {
        city: city.name,
        country: "",
        latitude: city.latitude,
        longitude: city.longitude,
      },
      mode: "city",
      defaultCityKey,
    };
  }

  const persisted = getPersistedLocationSelection();
  if (persisted && persisted.mode !== "city") {
    return { ...persisted, mode: "auto", defaultCityKey: "auto" };
  }
  return null;
}
