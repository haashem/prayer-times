import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, at } from './helpers/watch.mjs';

for (const shape of ['r', 's']) {
    test(`${shape} secondary widget reuses the grid and keeps Arabic-script labels on native text`, async () => {
        const storage = new Map([['prayerTimeFormat', '12']]);
        const device = { now: at('2026-11-15', '10:00'), storage, alarms: new Map(), nextAlarmId: 1 };
        const watch = await createWatch({ device, shape });
        await watch.openSecondaryWidget();
        assert.deepEqual(watch.screen, ['Tap to set up\nPrayer Times']);
        await watch.providePrayerTimes({});
        watch.resumeWidget();
        assert.equal(watch.scene.length, 3);
        const commands = watch.scene.find(w => w.type === 'CANVAS').commands;
        assert.equal(commands.filter(c => c.method === 'drawText').length, 18);
        assert.ok(watch.screen.includes('2h to Dhuhr'));
        await watch.elapse(60_000);
        watch.resumeWidget();
        assert.strictEqual(watch.scene.find(w => w.type === 'CANVAS').commands, commands);
        assert.equal(watch.widgetDeleteCount, 0);
        assert.ok(watch.screen.includes('1h 59m to Dhuhr'));

        for (const [language, label, period, time] of [
            ['arabic', 'الفجر', 'ص', '٦:٠٠'], ['arabic-latin', 'الفجر', 'ص', '6:00'],
            ['farsi', 'صبح', 'ق.ظ', '۶:۰۰'], ['urdu', 'فجر', 'قبل دوپہر', '۶:۰۰'],
        ]) {
            storage.set('appLanguage', language);
            watch.resumeWidget();
            const native = watch.scene.filter(w => w.type === 'TEXT');
            assert.ok(native.some(w => w.text === label));
            assert.ok(native.some(w => w.text === period));
            const canvas = watch.scene.find(w => w.type === 'CANVAS');
            const times = canvas.commands.filter(c => c.method === 'drawText');
            assert.equal(times.length, 6);
            assert.equal(times[0].text, time);
            assert.ok(times[0].x > times[1].x, 'Fajr is in the right-hand column');
        }
        storage.set('appLanguage', 'english');
        storage.set('prayerTimeFormat', '24');
        await watch.providePrayerTimes({ Fajr: '06:12' });
        watch.resumeWidget();
        assert.ok(watch.screen.includes('06:12'));
        storage.delete('prayerMonth');
        watch.resumeWidget();
        assert.deepEqual(watch.screen, ['Tap to set up\nPrayer Times']);
        await watch.tap(watch.screen[0]);
        assert.equal(watch.route, 'page/gt/home/index.page');
    });

    test(`${shape} shortcut card retains fields and shows the upcoming day's Fajr`, async () => {
        const storage = new Map();
        const device = { now: at('2026-11-15', '23:00'), storage, alarms: new Map(), nextAlarmId: 1 };
        const watch = await createWatch({ device, shape });
        await watch.providePrayerTimes(day => ({ Fajr: day === 16 ? '06:12' : '06:00' }));
        await watch.openShortcutCard();
        assert.ok(watch.screen.includes('in 7h 12m'));
        assert.ok(watch.screen.includes('Fajr 06:12'));
        assert.equal(watch.scene.length, 4);
        const first = watch.scene;
        watch.resumeWidget();
        await watch.elapse(300);
        assert.deepEqual(watch.scene, first);
        await watch.advanceTo(at('2026-11-16', '00:01'));
        watch.resumeWidget();
        await watch.elapse(300);
        assert.ok(watch.screen.includes('in 6h 11m'));
        assert.equal(watch.widgetDeleteCount, 0);
        await watch.advanceTo(at('2026-11-16', '06:12'));
        storage.set('prayerTimeFormat', '12');
        watch.resumeWidget();
        await watch.elapse(300);
        assert.ok(watch.screen.includes('Sunrise 7:00 AM'));
        assert.ok(watch.scene.some(w => w.src === 'image/ic_sunrise_80px.png'));
        assert.equal(watch.widgetDeleteCount, 0);
        storage.delete('prayerMonth');
        watch.resumeWidget();
        await watch.elapse(300);
        assert.deepEqual(watch.screen, ['Tap to set up Prayer Times']);
        await watch.providePrayerTimes({});
        storage.set('appLanguage', 'farsi');
        watch.resumeWidget();
        await watch.elapse(300);
        await watch.tap(watch.screen[1]);
        assert.equal(watch.route, 'page/gt/home/index.page');
    });
}

test('scrolling past the shortcut card uses its existing content and skips storage reads', async () => {
    const reads = [];
    const storage = new class extends Map {
        get(key) { reads.push(key); return super.get(key); }
    }();
    const device = { now: at('2026-11-15', '10:00'), storage, alarms: new Map(), nextAlarmId: 1 };
    const watch = await createWatch({ device });
    await watch.providePrayerTimes({});
    await watch.openShortcutCard();
    const initial = watch.screen;
    await watch.elapse(60_000);
    reads.length = 0;
    watch.resumeWidget();
    assert.deepEqual(watch.screen, initial);
    assert.deepEqual(reads, []);
    await watch.elapse(100);
    watch.pauseWidget();
    await watch.elapse(500);
    assert.deepEqual(reads, []);
    watch.resumeWidget();
    await watch.elapse(300);
    assert.ok(watch.screen.includes('in 1h 59m'));
    assert.equal(reads.filter(key => key === 'prayerMonth').length, 1);
});
