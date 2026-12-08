import { createWidget, deleteWidget, widget, event, prop, setAppWidgetSize, getAppWidgetSize } from "@zos/ui";
import { Time } from "@zos/sensor";
import { push } from "@zos/router";
import { localStorage } from "@zos/storage";
import { log as Logger } from "@zos/utils";
import { formatPrayerTime } from "../../utils/time-format";
import { formatHijriDate, formatRelativeRemaining, getPrayerLabel, refreshAppLanguage } from "../../utils/display-i18n";
import { getWidgetSetupText } from "../../utils/widget-setup-text";
import { getPrayerWindow, getStoredPrayerMonth } from "../../utils/prayer-cache";
import { getNextPrayerInfo } from "../../utils/prayer-highlight";
import {
    CARD_HEIGHT, MARGIN, ICON_SIZE, ICON_Y, TEXT_OFFSET,
    REMAINING_STYLE, PRAYER_STYLE, HIJRI_STYLE, NO_DATA_STYLE,
} from "zosLoader:./index.[pf].layout.js";

const logger = Logger.getLogger("prayer-card");
const FOCUS_REFRESH_DELAY_MS = 300;

const PRAYER_ICONS = {
    Fajr: "image/ic_fajr_80px.png",
    Sunrise: "image/ic_sunrise_80px.png",
    Dhuhr: "image/ic_dhuhr_80px.png",
    Asr: "image/ic_asr_80px.png",
    Maghrib: "image/ic_maghrib_80px.png",
    Isha: "image/ic_isha_80px.png",
};

function openHome() {
    push({ url: "page/gt/home/index.page" });
}

AppWidget({
    state: { fields: {}, refreshTimer: null },

    build() {
        setAppWidgetSize({ h: CARD_HEIGHT });
        this.refresh();
    },

    onResume() {
        // Zepp retains the drawn card while paused. Let it scroll into view
        // before reading storage, and skip that work if focus moves on.
        if (this.state.refreshTimer !== null) return;
        this.state.refreshTimer = setTimeout(() => {
            this.state.refreshTimer = null;
            this.refresh();
        }, FOCUS_REFRESH_DELAY_MS);
    },

    onPause() {
        this.cancelRefresh();
    },

    cancelRefresh() {
        if (this.state.refreshTimer === null) return;
        clearTimeout(this.state.refreshTimer);
        this.state.refreshTimer = null;
    },

    refresh() {
        try {
            const language = refreshAppLanguage();
            const clock = new Time();
            const month = getStoredPrayerMonth(localStorage);
            const days = getPrayerWindow(month, clock);
            const { w, margin } = getAppWidgetSize();
            const state = this.state;
            if (state.width !== w || state.margin !== margin || state.hasData !== !!days) {
                this.clearFields();
                state.width = w;
                state.margin = margin;
                state.hasData = !!days;
            }

            const x = margin + MARGIN;
            if (!days) {
                this.setField("setup", widget.TEXT, { ...NO_DATA_STYLE, x, w: w - MARGIN },
                    "text", getWidgetSetupText(language, false));
                return;
            }

            const next = getNextPrayerInfo(days, clock.getHours() * 60 + clock.getMinutes());
            const column = { x: x + TEXT_OFFSET, w: w - MARGIN - TEXT_OFFSET };
            this.setField("icon", widget.IMG, { x, y: ICON_Y, w: ICON_SIZE, h: ICON_SIZE }, "src", PRAYER_ICONS[next.key]);
            this.setField("countdown", widget.TEXT, { ...REMAINING_STYLE, ...column },
                "text", formatRelativeRemaining(next.remainingMinutes, language));
            const time = formatPrayerTime(next.time, undefined, language);
            this.setField("prayer", widget.TEXT, { ...PRAYER_STYLE, ...column },
                "text", getPrayerLabel(next.key, language) + " " + time);
            this.setField("hijri", widget.TEXT, { ...HIJRI_STYLE, ...column },
                "text", formatHijriDate(days.today.date.hijri, language, month));
        } catch (e) {
            logger.error("Card refresh error: " + e.message);
        }
    },

    setField(name, type, style, property, value) {
        const fields = this.state.fields;
        const field = fields[name];
        if (!value) {
            if (field) {
                deleteWidget(field.item);
                delete fields[name];
            }
        } else if (!field) {
            const item = createWidget(type, { ...style, [property]: value });
            item.addEventListener(event.SELECT, openHome);
            fields[name] = { item, value };
        } else if (field.value !== value) {
            field.item.setProperty(prop.MORE, { [property]: value });
            field.value = value;
        }
    },

    clearFields() {
        const fields = this.state.fields;
        for (const name in fields) deleteWidget(fields[name].item);
        this.state.fields = {};
    },

    onDestroy() {
        this.cancelRefresh();
        this.clearFields();
    },
});
