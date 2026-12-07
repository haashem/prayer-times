import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';

const root = resolve(import.meta.dirname, '..');
const fixture = JSON.parse(await readFile(resolve(root, 'tests/fixtures/hijri-september-2026.json'), 'utf8'));
const pad = (n) => String(n).padStart(2, '0');
const timings = { Fajr: '05:01', Sunrise: '06:10', Dhuhr: '12:05', Asr: '15:20', Maghrib: '18:15', Isha: '19:30' };
function day([gregorian, d, m, y]) {
    return { timings: { ...timings }, date: { gregorian: { date: gregorian }, hijri: { day: pad(d), month: { number: m }, year: String(y) } } };
}
function parts(hijri) {
    return hijri && [Number(hijri.day), hijri.month.number, Number(hijri.year)];
}

async function runtime(extra = {}) {
    const values = new Map();
    const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
    const appCache = {};
    const context = vm.createContext({ console, ...extra.globals });
    const mocks = {
        '@zos/storage': { localStorage: storage },
        '@zos/sensor': { Time: class { getFullYear() { return 2026; } getMonth() { return 9; } getDate() { return 13; } } },
        [resolve(root, 'utils/location-storage.js')]: { getAppCache: () => appCache, getLocationKey: () => 'test-city' },
        [resolve(root, 'utils/prayer-settings.js')]: { getAppliedPrayerCalculationSettings: () => ({ method: 3, school: 0 }) },
        ...extra.mocks,
    };
    const modules = new Map();
    async function moduleFor(name, parent = root + '/entry.js') {
        const id = name.startsWith('.') ? resolve(dirname(parent), name.endsWith('.js') ? name : name + '.js') : name;
        if (modules.has(id)) return modules.get(id);
        let module;
        if (mocks[id]) {
            const exports = mocks[id];
            module = new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context, identifier: id });
        } else {
            module = new vm.SourceTextModule(await readFile(id, 'utf8'), { context, identifier: id });
        }
        modules.set(id, module);
        return module;
    }
    async function load(path) {
        const module = await moduleFor(resolve(root, path));
        if (module.status === 'unlinked') await module.link((name, parent) => moduleFor(name, parent.identifier));
        if (module.status === 'linked') await module.evaluate();
        return module.namespace;
    }
    return { load, storage, values, appCache, mocks };
}

function calendar(cacheModule) {
    const dates = fixture.calendars.HJCoSA.map(day);
    const cache = cacheModule.createPrayerMonthCache(dates.slice(2, -2), 2026, 9, dates.at(-2), dates.slice(0, 2).map((d) => d.date.hijri), dates.slice(-2).map((d) => d.date.hijri));
    return { cache, dates };
}

test('default calendar: every September date and all five offsets match saved API responses', async () => {
    const { load } = await runtime();
    const c = await load('utils/prayer-cache.js');
    const { cache, dates } = calendar(c);
    const original = JSON.stringify(cache);
    for (let i = 2; i < dates.length - 2; i++) {
        for (let offset = -2; offset <= 2; offset++) {
            assert.deepEqual(parts(c.getAdjustedHijriDate(cache, dates[i].date.hijri, offset)), parts(dates[i + offset].date.hijri));
        }
    }
    assert.equal(JSON.stringify(cache), original);
    const window = c.getPrayerWindow(cache, { getFullYear: () => 2026, getMonth: () => 9, getDate: () => 30 });
    assert.equal(JSON.stringify(window.today.timings), JSON.stringify(timings));
    assert.equal(window.tomorrow.date.gregorian.date, '01-10-2026');
});

test('a 29-day month rolls into the next month without inventing day 30', async () => {
    const { load } = await runtime();
    const c = await load('utils/prayer-cache.js');
    const saudi = calendar(c);
    const today = saudi.dates[14].date.hijri;
    assert.deepEqual(parts(today), [2, 4, 1448]);
    assert.deepEqual(parts(c.getAdjustedHijriDate(saudi.cache, today, -2)), [29, 3, 1448]);
    const lastDay = saudi.dates[12].date.hijri;
    assert.deepEqual(parts(lastDay), [29, 3, 1448]);
    assert.deepEqual(parts(c.getAdjustedHijriDate(saudi.cache, lastDay, 1)), [1, 4, 1448]);
    assert.deepEqual(parts(c.getAdjustedHijriDate(saudi.cache, saudi.dates[13].date.hijri, -1)), [29, 3, 1448]);
});

test('Hijri year rollover uses the actual 29- or 30-day month; Gregorian leap/year edges work offline', async () => {
    const { load } = await runtime();
    const c = await load('utils/prayer-cache.js');
    for (const lastDay of [29, 30]) {
        const before = [day(['30-12-2025', lastDay - 1, 12, 1447]), day(['31-12-2025', lastDay, 12, 1447])];
        const days = [day(['01-01-2026', 1, 1, 1448]), day(['02-01-2026', 2, 1, 1448])];
        const cache = c.createPrayerMonthCache(days, 2026, 1, null, before.map((d) => d.date.hijri));
        assert.deepEqual(parts(c.getAdjustedHijriDate(cache, days[0].date.hijri, -1)), [lastDay, 12, 1447]);
        assert.deepEqual(parts(c.getAdjustedHijriDate(cache, days[1].date.hijri, -2)), [lastDay, 12, 1447]);
        const transition = [day(['01-01-2026', lastDay, 12, 1447]), day(['02-01-2026', 1, 1, 1448])];
        const forwardCache = c.createPrayerMonthCache(transition, 2026, 1, null);
        assert.deepEqual(parts(c.getAdjustedHijriDate(forwardCache, transition[0].date.hijri, 1)), [1, 1, 1448]);
    }
    for (const [year, count] of [[2024, 29], [2025, 28], [2025, 31]]) {
        const month = count === 31 ? 12 : 2;
        const days = Array.from({ length: count }, (_, i) => day([`${pad(i + 1)}-${pad(month)}-${year}`, i < 29 ? i + 1 : i - 28, i < 29 ? 8 : 9, 1447]));
        const nextMonth = month === 12 ? 1 : 3;
        const nextYear = month === 12 ? year + 1 : year;
        const after = [count, count + 1].map((i, index) => day([`${pad(index + 1)}-${pad(nextMonth)}-${nextYear}`, i < 29 ? i + 1 : i - 28, i < 29 ? 8 : 9, 1447]));
        const cache = c.createPrayerMonthCache(days, year, month, after[0], [], after.map((d) => d.date.hijri));
        assert.deepEqual(parts(c.getAdjustedHijriDate(cache, days.at(-1).date.hijri, 2)), parts(after[1].date.hijri));
    }
});

test('incomplete caches never invent missing boundary dates', async () => {
    const { load } = await runtime();
    const c = await load('utils/prayer-cache.js');
    const { cache, dates } = calendar(c);
    cache.hijriBefore = "";
    cache.hijriAfter = "";
    assert.equal(c.getAdjustedHijriDate(cache, dates[2].date.hijri, -1), null);
    assert.equal(c.getAdjustedHijriDate(cache, dates.at(-3).date.hijri, 2), null);
    assert.equal(c.getAdjustedHijriDate(cache, dates.at(-3).date.hijri, 1), null);
    assert.equal(c.getAdjustedHijriDate(null, dates[2].date.hijri, 0), dates[2].date.hijri);
    assert.equal(c.getAdjustedHijriDate(cache, dates[4].date.hijri, 3), null);
    assert.equal(c.getAdjustedHijriDate({ ...cache, records: '' }, dates[4].date.hijri, 1), null);
});

test('saved offsets apply once, localize correctly, and do not mutate prayer caches', async () => {
    const { load, storage } = await runtime();
    const c = await load('utils/prayer-cache.js');
    const settings = await load('utils/hijri-settings.js');
    const i18n = await load('utils/i18n.js');
    const { cache, dates } = calendar(c);
    const original = JSON.stringify(cache);
    storage.setItem(c.PRAYER_CACHE_KEY, original);
    assert.equal(settings.getHijriAdjustment(), 0);
    settings.setHijriAdjustment(-2);
    assert.equal(settings.getHijriAdjustment(), -2);
    const raw = dates[14].date.hijri;
    assert.equal(i18n.formatHijriDate(raw, 'english'), '29 Rabi al-awwal 1448');
    assert.equal(i18n.formatHijriDate(raw, 'english'), '29 Rabi al-awwal 1448');
    assert.match(i18n.formatHijriDate(raw, 'arabic'), /٢٩/);
    assert.match(i18n.formatHijriDate(raw, 'farsi'), /۲۹/);
    assert.equal(storage.getItem(c.PRAYER_CACHE_KEY), original);
    for (const invalid of ['broken', 3, -3, 0.5, undefined]) {
        storage.setItem(settings.HIJRI_ADJUSTMENT_KEY, invalid);
        assert.equal(settings.getHijriAdjustment(), 0);
    }
});

test('old cache entries require a fresh fetch; new caches have no version metadata', async () => {
    const { load, storage } = await runtime();
    const c = await load('utils/prayer-cache.js');
    const data = await load('utils/prayer-data-cache.js');
    const { cache } = calendar(c);
    const time = { getFullYear: () => 2026, getMonth: () => 9, getDate: () => 13 };
    const oldCache = { ...cache, v: 2, recordSize: 32 };
    storage.setItem('prayerMonthV2', JSON.stringify(oldCache));
    storage.setItem('prayerTodayV1', JSON.stringify({ dayKey: '2026-9-13', locationKey: 'test-city', method: 3, school: 0, data: day(fixture.calendars.HJCoSA[14]) }));
    storage.setItem('prayerData', JSON.stringify({ year: '2026', month: '09', data: fixture.calendars.HJCoSA.map(day) }));
    assert.equal(c.getStoredPrayerWindow(storage, time), null);
    assert.equal(data.loadTodayPrayerData({ name: 'London' }), null);
    assert.equal('v' in cache, false);
    assert.equal('recordSize' in cache, false);
    data.storePrayerMonthCache(cache);
    const today = data.loadTodayPrayerData({ name: 'London' });
    assert.deepEqual(parts(today.date.hijri), [2, 4, 1448]);
    assert.equal(JSON.stringify(today.timings), JSON.stringify(timings));
    assert.ok(storage.getItem('prayerMonth'));
    assert.ok(storage.getItem('prayerToday'));
    data.storePrayerMonthCache(cache);
    assert.equal(storage.getItem('prayerToday'), null);
    storage.setItem('prayerMonth', '{invalid json');
    assert.equal(c.getStoredPrayerWindow(storage, time), null);
});

for (const [shape, language] of ['r', 's'].flatMap((shape) => ['english', 'arabic', 'arabic-latin', 'farsi', 'indonesian', 'turkish', 'urdu', 'malay', 'bengali', 'french', 'russian'].map((language) => [shape, language]))) {
    test(`${shape} ${language}: offset controls, title scrolling, and RTL geometry`, async () => {
        let page;
        let keyCallback;
        const createdWidgets = [];
        const ui = {
            widget: Object.fromEntries(['TEXT', 'RADIO_GROUP', 'STATE_BUTTON', 'FILL_RECT', 'IMG', 'PAGE_SCROLLBAR'].map((key) => [key, key])),
            prop: { TEXT: 'TEXT', INIT: 'INIT', MORE: 'MORE', CHECKED: 'CHECKED' },
            event: { SELECT: 'SELECT' },
            align: { LEFT: 0, RIGHT: 1, CENTER_H: 2, CENTER_V: 3, TOP: 4 },
            text_style: { NONE: 0, WRAP: 1, ELLIPSIS: 2 },
            createWidget(type, options) {
                createdWidgets.push({ type, options });
                const children = [];
                return {
                    type, options, children,
                    setProperty(key, value) {
                        if (key === 'TEXT') this.options.text = value;
                        if (key === 'INIT' || key === 'CHECKED') {
                            this.selected = value;
                            options.check_func?.(this, children.indexOf(value), true);
                        }
                    },
                    addEventListener() {},
                    createWidget(type, opts) { const w = ui.createWidget(type, opts); children.push(w); return w; },
                };
            },
            deleteWidget() {}, setStatusBarVisible() {},
        };
        const config = {
            globals: { Page: (definition) => { page = definition; } },
            mocks: {
                '@zos/ui': ui,
                '@zos/device': { getDeviceInfo: () => ({ width: shape === 'r' ? 480 : 390, screenShape: shape }), SCREEN_SHAPE_SQUARE: 's' },
                '@zos/utils': { px: (value) => value },
                '@zos/display': { setPageBrightTime() {} },
                '@zos/interaction': { onKey: ({ callback }) => { keyCallback = callback; }, offKey() {}, KEY_HOME: 1, KEY_SELECT: 2, KEY_EVENT_CLICK: 3 },
                '@zos/page': { setScrollMode() {}, SCROLL_MODE_SWIPER: 1 },
                '@zeppos/zml/base-page': { BasePage: (value) => value },
            },
        };
        const r = await runtime(config);
        r.storage.setItem("appLanguage", language);
        const c = await r.load('utils/prayer-cache.js');
        const h = await r.load('utils/hijri-settings.js');
        const { cache, dates } = calendar(c);
        r.storage.setItem(c.PRAYER_CACHE_KEY, JSON.stringify(cache));
        r.mocks['zosLoader:./index.page.[pf].layout.js'] = await r.load(`page/gt/hijri-adjustment/index.page.${shape}.layout.js`);
        await r.load('page/gt/hijri-adjustment/index.page.js');
        const today = c.getPrayerWindow(cache, { getFullYear: () => 2026, getMonth: () => 9, getDate: () => 13 }).today;
        page.onInit(JSON.stringify({ hijriDate: today.date.hijri }));
        page.build();
        assert.equal(page.state.radioGroup.selected, page.state.stateButtons[2]);
        assert.equal(h.getHijriAdjustment(), 0); // Programmatic radio initialization must not change it.
        assert.equal(keyCallback(1, 3), true); // First focused option is -2 days.
        assert.equal(h.getHijriAdjustment(), -2);
        const i18n = await r.load('utils/i18n.js');
        assert.equal(page.state.previewWidget.options.text, i18n.formatHijriDate(today.date.hijri, language));
        page.selectIndex(2);
        assert.equal(page.state.previewWidget.options.text, i18n.formatHijriDate(today.date.hijri, language));
        const layout = r.mocks['zosLoader:./index.page.[pf].layout.js'];
        assert.ok(layout.PREVIEW_STYLE.y + layout.PREVIEW_STYLE.h <= layout.getHijriRowBgStyle(0).y);
        assert.ok(layout.getHijriRowTextStyle(0).w > 0);
        const rtl = i18n.isRtl(language);
        const radio = page.state.radioGroup.options;
        const label = page.state.optionWidgets.find((w) => w.type === 'TEXT' && w.options.text === i18n.t('hijriMinusTwo')).options;
        const hit = layout.getHijriRowHitStyle(0, rtl);
        assert.equal(label.align_h, rtl ? ui.align.RIGHT : ui.align.LEFT);
        if (rtl) {
            assert.ok(radio.x + radio.w <= label.x);
            assert.ok(radio.x + radio.w <= hit.x);
        } else {
            assert.ok(label.x + label.w <= radio.x);
            assert.ok(hit.x + hit.w <= radio.x);
        }
        const title = createdWidgets.find((w) => w.type === 'TEXT' && w.options.text === i18n.t('hijriAdjustment')).options;
        assert.equal(title.text_style, ui.text_style.NONE);
        assert.equal(title.align_h, ui.align.CENTER_H);
        assert.ok(title.x >= 0 && title.x + title.w <= (shape === 'r' ? 480 : 390));
        page.onDestroy();
    });
}

async function requestCalendarRange(year, month, fetchResponse, method = 3) {
    let service;
    const urls = [];
    const r = await runtime({
        globals: {
            AppSideService: (definition) => { service = definition; },
            Date: class extends Date { constructor(...args) { super(...(args.length ? args : [year, month - 1, 13, 12])); } },
            console: { log() {} },
            fetch: async ({ url }) => { urls.push(new URL(url)); return fetchResponse(); },
        },
        mocks: { '@zeppos/zml/base-side': { BaseSideService: (definition) => definition } },
    });
    await r.load('app-side/index.js');
    const response = await new Promise((resolve) => service.onRequest({ method: 'FETCH_PRAYER_TIMES', params: { latitude: 51.5, longitude: -0.1, method, school: 1 } }, (_, result) => resolve(result)));
    return { response, urls, load: r.load };
}

for (const [year, month, start, end] of [
    [2026, 9, '30-08-2026', '02-10-2026'],
    [2027, 1, '30-12-2026', '02-02-2027'],
    [2026, 12, '29-11-2026', '02-01-2027'],
    [2024, 2, '30-01-2024', '02-03-2024'],
    [2025, 2, '30-01-2025', '02-03-2025'],
]) {
    test(`one range request covers the month and both boundaries: ${year}-${month}`, async () => {
        const daysInMonth = new Date(year, month, 0).getDate();
        const dates = year === 2026 && month === 9 ? fixture.calendars.HJCoSA.map(day) :
            Array.from({ length: daysInMonth + 4 }, (_, index) => {
                const date = new Date(year, month - 1, index - 1);
                return day([`${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`, index % 29 + 1, 3 + Math.floor(index / 29), 1448]);
            });
        const body = { code: 200, data: dates };
        // Zepp fetch can return a parsed body or a JSON string.
        const { response, urls, load } = await requestCalendarRange(year, month, () => ({ body: month === 9 ? JSON.stringify(body) : body }));
        assert.equal(response.result.code, 200);
        assert.equal(urls.length, 1);
        assert.equal(urls[0].pathname, `/v1/calendar/from/${start}/to/${end}`);
        assert.equal(urls[0].searchParams.get('latitude'), '51.5');
        assert.equal(urls[0].searchParams.get('longitude'), '-0.1');
        assert.equal(urls[0].searchParams.get('method'), '3');
        assert.equal(urls[0].searchParams.get('school'), '1');
        assert.equal(urls[0].searchParams.get('calendarMethod'), 'HJCoSA');
        const cache = response.result.cache;
        assert.equal(cache.days, daysInMonth);
        assert.equal(cache.records.length, daysInMonth * 32);
        assert.equal(cache.hijriBefore.length, 16);
        assert.equal(cache.hijriAfter.length, 16);
        const c = await load('utils/prayer-cache.js');
        for (const [index, offset] of [[2, -2], [2, -1], [daysInMonth + 1, 1], [daysInMonth + 1, 2]]) {
            assert.deepEqual(parts(c.getAdjustedHijriDate(cache, dates[index].date.hijri, offset)), parts(dates[index + offset].date.hijri));
        }
        const lastDay = c.getPrayerWindow(cache, { getFullYear: () => year, getMonth: () => month, getDate: () => daysInMonth });
        assert.equal(JSON.stringify(lastDay.today.timings), JSON.stringify(timings));
        assert.equal(JSON.stringify(lastDay.tomorrow.timings), JSON.stringify(timings));
        assert.equal(lastDay.tomorrow.date.gregorian.date, dates.at(-2).date.gregorian.date);
    });
}

for (const failure of ['network', 'api', 'json', 'missing-day', 'duplicate-day']) {
    test(`failed or incomplete range does not produce a cache: ${failure}`, async () => {
        const { response, urls } = await requestCalendarRange(2026, 9, () => {
            if (failure === 'network') throw new Error('offline');
            if (failure === 'api') return { body: { code: 400, data: 'Invalid request' } };
            if (failure === 'json') return { body: '{invalid' };
            const dates = fixture.calendars.HJCoSA.map(day);
            if (failure === 'missing-day') dates.splice(1, 1);
            if (failure === 'duplicate-day') dates[1] = dates[0];
            return { body: { code: 200, data: dates } };
        });
        assert.equal(urls.length, 1);
        assert.ok(response.error);
        assert.equal(response.result, undefined);
    });
}

for (const shape of ['r', 's']) {
    for (const name of ['school', 'language', 'calculation-method', 'prayer-highlight', 'time-format']) {
        test(`${shape} ${name}: RTL controls and language switching preserve selection`, async () => {
            const language = 'arabic';
            let page;
            let keyCallback;
            const createdWidgets = [];
            const ui = {
                widget: Object.fromEntries(['TEXT', 'RADIO_GROUP', 'STATE_BUTTON', 'FILL_RECT', 'IMG', 'PAGE_SCROLLBAR'].map((key) => [key, key])),
                prop: { TEXT: 'TEXT', INIT: 'INIT', MORE: 'MORE', CHECKED: 'CHECKED' },
                event: { SELECT: 'SELECT' },
                align: { LEFT: 0, RIGHT: 1, CENTER_H: 2, CENTER_V: 3, TOP: 4 },
                text_style: { NONE: 0, WRAP: 1, ELLIPSIS: 2 },
                createWidget(type, options) {
                    createdWidgets.push({ type, options });
                    const children = [];
                    return {
                        type, options, children,
                        setProperty(key, value) {
                            if (key === 'TEXT') this.options.text = value;
                            if (key === 'INIT' || key === 'CHECKED') {
                                this.selected = value;
                                options.check_func?.(this, children.indexOf(value), true);
                            }
                        },
                        addEventListener() {},
                        createWidget(type, opts) { const w = ui.createWidget(type, opts); children.push(w); return w; },
                    };
                },
                deleteWidget() {}, setStatusBarVisible() {},
            };
            const config = {
                globals: { Page: (definition) => { page = definition; } },
                mocks: {
                    '@zos/ui': ui,
                    '@zos/device': { getDeviceInfo: () => ({ width: shape === 'r' ? 480 : 390, screenShape: shape }), SCREEN_SHAPE_SQUARE: 's' },
                    '@zos/utils': { px: (value) => value },
                    '@zos/display': { setPageBrightTime() {} },
                    '@zos/interaction': { onKey: ({ callback }) => { keyCallback = callback; }, offKey() {}, KEY_HOME: 1, KEY_SELECT: 2, KEY_EVENT_CLICK: 3, KEY_EVENT_PRESS: 4, KEY_EVENT_RELEASE: 5 },
                    '@zos/page': { setScrollMode() {}, SCROLL_MODE_SWIPER: 1 },
                    '@zeppos/zml/base-page': { BasePage: (value) => value },
                },
            };
            config.mocks[resolve(root, 'utils/prayer-settings.js')] = { getPrayerSchool: () => 0, setPrayerSchool() {}, getPrayerMethod: () => 3, setPrayerMethod() {} };
            const r = await runtime(config);
            r.storage.setItem("appLanguage", language);

            const layout = await r.load(`page/gt/${name}/index.page.${shape}.layout.js`);
            r.mocks['zosLoader:./index.page.[pf].layout.js'] = layout;
            await r.load(`page/gt/${name}/index.page.js`);
            page.build();
            function checkRows(rtl) {
                const radio = page.state.radioGroup.options;
                const labels = page.state.optionWidgets.filter((w) => w.type === 'TEXT');
                const options = name === 'language' ? layout.LANGUAGE_OPTIONS : (layout.METHOD_OPTIONS || layout.SCHOOL_OPTIONS || layout.HIGHLIGHT_OPTIONS || layout.TIME_FORMAT_OPTIONS);
                for (const label of labels.slice(0, options.length)) {
                    assert.equal(label.options.align_h, rtl ? ui.align.RIGHT : ui.align.LEFT);
                    assert.ok(rtl ? radio.x + radio.w <= label.options.x : label.options.x + label.options.w <= radio.x);
                }
                assert.equal(page.state.radioGroup.selected, page.state.stateButtons[page.getSelectedIndex()]);
            }
            checkRows(true);
            if (name === 'language') {
                page.setFocusedIndex(1);
                for (const value of ['english', 'farsi', 'arabic', 'arabic-latin', 'indonesian', 'turkish', 'urdu', 'malay', 'bengali', 'french', 'russian', 'english']) {
                    const index = layout.LANGUAGE_OPTIONS.findIndex((option) => option.value === value);
                    page.selectIndex(index);
                    checkRows(['farsi', 'arabic', 'arabic-latin', 'urdu'].includes(value));
                    assert.equal(page.state.focusIndex, 1);
                    assert.equal(r.storage.getItem('appLanguage'), value);
                }
            }
            if (name === 'time-format') {
                page.selectIndex(1);
                assert.equal(r.storage.getItem('prayerTimeFormat'), '12');
                page.state.selectedIndex = null;
                assert.equal(page.getSelectedIndex(), 1);
                page.setFocusedIndex(0);
                keyCallback(1, 3);
                assert.equal(r.storage.getItem('prayerTimeFormat'), '24');
                checkRows(true);
            }
            if (name === 'prayer-highlight') {
                page.selectIndex(1);
                assert.equal(r.storage.getItem('prayerHighlight'), 'next');
                page.state.selectedIndex = null;
                assert.equal(page.getSelectedIndex(), 1);
                page.setFocusedIndex(0);
                keyCallback(1, 3);
                assert.equal(r.storage.getItem('prayerHighlight'), 'current');
                checkRows(true);
            }
            page.onDestroy();
        });
    }
}

test('method zero reaches AlAdhan unchanged; invalid methods fall back to MWL', async () => {
    for (const [method, expected] of [[0, '0'], [23, '23'], [99, '3'], [-1, '3']]) {
        const { urls } = await requestCalendarRange(2026, 9, () => ({ body: { code: 400 } }), method);
        assert.equal(urls[0].searchParams.get('method'), expected);
    }
});

test('calculation edits preserve caches and alerts until home applies the final selection', async () => {
    let invalidations = 0;
    const r = await runtime({ mocks: {
        [resolve(root, 'utils/prayer-settings.js')]: null,
        [resolve(root, 'utils/prayer-notifications.js')]: { invalidatePrayerNotificationSchedule: () => invalidations++ },
    } });
    const settings = await r.load('utils/prayer-settings.js');
    const cache = await r.load('utils/prayer-cache.js');
    r.storage.setItem(cache.PRAYER_CACHE_KEY, 'old-month');
    r.storage.setItem(cache.PRAYER_TODAY_CACHE_KEY, 'old-day');
    settings.setPrayerMethod(0);
    settings.setPrayerSchool(1);
    assert.equal(r.storage.getItem(cache.PRAYER_CACHE_KEY), 'old-month');
    assert.equal(r.storage.getItem(cache.PRAYER_TODAY_CACHE_KEY), 'old-day');
    assert.equal(invalidations, 0);
    assert.equal(settings.getAppliedPrayerCalculationSettings().method, 3);
    // A restart still sees the pending selection and the old applied settings.
    assert.equal(settings.getPrayerMethod(), 0);
    assert.equal(settings.applyPrayerCalculationSettings(), true);
    assert.equal(r.storage.getItem(cache.PRAYER_CACHE_KEY), null);
    assert.equal(r.storage.getItem(cache.PRAYER_TODAY_CACHE_KEY), null);
    assert.equal(invalidations, 1);
    assert.equal(settings.getAppliedPrayerCalculationSettings().method, 0);
    assert.equal(settings.getAppliedPrayerCalculationSettings().school, 1);
    assert.equal(settings.applyPrayerCalculationSettings(), false);
    assert.equal(invalidations, 1);
    settings.setPrayerMethod(4);
    settings.setPrayerMethod(0);
    settings.setPrayerSchool(0);
    settings.setPrayerSchool(1);
    assert.equal(settings.applyPrayerCalculationSettings(), false);
    assert.equal(invalidations, 1);
});


test('Arabic with English digits preserves Arabic text, RTL, and the saved selection', async () => {
    const { load } = await runtime();
    const i18n = await load('utils/i18n.js');
    i18n.setAppLanguage('arabic-latin');
    assert.equal(i18n.refreshAppLanguage(), 'arabic-latin');
    assert.equal(i18n.isRtl(), true);
    assert.equal(i18n.t('settings'), 'الإعدادات');
    assert.equal(i18n.getPrayerLabel('Fajr'), 'الفجر');
    assert.equal(i18n.localizeDigits('05:19'), '05:19');
    assert.equal(i18n.formatRemaining(65), '1 ساعة و 5 دقيقة');
    assert.equal(i18n.formatRelativeRemaining(5), 'باقي 5 دقيقة');
    assert.equal(i18n.formatNextPrayer('الفجر', 5), '5 دقيقة حتى الفجر');
    assert.equal(i18n.formatHijriDate({ day: '09', month: { number: 9 }, year: '1448' }), '09 رمضان 1448');
    assert.match(i18n.t('addCitiesInZepp'), /5/);
    assert.doesNotMatch(i18n.t('addCitiesInZepp'), /[٠-٩]/);
    assert.equal(i18n.localizeDigits('05:19', 'arabic'), '٠٥:١٩');
    assert.match(i18n.t('addCitiesInZepp', 'arabic'), /٥/);
});


test('prayer highlight persists and handles prayer boundaries, sunrise, and midnight', async () => {
    const { load, storage } = await runtime();
    const highlight = await load('utils/prayer-highlight.js');
    assert.equal(highlight.getPrayerHighlight(), 'current');
    for (const [minute, current, next] of [
        [0, 'Isha', 'Fajr'], [300, 'Isha', 'Fajr'], [301, 'Fajr', 'Dhuhr'],
        [369, 'Fajr', 'Dhuhr'], [370, 'Dhuhr', 'Dhuhr'],
        [540, 'Dhuhr', 'Dhuhr'], [724, 'Dhuhr', 'Dhuhr'], [725, 'Dhuhr', 'Asr'],
        [920, 'Asr', 'Maghrib'], [1095, 'Maghrib', 'Isha'], [1170, 'Isha', 'Fajr'],
        [1439, 'Isha', 'Fajr'],
    ]) {
        assert.equal(highlight.getHighlightedPrayer(timings, minute, 'current'), current);
        assert.equal(highlight.getHighlightedPrayer(timings, minute, 'next'), next);
    }
    highlight.setPrayerHighlight('next');
    assert.equal(highlight.getPrayerHighlight(), 'next');
    assert.equal(highlight.getHighlightedPrayer(timings, 725), 'Asr');
    storage.setItem(highlight.PRAYER_HIGHLIGHT_KEY, 'invalid');
    assert.equal(highlight.getPrayerHighlight(), 'current');
});

// Check the source catalogs as well as public lookups: English fallback must not
// hide a missing translation when a new language is shipped.
test('additional languages have complete catalogs and localized dates and digits', async () => {
    const { load } = await runtime();
    const i18n = await load('utils/i18n.js');
    const keys = [];
    for (const file of ['display-i18n', 'i18n']) {
        const source = await readFile(resolve(root, `utils/${file}.js`), 'utf8');
        const english = source.split('    english: {')[1].split('    farsi: {')[0];
        keys.push(...Array.from(english.matchAll(/^        (\w+):/gm), match => match[1]));
    }
    keys.sort();
    const cases = [
        ['indonesian', 'Subuh', 'Ramadan', '12'],
        ['turkish', 'İmsak', 'Ramazan', '12'],
        ['urdu', 'فجر', 'رمضان', '۱۲'],
        ['malay', 'Subuh', 'Ramadan', '12'],
        ['bengali', 'ফজর', 'রমজান', '১২'],
        ['french', 'Fajr', 'Ramadan', '12'],
        ['russian', 'Фаджр', 'Рамадан', '12'],
    ];
    for (const [language, fajr, ramadan, digits] of cases) {
        const { default: locale, details } = await load(`utils/locales/${language}.js`);
        const translations = { ...locale.translations, ...details };
        assert.deepEqual(Object.keys(translations).sort(), keys, language);
        for (const key of keys) {
            assert.ok(translations[key].trim(), `${language}: ${key}`);
            assert.equal(i18n.t(key, language), i18n.localizeDigits(translations[key], language));
        }
        assert.match(i18n.t('prayerNotificationTitle', language), /\{prayer\}/);
        assert.equal(Object.keys(locale.prayers).length, 6);
        assert.equal(locale.months.length, 12);
        assert.equal(i18n.getPrayerLabel('Fajr', language), fajr);
        assert.equal(i18n.localizeDigits('12', language), digits);
        for (let month = 1; month <= 12; month++) {
            const formatted = i18n.formatHijriDate({ day: '12', month: { number: month }, year: '1448' }, language);
            assert.equal(formatted, `${digits} ${locale.months[month - 1]} ${i18n.localizeDigits('1448', language)}`);
        }
        assert.ok(i18n.formatHijriDate({ date: '12-09-1448' }, language).includes(ramadan));
        i18n.setAppLanguage(language);
        assert.equal(i18n.refreshAppLanguage(), language);
        assert.equal(i18n.isRtl(), language === 'urdu');
        assert.equal(i18n.t('settings'), translations.settings);
    }
    assert.equal(i18n.normalizeLanguage('unknown'), 'english');
});

test('countdowns use each language’s word order and handle minute/hour boundaries', async () => {
    const { load } = await runtime();
    const i18n = await load('utils/i18n.js');
    const cases = [
        ['indonesian', '1 j 5 mnt', '1 j 5 mnt lagi', 'Subuh dalam 1 j 5 mnt'],
        ['turkish', '1 sa 5 dk', '1 sa 5 dk sonra', 'İmsak vaktine 1 sa 5 dk'],
        ['urdu', '۱ گھنٹہ اور ۵ منٹ', '۱ گھنٹہ اور ۵ منٹ باقی', 'فجر میں ۱ گھنٹہ اور ۵ منٹ باقی'],
        ['malay', '1 j 5 min', '1 j 5 min lagi', 'Subuh dalam 1 j 5 min'],
        ['bengali', '১ ঘণ্টা ৫ মিনিট', 'আর ১ ঘণ্টা ৫ মিনিট', 'ফজর শুরু হতে ১ ঘণ্টা ৫ মিনিট'],
        ['french', '1 h 5 min', 'dans 1 h 5 min', 'Fajr dans 1 h 5 min'],
        ['russian', '1 ч 5 мин', 'через 1 ч 5 мин', 'Фаджр через 1 ч 5 мин'],
    ];
    for (const [language, duration, relative, next] of cases) {
        assert.equal(i18n.formatRemaining(65, language), duration);
        assert.equal(i18n.formatRelativeRemaining(65, language), relative);
        assert.equal(i18n.formatNextPrayer(i18n.getPrayerLabel('Fajr', language), 65, language), next);
        for (const minutes of [0, 1, 59]) {
            assert.equal(i18n.formatRemaining(minutes, language), `${i18n.localizeDigits(minutes, language)} ${i18n.t('minuteUnit', language)}`);
        }
        assert.equal(i18n.formatRemaining(120, language), `${i18n.localizeDigits(2, language)} ${i18n.t('hourUnit', language)}`);
    }
    assert.equal(i18n.formatRemaining(60, 'urdu'), '۱ گھنٹہ');
    assert.equal(i18n.formatRemaining(65, 'english'), '1h 5m');
    assert.equal(i18n.formatNextPrayer('Fajr', 65, 'english'), '1h 5m to Fajr');
    assert.equal(i18n.formatRelativeRemaining(65, 'arabic-latin'), 'باقي 1 ساعة و 5 دقيقة');
});

test('secondary widget follows highlight mode and language on build and resume for both screen shapes', async () => {
    for (const shape of ['r', 's']) {
        let secondary;
        let minute = 800;
        const drawn = [];
        const r = await runtime({
            globals: { SecondaryWidget: (definition) => { secondary = definition; } },
            mocks: {
                '@zos/ui': {
                    widget: { FILL_RECT: 'rect', TEXT: 'text' }, event: { SELECT: 'select' }, prop: { MORE: 'more' },
                    getTextLayout() { throw new Error('Native fallback should use native text'); },
                    align: { CENTER_H: 0, CENTER_V: 0 }, text_style: { NONE: 0, ELLIPSIS: 1, WRAP: 2 },
                    createWidget(type, options) {
                        const item = { type, ...options, addEventListener() {}, setProperty(_, changes) { Object.assign(this, changes); } };
                        drawn.push(item);
                        return item;
                    },
                    deleteWidget(item) { drawn.splice(drawn.indexOf(item), 1); },
                },
                '@zos/device': { getDeviceInfo: () => ({ width: 480, height: 480 }) },
                '@zos/utils': { px: (value) => value, log: { getLogger: () => ({ debug() {}, error(message) { throw new Error(message); } }) } },
                '@zos/router': { push() {} },
                '@zos/sensor': { Time: class { getHours() { return Math.floor(minute / 60); } getMinutes() { return minute % 60; } } },
                [resolve(root, 'utils/prayer-cache.js')]: { PRAYER_KEYS: Object.keys(timings), getStoredPrayerWindow: () => ({ today: { timings }, tomorrow: { timings } }) },
                [resolve(root, 'utils/hijri-settings.js')]: { getDisplayHijriDate: (value) => value },
            },
        });
        const layout = await r.load(`secondary-widget/gt/index.${shape}.layout.js`);
        r.mocks['zosLoader:./index.[pf].layout.js'] = layout;
        await r.load('secondary-widget/gt/index.js');
        const i18n = await r.load('utils/i18n.js');
        // Prime the cached language to check that build refreshes it too.
        i18n.getAppLanguage();
        const keys = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
        r.storage.setItem('prayerTimeFormat', '12');
        secondary.build();
        const timeText = drawn.find((w) => w.text === '3:20');
        const periodText = drawn.find((w) => w.text === 'PM' && w.y === timeText?.y && w.x > timeText?.x && w.x < timeText.x + layout.GRID_CELL_W);
        assert.ok(timeText);
        assert.ok(periodText);
        assert.equal(timeText.text_size, shape === 'r' ? 38 : 32);
        assert.ok(periodText.text_size < timeText.text_size);
        assert.ok(timeText.x + timeText.w < periodText.x);
        assert.ok(periodText.x + periodText.w <= timeText.x + layout.GRID_CELL_W);
        r.storage.setItem('prayerTimeFormat', '24');

        for (const language of ['arabic', 'arabic-latin', 'farsi', 'urdu', 'english', 'french']) {
            r.storage.setItem('appLanguage', language);
            for (const [now, mode, expected] of [
                [800, 'next', 'Asr'], [800, 'current', 'Dhuhr'],
                [301, 'next', 'Dhuhr'], [370, 'current', 'Dhuhr'],
                [920, 'next', 'Maghrib'], [0, 'current', 'Isha'], [0, 'next', 'Fajr'],
                [1170, 'next', 'Fajr'], [1439, 'current', 'Isha'],
            ]) {
                minute = now;
                r.storage.setItem('prayerHighlight', mode);
                secondary.onResume();
                const cells = drawn.filter((w) => w.type === 'rect' && w.w === layout.GRID_CELL_W);
                assert.deepEqual(cells.flatMap((cell, index) => cell.color === layout.COLORS.cellBgPressed ? [keys[index]] : []), [expected], `${shape}: ${mode} at ${now}`);
                const rtl = i18n.isRtl(language);
                for (let i = 0; i < keys.length; i++) {
                    const col = rtl ? 1 - (i % 2) : i % 2;
                    assert.equal(cells[i].x, layout.GRID_START_X + col * (layout.GRID_CELL_W + layout.GRID_COL_GAP), `${shape}: ${language} ${keys[i]}`);
                    const texts = drawn.filter((w) => w.type === 'text' && w.x === cells[i].x && w.y >= cells[i].y && w.y < cells[i].y + layout.GRID_CELL_H);
                    assert.equal(texts[0].text, i18n.getPrayerLabel(keys[i], language));
                    assert.equal(texts[1].text, i18n.localizeDigits(timings[keys[i]], language));
                }
            }
        }
    }
});


test('time format persists and handles midnight, noon, suffixes and localized periods', async () => {
    const r = await runtime();
    const f = await r.load('utils/time-format.js');
    assert.equal(f.getTimeFormat(), '24');
    assert.equal(f.formatPrayerTime('18:15 (BST)'), '18:15');
    f.setTimeFormat('12');
    for (const [input, expected] of [['00:00', '12:00 AM'], ['12:00', '12:00 PM'], ['23:59', '11:59 PM'], ['05:01 (BST)', '5:01 AM'], [null, '--:--'], ['25:00', '--:--']]) {
        assert.equal(f.formatPrayerTime(input), expected);
    }
    r.storage.setItem('appLanguage', 'arabic');
    const i18n = await r.load('utils/i18n.js');
    assert.equal(f.formatPrayerTime('18:15'), i18n.localizeDigits('6:15 ' + i18n.t('pm')));
    f.setTimeFormat('invalid');
    assert.equal(f.getTimeFormat(), '24');
});

for (const shape of ['r', 's']) {
    test(`${shape} settings restores scroll and crown focus after destruction and rebuild`, async () => {
        let page, scrollOptions, keyCallback;
        let visibleIndex = 0;
        const opened = [];
        const r = await runtime({
            globals: { Page: (definition) => { page = definition; } },
            mocks: {
                '@zos/ui': {
                    widget: { TEXT: 'text', IMG: 'image', FILL_RECT: 'rect', PAGE_SCROLLBAR: 'bar' },
                    prop: { MORE: 'more', TEXT: 'text' }, event: { SELECT: 'select', CLICK_DOWN: 'down', MOVE: 'move' },
                    align: { LEFT: 0, RIGHT: 1, CENTER_H: 2, CENTER_V: 3 }, text_style: { NONE: 0, WRAP: 1 },
                    createWidget: (type, options) => ({ options, addEventListener() {}, setProperty(prop, value) { Object.assign(this.options, value); } }),
                    setStatusBarVisible() {},
                },
                '@zos/router': { push: (value) => opened.push(value) },
                '@zos/device': { getDeviceInfo: () => ({ width: shape === 'r' ? 480 : 390, height: shape === 'r' ? 480 : 390, screenShape: shape }), SCREEN_SHAPE_SQUARE: 's' },
                '@zos/utils': { px: (value) => value },
                '@zos/display': { setPageBrightTime() {} },
                '@zos/interaction': { onKey: ({ callback }) => { keyCallback = callback; }, offKey() {}, KEY_HOME: 1, KEY_SELECT: 2, KEY_EVENT_CLICK: 3 },
                '@zos/page': {
                    SCROLL_MODE_SWIPER: 1, SCROLL_ANIMATION_NONE: 'none',
                    setScrollMode: (options) => { scrollOptions = options; visibleIndex = 0; options.options.modeParams.on_page(0); },
                    swipeToIndex: ({ index }) => { visibleIndex = index; scrollOptions.options.modeParams.on_page(index); },
                },
                '@zeppos/zml/base-page': { BasePage: (value) => value },
            },
        });
        const layout = await r.load(`page/gt/settings/index.page.${shape}.layout.js`);
        r.mocks['zosLoader:./index.page.[pf].layout.js'] = layout;
        await r.load('page/gt/settings/index.page.js');
        page.onInit();
        page.build();
        assert.equal(visibleIndex, 0);
        for (const index of [5, 8, 2]) {
            visibleIndex = index;
            scrollOptions.options.modeParams.on_page(index);
            page.openItem(index);
            assert.equal(opened.at(-1).url, layout.SETTINGS_ITEMS[index].url);
            // Zepp destroys the outgoing page and recreates it on back.
            page.onDestroy();
            visibleIndex = 0;
            const source = await readFile(resolve(root, 'page/gt/settings/index.page.js'), 'utf8');
            // A fresh module models a fresh Page instance, retaining only app memory.
            const freshContext = vm.createContext({ Page: (definition) => { page = definition; } });
            const fresh = new vm.SourceTextModule(source, { context: freshContext });
            await fresh.link(async (name) => {
                const exports = name === 'zosLoader:./index.page.[pf].layout.js' ? layout
                    : name.startsWith('.') ? await r.load(resolve(root, 'page/gt/settings', name) + '.js')
                    : r.mocks[name];
                return new vm.SyntheticModule(Object.keys(exports), function () {
                    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
                }, { context: freshContext });
            });
            await fresh.evaluate();
            page.onInit();
            page.build();
            assert.equal(visibleIndex, index, 'return must restore the previous settings row');
            assert.equal(page.state.focusIndex, index);
            assert.equal(page.state.focusTop.options.y, layout.getFocusLineTopStyle(index).y);
            keyCallback(1, 3);
            assert.equal(opened.at(-1).url, layout.SETTINGS_ITEMS[index].url);
        }
        page.onDestroy();
    });
}
