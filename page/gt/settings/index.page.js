import { createWidget, widget, prop, event, setStatusBarVisible } from "@zos/ui";
import { push } from "@zos/router";
import { setPageBrightTime } from "@zos/display";
import { getDeviceInfo, SCREEN_SHAPE_SQUARE } from "@zos/device";
import { onKey, offKey, KEY_HOME, KEY_SELECT, KEY_EVENT_CLICK } from "@zos/interaction";
import { setScrollMode, swipeToIndex, SCROLL_MODE_SWIPER, SCROLL_ANIMATION_NONE } from "@zos/page";
import { getAppCache } from "../../../utils/location-storage";
import { formatHijriDate, getAppLanguage, isRtl, t } from "../../../utils/display-i18n";
import {
    ROW_START_Y,
    TITLE_STYLE,
    HIJRI_DATE_STYLE,
    SETTINGS_ITEMS,
    BOTTOM_PADDING,
    SCROLL_ITEM_HEIGHT,
    getSettingsRowBgStyle,
    getSettingsRowTextStyle,
    getSettingsRowChevronStyle,
    getFocusLineTopStyle,
    getFocusLineBottomStyle,
} from "zosLoader:./index.page.[pf].layout.js";

Page({
    state: {
        hijriDate: null,
        renderedRows: [],
        focusIndex: 0,
        focusTop: null,
        focusBottom: null,
    },

    onInit(params) {
        this.state.hijriDate = this.getHijriDateParam(params);
        const cache = getAppCache();
        const position = cache && cache.settingsReturnIndex;
        if (typeof position === "number" && isFinite(position)) {
            this.state.focusIndex = Math.max(0, Math.min(SETTINGS_ITEMS.length - 1, position));
            delete cache.settingsReturnIndex;
        } else {
            this.state.focusIndex = 0;
        }
    },

    build(params) {
        if (!this.state.hijriDate) {
            this.state.hijriDate = this.getHijriDateParam(params);
        }

        setPageBrightTime({ brightTime: 30000 });

        const { screenShape, height } = getDeviceInfo();
        if (screenShape === SCREEN_SHAPE_SQUARE) {
            setStatusBarVisible(false);
        }

        const returnIndex = this.state.focusIndex;
        this.state.language = getAppLanguage();
        this.state.rtl = isRtl(this.state.language);
        this.state.rowsBelow = Math.ceil((height - ROW_START_Y) / SCROLL_ITEM_HEIGHT);
        this.configureScroll();

        createWidget(widget.PAGE_SCROLLBAR);
        createWidget(widget.TEXT, {
            ...TITLE_STYLE,
            text: t("appName", this.state.language),
        });

        const hijriText = formatHijriDate(this.state.hijriDate, this.state.language);
        if (hijriText) {
            createWidget(widget.TEXT, {
                ...HIJRI_DATE_STYLE,
                text: hijriText,
            });
        }

        this.renderVisibleRows(returnIndex);
        this.renderFocusIndicator(returnIndex);
        createWidget(widget.FILL_RECT, {
            x: 0,
            y: BOTTOM_PADDING.y,
            w: 1,
            h: BOTTOM_PADDING.h,
            color: 0x000000,
            alpha: 0,
        });
        if (returnIndex > 0) swipeToIndex({ index: returnIndex, animation: SCROLL_ANIMATION_NONE });
        this.registerSelectionKey();
    },

    configureScroll() {
        setScrollMode({
            mode: SCROLL_MODE_SWIPER,
            options: {
                height: SCROLL_ITEM_HEIGHT,
                count: SETTINGS_ITEMS.length,
                modeParams: {
                    crown_enable: true,
                    on_page: (pageIndex) => {
                        if (this.state.focusTop) this.setFocusedIndex(pageIndex);
                    },
                },
            },
        });
    },

    renderVisibleRows(index) {
        // Include a neighboring row beyond each edge for the next crown step.
        const first = Math.max(0, index - Math.ceil(ROW_START_Y / SCROLL_ITEM_HEIGHT) - 1);
        const last = Math.min(SETTINGS_ITEMS.length - 1, index + this.state.rowsBelow);
        for (let i = first; i <= last; i++) {
            if (this.state.renderedRows[i]) continue;
            this.renderRow(SETTINGS_ITEMS[i], i);
            this.state.renderedRows[i] = true;
        }
    },

    renderRow(item, index) {
        const rtl = this.state.rtl;
        createWidget(widget.TEXT, {
            ...getSettingsRowTextStyle(index, rtl),
            text: t(item.labelKey, this.state.language),
        });
        createWidget(widget.IMG, {
            ...getSettingsRowChevronStyle(index, rtl),
            src: "image/chevron_right.png",
        });

        // One transparent touch target covers the label, chevron and row margins.
        const hit = createWidget(widget.FILL_RECT, {
            ...getSettingsRowBgStyle(index), color: 0xffffff, alpha: 0,
        });
        hit.addEventListener(event.CLICK_DOWN, () => hit.setProperty(prop.MORE, { alpha: 16 }));
        hit.addEventListener(event.MOVE, () => hit.setProperty(prop.MORE, { alpha: 0 }));
        hit.addEventListener(event.SELECT, () => {
            hit.setProperty(prop.MORE, { alpha: 0 });
            this.openItem(index);
        });
    },

    renderFocusIndicator(index) {
        this.state.focusTop = createWidget(widget.IMG, {
            ...getFocusLineTopStyle(index),
            src: "image/focus_line_top.png",
        });
        this.state.focusBottom = createWidget(widget.IMG, {
            ...getFocusLineBottomStyle(index),
            src: "image/focus_line_bottom.png",
        });
    },

    setFocusedIndex(index) {
        const nextIndex = Math.max(0, Math.min(SETTINGS_ITEMS.length - 1, index));
        if (nextIndex === this.state.focusIndex) return;

        this.renderVisibleRows(nextIndex);
        this.state.focusIndex = nextIndex;
        if (this.state.focusTop) this.state.focusTop.setProperty(prop.MORE, getFocusLineTopStyle(nextIndex));
        if (this.state.focusBottom) this.state.focusBottom.setProperty(prop.MORE, getFocusLineBottomStyle(nextIndex));
    },

    registerSelectionKey() {
        onKey({
            callback: (key, keyEvent) => {
                const isCrownKey = key === KEY_HOME || key === KEY_SELECT;
                if (isCrownKey && keyEvent === KEY_EVENT_CLICK) {
                    this.openItem(this.state.focusIndex);
                    return true;
                }
                return false;
            },
        });
    },

    openItem(index) {
        const item = SETTINGS_ITEMS[index];
        if (!item) return;
        // Pages are destroyed on push and recreated on back. Keep this in app
        // memory, then consume it once when Settings is initialized again.
        const cache = getAppCache();
        if (cache) cache.settingsReturnIndex = this.state.focusIndex;
        push({ url: item.url, params: JSON.stringify({ hijriDate: this.state.hijriDate }) });
    },

    getHijriDateParam(params) {
        try {
            if (!params) return null;
            const data = typeof params === "string" ? JSON.parse(params) : params;
            return data && data.hijriDate ? data.hijriDate : null;
        } catch (e) {
            return null;
        }
    },

    onDestroy() {
        offKey();
        this.state.renderedRows = [];
        this.state.focusTop = null;
        this.state.focusBottom = null;
    },
});
