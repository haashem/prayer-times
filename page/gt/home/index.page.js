import { ensureAdhkarSchedule } from "../../../utils/adhkar";
import { getPrayerTimeParts, getTimeFormat } from "../../../utils/time-format";
import { getHighlightedPrayer, getPrayerHighlight } from "../../../utils/prayer-highlight";
import { appPreferences, getAppCache } from "../../../utils/app-preferences";
import { createWidget, deleteWidget, widget, prop, event, setStatusBarVisible } from "@zos/ui";
import { setPageBrightTime } from "@zos/display";
import { push } from "@zos/router";
import {
  setScrollMode,
  swipeToIndex,
  SCROLL_MODE_SWIPER,
  SCROLL_ANIMATION_NONE,
} from "@zos/page";
import { Time } from "@zos/sensor";
import { log as Logger } from "@zos/utils";
import { SCREEN_SHAPE_SQUARE } from "@zos/device";
import { BasePage } from "@zeppos/zml/base-page";
import { createGridTextPainter, drawRoundedCell } from "../../../utils/prayer-grid-canvas";
import { createQiblaCompass } from "./qibla";
import { refreshAppLanguage, getPrayerLabel, isRtl, t } from "../../../utils/display-i18n";
import {
  getConfiguredLocationSelection,
  getLocationKey,
  getPersistedLocationSelection,
  persistLocation,
  readStoredLocation,
  saveLocationSettings,
} from "../../../utils/location-storage";
import {
  loadTodayPrayerData,
  storePrayerMonthCache,
} from "../../../utils/prayer-data-cache";
import { deferPrayerNotificationScheduleRefresh } from "../../../utils/prayer-notifications";
import { getPrayerCalculationSettings, applyPrayerCalculationSettings } from "../../../utils/prayer-settings";
import {
  DEVICE_WIDTH,
  DEVICE_HEIGHT,
  screenShape,
  deviceSource,
  COLORS,
  CITY_TEXT_STYLE,
  CITY_BG_STYLE,
  GRID_START_Y,
  GRID_START_X,
  GRID_COL_GAP,
  GRID_ROW_GAP,
  GRID_CELL_W,
  GRID_CELL_H,
  getHighlightedCellStyle,
  getPrayerLabelStyle,
  getPrayerTimeStyle,
  getPrayerPeriodStyle,
  NO_DATA_STYLE,
  HELP_ICON_STYLE,
  HELP_HIT_STYLE,
} from "zosLoader:./index.page.[pf].layout.js";

const logger = Logger.getLogger("prayer-times");

const GRID_BOUNDS = {
  x: GRID_START_X, y: GRID_START_Y,
  w: 2 * GRID_CELL_W + GRID_COL_GAP, h: 3 * GRID_CELL_H + 2 * GRID_ROW_GAP,
};

const BALANCE_DEVICE_SOURCES = [8519936, 8519937, 8519939];
const PRAYER_KEYS = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
// Zepp's standard page-switch animation is 300 ms. Cached content is already usable.
const PAGE_TRANSITION_MS = 300;

Page(
  BasePage({
    state: {
      location: null,
      loadingWidget: null,
      uiWidgets: [],
      renderedUI: null,
      // Page groups
      prayerContainer: null,
      qiblaContainer: null,
      // Qibla compass module
      qibla: null,
      qiblaVisible: false,
      startupTimer: null,
      locationSyncToken: 0,
      prayerRequestToken: 0,
      homeActive: false,
    },

    build() {
      logger.debug("prayer-times page build");
      this.state.homeActive = true;
      // Keep the screen bright while the user views prayer times.
      // Without this, AOD will dismiss the app back to the watch face.
      setPageBrightTime({ brightTime: 30000 });

      this.state.useCanvas = BALANCE_DEVICE_SOURCES.includes(deviceSource);

      // Hide system title bar on square watches to avoid overlay on app content.
      if (screenShape === SCREEN_SHAPE_SQUARE) {
        setStatusBarVisible(false);
      }

      this.configurePageScroll();

      // Page 0: Prayer Times
      this.state.prayerContainer = createWidget(widget.GROUP, {
        x: 0,
        y: 0,
        w: DEVICE_WIDTH,
        h: DEVICE_HEIGHT,
      });

      // Give the page a drawable extent of two screens even before the
      // compass is built. An empty GROUP alone didn't expose it on Balance.
      const qiblaBounds = { x: 0, y: DEVICE_HEIGHT, w: DEVICE_WIDTH, h: DEVICE_HEIGHT };
      createWidget(widget.FILL_RECT, { ...qiblaBounds, color: COLORS.background });
      this.state.qiblaContainer = createWidget(widget.GROUP, qiblaBounds);
      this.restorePrayerTimes();
      createWidget(widget.PAGE_SCROLLBAR);
    },

    restorePrayerTimes() {
      const calculation = getPrayerCalculationSettings();
      applyPrayerCalculationSettings(calculation);
      this.state.location = readStoredLocation();
      const storedTodayData = loadTodayPrayerData(this.state.location, calculation);
      if (storedTodayData) {
        this.clearLoading();
        this.renderUI(storedTodayData);
      } else {
        const selection = this.state.location && getPersistedLocationSelection();
        this.showLoading(t(this.getLocationLoadingKey(selection)));
      }

      this.scheduleHomeRefresh(Boolean(storedTodayData));
    },

    scheduleHomeRefresh(hasPrayerTimes) {
      this.state.startupTimer = setTimeout(() => {
        this.state.startupTimer = null;
        ensureAdhkarSchedule();
        this.initializeLocationSelection();
      }, hasPrayerTimes ? PAGE_TRANSITION_MS : 0);
    },

    configurePageScroll() {
      setScrollMode({
        mode: SCROLL_MODE_SWIPER,
        options: {
          height: DEVICE_HEIGHT,
          count: 2,
          modeParams: {
            crown_enable: true,
            on_page: (pageIndex) => {
              if (!this.state.homeActive) return;
              setPageBrightTime({ brightTime: pageIndex === 1 ? 60000 : 30000 });
              this.state.qiblaVisible = pageIndex === 1;
              if (this.state.qiblaVisible) this.updateQibla();
              else if (this.state.qibla) this.state.qibla.stopCompass();
            },
          },
        },
      });
    },

    showPrayerPage() {
      setPageBrightTime({ brightTime: 30000 });
      this.state.qiblaVisible = false;
      if (this.state.qibla) this.state.qibla.stopCompass();
      swipeToIndex({ index: 0, animation: SCROLL_ANIMATION_NONE });
    },

    updateQibla() {
      if (!this.state.qiblaVisible) return;
      if (!this.state.qibla) {
        this.state.qibla = createQiblaCompass(this.state.qiblaContainer);
      }
      this.state.qibla.build(this.state.location);
      this.state.qibla.startCompass();
    },

    initializeLocationSelection() {
      const syncToken = ++this.state.locationSyncToken;
      this.request({ method: "GET_LOCATION_SETTINGS" })
        .then((data) => {
          if (syncToken !== this.state.locationSyncToken) return;
          const settings = saveLocationSettings(data && data.result);
          const selection = getConfiguredLocationSelection(settings);
          if (selection) {
            this.activateLocation(selection);
            return;
          }
          persistLocation(null, "auto", "auto");
          this.state.location = null;
          this.updateQibla();
          this.showLoading(t("detectingLocation"));
          this.detectLocation(syncToken);
        })
        .catch(() => {
          if (syncToken !== this.state.locationSyncToken) return;
          const selection = getPersistedLocationSelection();
          if (selection) {
            this.activateLocation(selection);
          } else {
            this.showLoading(t("detectingLocation"));
            this.detectLocation(syncToken);
          }
        });
    },

    activateLocation(selection) {
      const { location, mode, defaultCityKey } = selection;
      this.state.location = location;
      persistLocation(location, mode, defaultCityKey);

      const todayData = loadTodayPrayerData(location);
      if (todayData) {
        this.clearLoading();
        this.renderUI(todayData);
      } else {
        this.showLoading(t("loadingPrayerTimes"));
        this.fetchFromApi();
      }

      this.updateQibla();
    },

    showLoading(message) {
      if (this.state.loadingWidget) {
        this.state.loadingWidget.setProperty(prop.MORE, { text: message });
        return;
      }
      this.clearUI();
      const container = this.state.prayerContainer;
      this.state.loadingWidget = container.createWidget(widget.TEXT, {
        ...NO_DATA_STYLE,
        text: message,
        color: COLORS.subtitle,
      });
    },

    clearLoading() {
      if (this.state.loadingWidget) {
        deleteWidget(this.state.loadingWidget);
        this.state.loadingWidget = null;
      }
    },

    detectLocation(syncToken) {
      this.request({ method: "GET_PHONE_LOCATION" })
        .then((data) => {
          if (syncToken && syncToken !== this.state.locationSyncToken) return;
          if (data && data.result && data.result.valid) {
            const loc = {
              city: data.result.city,
              country: data.result.country,
              latitude: data.result.latitude,
              longitude: data.result.longitude,
            };
            this.activateLocation({ location: loc, mode: "auto", defaultCityKey: "auto" });
          } else {
            logger.error("Location detection failed");
            this.showLoading(t("locationDetectionFailed"));
          }
        })
        .catch((err) => {
          if (syncToken && syncToken !== this.state.locationSyncToken) return;
          logger.error("Location error: " + JSON.stringify(err));
          this.showLoading(t("checkPhoneConnection"));
        });
    },

    fetchFromApi() {
      const loc = this.state.location;
      if (!loc) return;
      const requestedLocationKey = getLocationKey(loc);
      const requestedSettings = getPrayerCalculationSettings();
      const requestToken = ++this.state.prayerRequestToken;
      const isCurrentRequest = () => {
        const selected = getPrayerCalculationSettings();
        return requestToken === this.state.prayerRequestToken &&
          requestedLocationKey === getLocationKey(this.state.location) &&
          selected.method === requestedSettings.method && selected.school === requestedSettings.school;
      };

      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Request timed out")), 15000)
      );

      Promise.race([
        this.request({
          method: "FETCH_PRAYER_TIMES",
          params: {
            latitude: loc.latitude,
            longitude: loc.longitude,
            ...requestedSettings,
          },
        }),
        timeout,
      ])
        .then((data) => {
          if (!isCurrentRequest()) return;
          if (data && data.result && data.result.code === 200 && data.result.cache) {
            storePrayerMonthCache(data.result.cache);
            deferPrayerNotificationScheduleRefresh();

            const todayData = loadTodayPrayerData(this.state.location);
            if (todayData) {
              this.clearLoading();
              this.renderUI(todayData);
            } else {
              this.showLoading(t("noDataToday"));
            }
          } else {
            logger.error("API response invalid");
            this.showLoading(t("failedLoadData"));
          }
        })
        .catch((err) => {
          if (!isCurrentRequest()) return;
          logger.error("Fetch error: " + (err && err.message ? err.message : JSON.stringify(err)));
          this.showLoading(t("networkError"));
        });
    },

    // ── Helpers ──

    getHighlightedPrayerIndex(todayData) {
      const time = new Time();
      const nowMinutes = time.getHours() * 60 + time.getMinutes();
      const mode = getPrayerHighlight(appPreferences);
      return PRAYER_KEYS.indexOf(getHighlightedPrayer(todayData.timings, nowMinutes, mode));
    },

    // ── Render ──

    trackWidget(w) {
      this.state.uiWidgets.push(w);
      return w;
    },

    clearUI() {
      for (const w of this.state.uiWidgets) {
        deleteWidget(w);
      }
      this.state.uiWidgets = [];
      this.state.renderedUI = null;
    },

    renderUI(todayData) {
      const cityName = this.state.location.city;
      const language = refreshAppLanguage(appPreferences);
      const timeFormat = getTimeFormat(appPreferences);
      const activePrayerIndex = this.getHighlightedPrayerIndex(todayData);
      const previous = this.state.renderedUI;
      if (previous && previous.data === todayData && previous.city === cityName &&
        previous.timeFormat === timeFormat && previous.language === language &&
        previous.activePrayerIndex === activePrayerIndex) return;

      this.clearUI();
      const container = this.state.prayerContainer;

      const cityBg = this.trackWidget(container.createWidget(widget.FILL_RECT, CITY_BG_STYLE));
      const cityText = this.trackWidget(container.createWidget(widget.TEXT, {
        ...CITY_TEXT_STYLE,
        text: cityName,
      }));

      // Press feedback + action on release
      const onCityDown = () => {
        cityBg.setProperty(prop.MORE, { alpha: 120 });
        cityText.setProperty(prop.MORE, { alpha: 120 });
      };
      const onCityReset = () => {
        cityBg.setProperty(prop.MORE, { alpha: 255 });
        cityText.setProperty(prop.MORE, { alpha: 255 });
      };
      const onCitySelect = () => {
        onCityReset();
        this.onLocationTap();
      };
      cityBg.addEventListener(event.CLICK_DOWN, onCityDown);
      cityBg.addEventListener(event.MOVE, onCityReset);
      cityBg.addEventListener(event.SELECT, onCitySelect);
      cityText.addEventListener(event.CLICK_DOWN, onCityDown);
      cityText.addEventListener(event.MOVE, onCityReset);
      cityText.addEventListener(event.SELECT, onCitySelect);

      // ── Prayer grid ──
      this.renderPrayerGrid(todayData, activePrayerIndex, timeFormat, language);
      this.state.renderedUI = { data: todayData, city: cityName, language, activePrayerIndex, timeFormat };
    },

    renderPrayerGrid(todayData, activePrayerIndex, timeFormat, language) {
      const container = this.state.prayerContainer;
      const rtl = isRtl(language);
      const canvas = this.state.useCanvas ? this.trackWidget(container.createWidget(widget.CANVAS, GRID_BOUNDS)) : null;
      const addNativeText = (style, text) => this.trackWidget(container.createWidget(widget.TEXT, { ...style, text }));
      const addText = canvas
        ? createGridTextPainter(canvas, getAppCache() || this.state, GRID_BOUNDS)
        : addNativeText;
      // Use native text shaping for Arabic, Farsi and Urdu labels on Balance.
      const addLabel = rtl ? addNativeText : addText;

      for (let i = 0; i < PRAYER_KEYS.length; i++) {
        const row = Math.floor(i / 2);
        const col = rtl ? 1 - (i % 2) : i % 2;
        const x = GRID_START_X + col * (GRID_CELL_W + GRID_COL_GAP);
        const y = GRID_START_Y + row * (GRID_CELL_H + GRID_ROW_GAP);
        const isActive = i === activePrayerIndex;
        const key = PRAYER_KEYS[i];
        const { time, period } = getPrayerTimeParts(todayData.timings[key], timeFormat, language);
        if (isActive) {
          const style = getHighlightedCellStyle(x, y);
          if (canvas) drawRoundedCell(canvas, style, GRID_BOUNDS);
          else this.trackWidget(container.createWidget(widget.FILL_RECT, style));
        }
        addLabel(getPrayerLabelStyle(x, y, isActive), getPrayerLabel(key, language));
        addText(getPrayerTimeStyle(x, y, isActive, timeFormat === "12"), time);
        if (period) addLabel(getPrayerPeriodStyle(x, y, isActive), period);
      }

      // Settings/help entry icon
      const helpHit = this.trackWidget(container.createWidget(widget.FILL_RECT, HELP_HIT_STYLE));
      const helpIcon = this.trackWidget(container.createWidget(widget.IMG, {
        ...HELP_ICON_STYLE,
        src: "image/ic_QA_40px.png",
      }));
      const onHelpDown = () => {
        helpIcon.setProperty(prop.MORE, { alpha: 120 });
      };
      const onHelpReset = () => {
        helpIcon.setProperty(prop.MORE, { alpha: 255 });
      };
      const onHelpSelect = () => {
        onHelpReset();
        push({
          url: "page/gt/settings/index.page",
          params: JSON.stringify({
            hijriDate: todayData && todayData.date && todayData.date.hijri,
          }),
        });
      };
      for (const target of [helpHit, helpIcon]) {
        target.addEventListener(event.CLICK_DOWN, onHelpDown);
        target.addEventListener(event.MOVE, onHelpReset);
        target.addEventListener(event.SELECT, onHelpSelect);
      }
    },

    onLocationTap() {
      push({ url: "page/gt/location/index.page" });
    },

    onCall(data) {
      if (!this.state.homeActive) return;
      if (data && data.type === "LOCATION_SETTINGS_CHANGED") {
        // The queued request will read the latest phone selection.
        if (this.state.startupTimer !== null) return;
        if (!data.key || data.key === "defaultCityKey") {
          this.showLoading(t("loadingPrayerTimes"));
        }
        if (this.state.qiblaVisible) this.showPrayerPage();
        this.initializeLocationSelection();
      }
    },

    getLocationLoadingKey(selection) {
      return selection && selection.mode === "city"
        ? "loadingPrayerTimes"
        : "detectingLocation";
    },

    onResume() {
      if (!this.state.prayerContainer || this.state.homeActive) return;
      this.state.homeActive = true;
      if (this.state.qiblaVisible) this.showPrayerPage();
      this.restorePrayerTimes();
    },

    onPause() {
      this.state.homeActive = false;
      this.state.prayerRequestToken++;
      this.state.locationSyncToken++;
      if (this.state.startupTimer !== null) {
        clearTimeout(this.state.startupTimer);
        this.state.startupTimer = null;
      }
      if (this.state.qibla) this.state.qibla.stopCompass();
    },

    onDestroy() {
      this.onPause();
      if (this.state.qibla) {
        this.state.qibla.destroy();
        this.state.qibla = null;
      }
      this.state.qiblaVisible = false;
      this.state.prayerContainer = null;
      this.state.qiblaContainer = null;
      // The router owns the outgoing widget tree until the transition finishes.
      this.state.loadingWidget = null;
      this.state.uiWidgets = [];
      this.state.renderedUI = null;
      logger.debug("prayer-times page onDestroy");
    },
  })
);
