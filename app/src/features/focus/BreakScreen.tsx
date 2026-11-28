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
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerText } from '@/ui/TimerText';
import { useTicker } from './useTicker';

const BREAK_SIZE = 240;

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
  const value = timed ? formatClock(remaining) : formatClock(elapsed);
  const label = timed ? 'Break' : 'Resting';

  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-6 pb-10 pt-10">
        <View
          className="h-8 flex-row items-center gap-2 rounded-full border px-4"
          style={{ backgroundColor: t.surfaceContainer, borderColor: t.outlineVariant }}>
          <Icon name="sun" size={16} color={t.accent} />
          <Text variant="micro" color={t.textSecondary}>
            RESTING
          </Text>
        </View>

        <Animated.View
          accessibilityRole="timer"
          accessibilityLabel={`${label} ${value}`}
          style={[
            breathing,
            {
              width: BREAK_SIZE,
              height: BREAK_SIZE,
              borderRadius: BREAK_SIZE / 2,
              backgroundColor: t.surfaceVariant,
              borderColor: t.isDark ? 'rgba(144, 212, 185, 0.30)' : 'rgba(0, 81, 61, 0.28)',
              borderWidth: 2,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            },
          ]}>
          <Text variant="micro" color={t.accent} uppercase>
            {label}
          </Text>
          <TimerText value={value} size={BREAK_SIZE} />
        </Animated.View>

        <Text variant="meta" color={t.textSecondary} className="text-center">
          Breaks don&apos;t count as focus time.
        </Text>
        <Button label="End break" variant="secondary" onPress={() => void endBreak()} />
      </View>
    </Screen>
  );
}
