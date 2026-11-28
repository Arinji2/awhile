import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { SPRING_PRESS } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedProps<T>) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );
  const position = useSharedValue(index);

  useEffect(() => {
    position.value = reduced ? index : withSpring(index, SPRING_PRESS);
  }, [index, reduced, position]);

  // The container has p-1 (4 px on each side); the pill lives inside that inset.
  const segmentWidth = Math.max(0, (width - 8) / options.length);
  const pillStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: position.value * segmentWidth }],
  }));

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={onLayout}
      style={{ backgroundColor: t.surfaceContainer, borderColor: t.outlineVariant, borderWidth: 1 }}
      className="h-12 flex-row rounded-full p-1">
      {width > 0 ? (
        <Animated.View
          style={[
            pillStyle,
            {
              position: 'absolute',
              bottom: 4,
              left: 4,
              top: 4,
              borderRadius: 999,
              backgroundColor: t.accent,
            },
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            haptic
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className="h-10 flex-1 items-center justify-center rounded-full">
            <Text variant="label" color={selected ? t.onAccent : t.text}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
