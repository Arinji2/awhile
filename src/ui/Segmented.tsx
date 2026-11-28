import { View } from 'react-native';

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

  return (
    <View
      style={{
        backgroundColor: t.surfaceContainer,
        borderColor: t.outlineVariant,
        borderWidth: 1,
      }}
      className="h-12 flex-row rounded-full p-1">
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
            style={{
              backgroundColor: selected ? t.primaryFill : 'transparent',
              borderColor: selected ? t.inversePrimary : 'transparent',
              borderBottomWidth: selected ? 2 : 0,
            }}
            className="h-10 flex-1 items-center justify-center rounded-full">
            <Text variant="meta" color={selected ? t.onAccent : t.text}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
