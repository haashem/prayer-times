import { VIBRATOR_SCENE_NOTIFICATION, VIBRATOR_SCENE_DURATION_LONG, VIBRATOR_SCENE_TIMER } from '@zos/sensor';

// Shared by the settings preview and the real prayer alert.
export function startPrayerVibration(vibrator, value, isFajr = false) {
    if (isFajr || value === 'continuous') {
        vibrator.start({ mode: VIBRATOR_SCENE_TIMER });
        return;
    }
    if (value === 'strong') {
        // Some Balance firmware maps DURATION_LONG to a short tap.
        const pulseType = vibrator.getType?.()?.CONTINUOUS;
        if (typeof pulseType === 'number') {
            vibrator.start([{ type: pulseType, duration: 350 }]);
        } else {
            vibrator.start({ mode: VIBRATOR_SCENE_DURATION_LONG });
        }
        return;
    }
    vibrator.start({ mode: VIBRATOR_SCENE_NOTIFICATION });
}
