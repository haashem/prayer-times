import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, at } from './helpers/watch.mjs';

for (const entry of ['launch', 'back from Settings']) {
    test(`cached Home leaves the transition free of sync and reminder work on ${entry}`, async () => {
        const reads = [];
        const writes = [];
        const storage = new class extends Map {
            get(key) { reads.push(key); return super.get(key); }
            set(key, value) { writes.push(key); return super.set(key, value); }
        }();
        const device = { now: at('2026-11-15', '08:00'), storage, alarms: new Map(), nextAlarmId: 1 };
        const requests = [];
        const watch = await createWatch({ device, phoneRequest: ({ method }) => {
            requests.push(method);
            return Promise.resolve({ result: { cities: [], defaultCityKey: 'auto' } });
        } });
        await watch.providePrayerTimes({});
        await watch.openHome();
        if (entry === 'back from Settings') {
            await watch.elapse(1000);
            await watch.tapSettingsIcon();
            reads.length = 0;
            writes.length = 0;
            requests.length = 0;
            await watch.back();
        }
        assert.ok(watch.screen.includes('06:00'));
        if (entry === 'back from Settings') assert.deepEqual(reads, []);
        await watch.elapse(299);
        assert.deepEqual(requests, []);
        assert.ok(!reads.includes('adhkarSettingsV1'));
        await watch.elapse(1);
        assert.deepEqual(requests, ['GET_LOCATION_SETTINGS']);
        if (entry === 'back from Settings') assert.deepEqual(writes, []);
    });
}

test('opening Settings leaves the outgoing Home widgets to the router', async () => {
    const watch = await createWatch();
    await watch.providePrayerTimes({});
    await watch.openHome();
    await watch.tapSettingsIcon();
    assert.ok(watch.screen.includes('Prayer Alerts'));
    assert.equal(watch.widgetDeleteCount, 0);
});

test('Balance uses Canvas on launch and Back; other round devices use native prayer cells', async () => {
    for (const deviceSource of [8519936, 8519937, 8519939, 8126721]) {
        const watch = await createWatch({ deviceSource });
        await watch.providePrayerTimes({});
        await watch.openHome();
        for (const entry of ['launch', 'Back']) {
            if (entry === 'Back') {
                await watch.tapSettingsIcon();
                assert.ok(watch.screen.includes('Prayer Times'));
                await watch.back();
            }
            const canvas = watch.scene.find(widget => widget.type === 'CANVAS');
            if (deviceSource === 8126721) {
                assert.equal(canvas, undefined);
                assert.ok(watch.scene.some(widget => widget.type === 'TEXT' && widget.text === 'Fajr'));
            } else {
                const text = canvas.commands.filter(command => command.method === 'drawText');
                assert.equal(text.length, 12);
                assert.equal(text[0].text, 'Fajr');
                assert.equal(text[1].text, '06:00');
            }
        }
    }
});

for (const [language, fajr, am, pm, firstTime] of [
    ['farsi', 'صبح', 'ق.ظ', 'ب.ظ', '۶:۰۰'],
    ['arabic', 'الفجر', 'ص', 'م', '٦:٠٠'],
    ['arabic-latin', 'الفجر', 'ص', 'م', '6:00'],
    ['urdu', 'فجر', 'قبل دوپہر', 'بعد دوپہر', '۶:۰۰'],
]) {
    test(`Balance uses native ${language} labels and draws numeric times on Canvas`, async () => {
        const storage = new Map([['prayerTimeFormat', '12']]);
        const device = { now: at('2026-11-15', '08:00'), storage, alarms: new Map(), nextAlarmId: 1 };
        const watch = await createWatch({ device, language });
        await watch.providePrayerTimes({});
        await watch.openHome();
        const nativeText = watch.scene.filter(w => w.type === 'TEXT').map(w => w.text);
        for (const label of [fajr, am, pm]) assert.ok(nativeText.includes(label), label);
        const canvas = watch.scene.find(w => w.type === 'CANVAS');
        const times = canvas.commands.filter(c => c.method === 'drawText').map(c => c.text);
        assert.equal(times.length, 6);
        assert.equal(times[0], firstTime);
    });
}

test('returning Home applies calculation edits made after the preference cache was filled', async () => {
    const storage = new Map();
    const device = { now: at('2026-11-15', '08:00'), storage, alarms: new Map(), nextAlarmId: 1 };
    const watch = await createWatch({ device });
    await watch.providePrayerTimes({});
    await watch.openHome();
    await watch.tapSettingsIcon();
    await watch.tap('Calculation Method');
    await watch.tap('Shia Ithna-Ashari');
    await watch.back();
    watch.swipeToPage(5);
    await watch.tap('School');
    await watch.tap('Hanafi');
    await watch.back();
    assert.ok(storage.has('prayerToday'));

    await watch.back();
    assert.deepEqual(JSON.parse(storage.get('prayerAppliedCalculationV1')), { method: 0, school: 1 });
    assert.equal(storage.has('prayerMonth'), false);
    assert.equal(watch.screen.includes('06:00'), false);
});

test('Home picks up the selected language on Back and after a restart', async () => {
    const watch = await createWatch();
    await watch.providePrayerTimes({});
    await watch.openHome();
    await watch.tapSettingsIcon();
    watch.swipeToPage(7);
    await watch.tap('Language');
    await watch.tap('العربية');
    await watch.back();
    await watch.back();
    assert.ok(watch.scene.some(w => w.type === 'TEXT' && w.text === 'الفجر'));

    const restarted = await watch.restart();
    await restarted.openHome();
    assert.ok(restarted.screen.includes('الفجر'));
});

for (const shape of ['r', 's']) {
    test(`${shape}: Settings draws nearby rows, restores focus and applies time format on Back`, async () => {
        const watch = await createWatch({ shape, reusePageState: true });
        await watch.providePrayerTimes({});
        await watch.openHome();
        await watch.tapSettingsIcon();
        const chevrons = () => watch.scene.filter(w => w.src === 'image/chevron_right.png').length;
        assert.equal(chevrons(), 4);
        assert.ok(!watch.screen.includes('Help'));
        watch.swipeToPage(10);
        assert.ok(watch.screen.includes('Help'));
        await watch.tap('Help');
        await watch.back();
        assert.equal(watch.scrollIndex, 10);
        watch.swipeToPage(3);
        const count = chevrons();
        watch.swipeToPage(10);
        watch.swipeToPage(3);
        assert.equal(chevrons(), count);
        await watch.tap('Time format');
        await watch.tap('12-hour (AM/PM)');
        await watch.back();
        await watch.back();
        assert.ok(watch.screen.includes('6:00'));
        assert.ok(watch.screen.includes('AM'));
    });

    test(`${shape}: cached launch draws prayer times before starting sync or building Qibla`, async () => {
        const reads = [];
        const storage = new class extends Map {
            get(key) { reads.push(key); return super.get(key); }
        }([['prayerTimeFormat', '12']]);
        const device = { now: at('2026-11-15', '08:00'), storage, alarms: new Map(), nextAlarmId: 1 };
        const requests = [];
        const watch = await createWatch({ shape, device, phoneRequest: ({ method }) => {
            requests.push(method);
            return new Promise(() => {});
        } });
        await watch.providePrayerTimes({});
        await watch.openHome();

        assert.ok(watch.screen.includes('Crawley'));
        assert.ok(watch.screen.includes('Fajr'));
        assert.ok(watch.screen.includes('6:00'));
        assert.equal(watch.scene.some(w => w.src === 'image/compass_ring.png'), false);
        const scene = watch.scene;
        const pane = scene.find(w => w.type === 'GROUP');
        assert.ok(scene.some(w => w.type === 'FILL_RECT' &&
            w.x === 0 && w.y === pane.h && w.w === pane.w && w.h === pane.h));
        assert.equal(scene.at(-1).type, 'PAGE_SCROLLBAR');
        assert.equal(reads.filter(key => key === 'prayerTimeFormat').length, 1);
        assert.equal(reads.filter(key => key === 'prayerAppliedCalculationV1').length, 1);
        assert.equal(reads.includes('adhkarSettingsV1'), false);
        assert.deepEqual(requests, []);

        await watch.elapse(300);
        assert.deepEqual(requests, ['GET_LOCATION_SETTINGS']);
        assert.equal(reads.includes('adhkarSettingsV1'), true);
        assert.equal(watch.activeCompassCount, 0);

        watch.swipeToPage(1);
        assert.ok(watch.scene.some(w => w.src === 'image/compass_ring.png'));
        assert.equal(watch.activeCompassCount, 1);
        watch.swipeToPage(0);
        assert.equal(watch.activeCompassCount, 0);
        watch.swipeToPage(1);
        assert.equal(watch.scene.filter(w => w.src === 'image/compass_ring.png').length, 1);
        assert.equal(watch.scene.filter(w => w.type === 'GROUP').length, 2);
        await watch.back();
        assert.equal(watch.activeCompassCount, 0);
    });
}

test('a quick Settings visit cancels old startup work and the rebuilt Home syncs once', async () => {
    const requests = [];
    const watch = await createWatch({ phoneRequest: ({ method }) => {
        requests.push(method);
        return new Promise(() => {});
    } });
    await watch.providePrayerTimes({});
    await watch.openHome();
    await watch.tapSettingsIcon();
    await watch.elapse(500);
    assert.deepEqual(requests, []);
    await watch.back();
    await watch.elapse(300);
    assert.deepEqual(requests, ['GET_LOCATION_SETTINGS']);
});

test('fresh launch shows location loading and can open Qibla before phone sync', async () => {
    const requests = [];
    const watch = await createWatch({ phoneRequest: ({ method }) => {
        requests.push(method);
        return new Promise(() => {});
    } });
    await watch.openHome();
    assert.ok(watch.screen.includes('Detecting location...'));
    assert.deepEqual(requests, []);

    watch.swipeToPage(1);
    assert.ok(watch.screen.some(text => text.startsWith('No location data')));
    assert.equal(watch.activeCompassCount, 0);

    await watch.back();
    await watch.runPendingTasks();
    assert.deepEqual(requests, []);
});

test('location sync starts the compass when Qibla is already visible', async () => {
    const watch = await createWatch({
        phoneRequest: ({ method }) => method === 'GET_LOCATION_SETTINGS'
            ? Promise.resolve({ result: {
                defaultCityKey: '51.10000,-0.18000',
                cities: [{ name: 'Crawley', latitude: 51.1, longitude: -0.18 }],
            } })
            : new Promise(() => {}),
    });
    await watch.openHome();
    watch.swipeToPage(1);
    assert.equal(watch.activeCompassCount, 0);
    await watch.runPendingTasks();
    assert.equal(watch.activeCompassCount, 1);
    assert.ok(watch.scene.some(w => w.src === 'image/compass_ring.png'));
});
