import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  formatValue?: (value: number) => string;
  decreaseLabel?: string;
  increaseLabel?: string;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  formatValue = String,
  decreaseLabel = 'Decrease',
  increaseLabel = 'Increase',
}: StepperProps) {
  const { t } = useTheme();
  const valueRef = useRef(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const steppedOnPressIn = useRef(false);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const stepBy = useCallback(
    (direction: 1 | -1) => {
      const next = clamp(valueRef.current + direction * step, min, max);
      if (next !== valueRef.current) {
        valueRef.current = next;
        onChange(next);
      }
    },
    [max, min, onChange, step]
  );

  const start = (direction: 1 | -1) => {
    clearTimers();
    stepBy(direction);
    steppedOnPressIn.current = true;
    timeoutRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => stepBy(direction), 60);
    }, 350);
  };

  const stop = () => {
    clearTimers();
  };

  const handlePress = (direction: 1 | -1) => {
    if (!steppedOnPressIn.current) stepBy(direction);
    steppedOnPressIn.current = false;
  };

  return (
    <View className="flex-row items-center justify-between gap-4">
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        onPressIn={() => start(-1)}
        onPressOut={stop}
        onPress={() => handlePress(-1)}
        style={{ backgroundColor: t.surfaceSubtle }}
        className="h-12 w-12 items-center justify-center rounded-full">
        <Icon name="minus" size={20} color={t.text} />
      </PressableScale>
      <Text
        variant="heading"
        numeric
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={{ width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {formatValue(value)}
      </Text>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={increaseLabel}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        onPressIn={() => start(1)}
        onPressOut={stop}
        onPress={() => handlePress(1)}
        style={{ backgroundColor: t.surfaceSubtle }}
        className="h-12 w-12 items-center justify-center rounded-full">
        <Icon name="plus" size={20} color={t.text} />
      </PressableScale>
    </View>
  );
}
