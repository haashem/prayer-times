import { localStorage } from "@zos/storage";

export function getAppCache() {
  try {
    const app = getApp();
    return app && app._options ? app._options.globalData : null;
  } catch (e) {
    return null;
  }
}

// Watch pages are rebuilt on Back. Their preference reads can share app memory.
// Widgets have a separate lifetime and read display settings from storage on resume.
export const appPreferences = {
  getItem(key) {
    const cache = getAppCache();
    if (!cache) return localStorage.getItem(key);
    const values = cache.preferences || (cache.preferences = {});
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      values[key] = localStorage.getItem(key);
    }
    return values[key];
  },

  setItem(key, value) {
    localStorage.setItem(key, value);
    const cache = getAppCache();
    if (cache && cache.preferences) cache.preferences[key] = value;
  },
};
