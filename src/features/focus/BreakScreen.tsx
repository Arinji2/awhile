import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { formatClock } from '@/core/format';
import { endBreak } from '@/controller/focusController';
import { useActiveBreak } from '@/store/selectors';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerText } from '@/ui/TimerText';
import { useTicker } from './useTicker';

const BREAK_SIZE = 256;

export function BreakScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const active = useActiveBreak();
  const now = useTicker(active !== null);
  const scale = useSharedValue(0.96);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(withTiming(1, { duration: 3000 }), -1, true);
  }, [reduced, scale]);

  const breathing = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (active === null) return null;

  const timed = active.plannedMs !== null;
  const remaining = timed ? Math.max(0, active.startedAt + (active.plannedMs ?? 0) - now) : 0;
  const elapsed = Math.max(0, now - active.startedAt);
  const value = timed ? formatClock(Math.ceil(remaining / 1000)) : formatClock(elapsed);
  const label = timed ? 'Break' : 'Resting';

  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-8">
        <Animated.View
          accessibilityRole="timer"
          accessibilityLabel={`${label} ${value}`}
          style={[
            breathing,
            {
              width: BREAK_SIZE,
              height: BREAK_SIZE,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: BREAK_SIZE / 2,
              backgroundColor: t.accentSoft,
            },
          ]}>
          <TimerText value={value} size={BREAK_SIZE} color={t.text} />
        </Animated.View>
        <Text variant="meta">{label}</Text>
        <Text variant="meta" color={t.textSecondary}>
          Breaks don&apos;t count as focus time.
        </Text>
        <Button label="End break" onPress={() => void endBreak()} />
      </View>
    </Screen>
  );
}
