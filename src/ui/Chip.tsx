import { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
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

  const fillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [t.surfaceSubtle, t.accent]),
    borderColor: interpolateColor(progress.value, [0, 1], [t.border, t.accent]),
  }));

  const checkStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    width: progress.value * 15,
    marginRight: progress.value * 4,
    transform: [{ scale: 0.6 + progress.value * 0.4 }],
  }));

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[fillStyle as ViewStyle, { borderWidth: 1, borderRadius: 999 }]}
      className="h-12 flex-row items-center justify-center rounded-full px-4">
      <Animated.View style={[checkStyle, { overflow: 'hidden', alignItems: 'center' }]}>
        <Icon name="check" size={15} color={t.onAccent} />
      </Animated.View>
      <Text variant="label" color={selected ? t.onAccent : t.text}>
        {label}
      </Text>
    </PressableScale>
  );
}
