import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { SPRING_PRESS } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface ToggleRowProps {
  label: string;
  sublabel?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

export function ToggleRow({
  label,
  sublabel,
  value,
  onValueChange,
  disabled = false,
}: ToggleRowProps) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    const target = value ? 1 : 0;
    progress.value = reduced
      ? target
      : withSpring(target, { ...SPRING_PRESS, damping: 20, stiffness: 280 });
  }, [value, reduced, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [t.border, t.accent]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 20 }],
  }));

  return (
    <PressableScale
      haptic
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={sublabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      className="min-h-14 flex-row items-center justify-between gap-4 py-2">
      <View className="flex-1">
        <Text variant="label">{label}</Text>
        {sublabel ? (
          <Text variant="meta" className="mt-0.5">
            {sublabel}
          </Text>
        ) : null}
      </View>
      <Animated.View style={trackStyle} className="h-8 w-[52px] justify-center rounded-full px-1">
        <Animated.View
          style={[thumbStyle, { backgroundColor: t.surface }]}
          className="h-6 w-6 rounded-full"
        />
      </Animated.View>
    </PressableScale>
  );
}
