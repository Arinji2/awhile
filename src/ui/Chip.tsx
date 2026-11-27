import { useEffect } from 'react';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function Chip({ label, selected, onPress, disabled = false }: ChipProps) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.value = reduced
      ? selected
        ? 1
        : 0
      : withTiming(selected ? 1 : 0, { duration: DUR.fast });
  }, [selected, reduced, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [t.surfaceSubtle, t.accent]),
    borderColor: interpolateColor(progress.value, [0, 1], [t.border, t.accent]),
  }));

  const checkStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.6 + progress.value * 0.4 }],
  }));

  return (
    <Animated.View style={[animatedStyle, { borderWidth: 1 }]} className="rounded-full">
      <PressableScale
        haptic
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        className="h-12 flex-row items-center justify-center gap-1 rounded-full px-4">
        <Animated.View style={checkStyle}>
          <Icon name="check" size={15} color={t.onAccent} />
        </Animated.View>
        <Text variant="label" color={selected ? t.onAccent : t.text}>
          {label}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
