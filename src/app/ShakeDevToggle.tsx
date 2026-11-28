import { useCallback, useEffect } from 'react';
import {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { success } from '@/services/haptics';
import { useDevStore } from '@/store/devStore';

const SHAKE_DELTA = 14;
const SHAKE_COOLDOWN_MS = 900;

/** Shake the phone to toggle the developer inspector. */
export function ShakeDevToggle() {
  const lastShakeAt = useSharedValue(0);
  const { sensor, unregister } = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 50 });

  const toggle = useCallback(() => {
    useDevStore.getState().toggle();
    success();
  }, []);

  useEffect(() => () => unregister(), [unregister]);

  useAnimatedReaction(
    () => sensor.value,
    (current, previous) => {
      if (current === null || previous === null) return;
      const dx = current.x - previous.x;
      const dy = current.y - previous.y;
      const dz = current.z - previous.z;
      const delta = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const now = Date.now();
      if (delta > SHAKE_DELTA && now - lastShakeAt.value > SHAKE_COOLDOWN_MS) {
        lastShakeAt.value = now;
        scheduleOnRN(toggle);
      }
    },
    [sensor, toggle, lastShakeAt]
  );

  return null;
}
