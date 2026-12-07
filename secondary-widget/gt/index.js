import { createWidget, deleteWidget, widget, event, prop } from "@zos/ui";
import { Time } from "@zos/sensor";
import { push } from "@zos/router";
import { localStorage } from "@zos/storage";
import { log as Logger } from "@zos/utils";
import { getPrayerTimeParts, getTimeFormat } from "../../utils/time-format";
import { getHighlightedPrayer, getNextPrayerInfo } from "../../utils/prayer-highlight";
import { formatNextPrayer, getPrayerLabel, refreshAppLanguage, isRtl } from "../../utils/display-i18n";
import { getWidgetSetupText } from "../../utils/widget-setup-text";
import { getStoredPrayerWindow, PRAYER_KEYS } from "../../utils/prayer-cache";
import { createGridTextPainter, drawRoundedCell } from "../../utils/prayer-grid-canvas";
import {
    DEVICE_WIDTH, DEVICE_HEIGHT,
    NEXT_SUMMARY_STYLE, NEXT_SUMMARY_URGENT_COLOR, NO_DATA_STYLE,
    GRID_START_X, GRID_START_Y, GRID_COL_GAP, GRID_ROW_GAP, GRID_CELL_W, GRID_CELL_H,
    getPrayerCellBgStyle, getPrayerLabelStyle, getPrayerTimeStyle, getPrayerPeriodStyle,
} from "zosLoader:./index.[pf].layout.js";

const logger = Logger.getLogger("prayer-widget");
const GRID_BOUNDS = {
    x: GRID_START_X, y: GRID_START_Y,
    w: 2 * GRID_CELL_W + GRID_COL_GAP, h: 3 * GRID_CELL_H + 2 * GRID_ROW_GAP,
};

function openHome() {
    push({ url: "page/gt/home/index.page" });
}

function createTappable(type, options) {
    const item = createWidget(type, options);
    item.addEventListener(event.SELECT, openHome);
    return item;
}

SecondaryWidget({
    state: { gridWidgets: [] },

    build() {
        this.refresh();
    },

    onResume() {
        this.refresh();
    },

    refresh() {
        try {
            const language = refreshAppLanguage();
            const clock = new Time();
            const days = getStoredPrayerWindow(localStorage, clock);
            const state = this.state;
            if (!state.background) {
                state.background = createTappable(widget.FILL_RECT, {
                    x: 0, y: 0, w: DEVICE_WIDTH, h: DEVICE_HEIGHT, color: 0, alpha: 0,
                });
            }
            if (!days) {
                this.clearGrid();
                this.updateSummary(getWidgetSetupText(language, true), NO_DATA_STYLE);
                return;
            }

            const now = clock.getHours() * 60 + clock.getMinutes();
            const next = getNextPrayerInfo(days, now);
            const summary = formatNextPrayer(getPrayerLabel(next.key, language), next.remainingMinutes, language);
            this.updateSummary(summary, NEXT_SUMMARY_STYLE,
                next.remainingMinutes <= 60 ? NEXT_SUMMARY_URGENT_COLOR : NEXT_SUMMARY_STYLE.color);

            const timings = days.today.timings;
            const activeKey = getHighlightedPrayer(timings, now);
            const format = getTimeFormat();
            const gridKey = [language, format, activeKey, ...PRAYER_KEYS.map(key => timings[key])].join("|");
            if (state.gridKey !== gridKey) {
                this.clearGrid();
                this.renderGrid(timings, activeKey, format, language);
                state.gridKey = gridKey;
            }
        } catch (e) {
            logger.error("Widget refresh error: " + e.message);
        }
    },

    updateSummary(text, style, color = style.color) {
        const state = this.state;
        if (state.summaryText === text && state.summaryColor === color && state.summaryStyle === style) return;
        if (!state.summary) {
            state.summary = createTappable(widget.TEXT, { ...style, text, color });
        } else {
            state.summary.setProperty(prop.MORE, state.summaryStyle === style ? { text, color } : { ...style, text, color });
        }
        state.summaryText = text;
        state.summaryColor = color;
        state.summaryStyle = style;
    },

    renderGrid(timings, activeKey, format, language) {
        const addWidget = (type, options) => {
            const item = createTappable(type, options);
            this.state.gridWidgets.push(item);
            return item;
        };
        const canvas = widget.CANVAS == null ? null : addWidget(widget.CANVAS, GRID_BOUNDS);
        const nativeText = (style, text) => addWidget(widget.TEXT, { ...style, text });
        const drawText = canvas ? createGridTextPainter(canvas, this.state, GRID_BOUNDS) : nativeText;
        const rtl = isRtl(language);
        // The native text widget joins Arabic-script letters in labels and AM/PM.
        const drawLabel = rtl ? nativeText : drawText;

        for (let i = 0; i < PRAYER_KEYS.length; i++) {
            const key = PRAYER_KEYS[i];
            const active = key === activeKey;
            const col = rtl ? 1 - i % 2 : i % 2;
            const x = GRID_START_X + col * (GRID_CELL_W + GRID_COL_GAP);
            const y = GRID_START_Y + Math.floor(i / 2) * (GRID_CELL_H + GRID_ROW_GAP);
            const background = getPrayerCellBgStyle(x, y, active);
            if (canvas) drawRoundedCell(canvas, background, GRID_BOUNDS);
            else addWidget(widget.FILL_RECT, background);
            const { time, period } = getPrayerTimeParts(timings[key], format, language);
            drawLabel(getPrayerLabelStyle(x, y, active), getPrayerLabel(key, language));
            drawText(getPrayerTimeStyle(x, y, active, format === "12"), time);
            if (period) drawLabel(getPrayerPeriodStyle(x, y, active), period);
        }
    },

    clearGrid() {
        for (const item of this.state.gridWidgets) deleteWidget(item);
        this.state.gridWidgets.length = 0;
        this.state.gridKey = null;
    },

    onDestroy() {
        this.clearGrid();
        if (this.state.summary) deleteWidget(this.state.summary);
        if (this.state.background) deleteWidget(this.state.background);
        this.state = { gridWidgets: [] };
    },
});
