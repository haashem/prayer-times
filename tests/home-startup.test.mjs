import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, at } from './helpers/watch.mjs';

for (const shape of ['r', 's']) {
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
        assert.equal(reads.filter(key => key === 'prayerTimeFormat').length, 1);
        assert.equal(reads.filter(key => key === 'prayerAppliedCalculationV1').length, 1);
        assert.equal(reads.includes('adhkarSettingsV1'), false);
        assert.deepEqual(requests, []);

        await watch.runPendingTasks();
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
        await watch.back();
        assert.equal(watch.activeCompassCount, 0);
    });
}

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
