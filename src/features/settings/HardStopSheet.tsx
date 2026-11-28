import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { formatClockTime } from '@/core/time';
import type { HardStop } from '@/core/types';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';

const OPTIONS: readonly { value: HardStop['mode']; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'noExtend', label: 'Never extend past planned time' },
  { value: 'time', label: 'Stop at a set time' },
];

interface HardStopSheetProps {
  hardStop: HardStop;
  onApply: (hardStop: HardStop) => void;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const parseValue = (text: string, min: number, max: number, fallback: number): number => {
  const parsed = Number.parseInt(text, 10);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
};

export function HardStopSheet({ hardStop, onApply }: HardStopSheetProps) {
  const { t } = useTheme();
  const initial = hardStop.mode === 'time' ? hardStop.minutesOfDay : 18 * 60;
  const [mode, setMode] = useState<HardStop['mode']>(hardStop.mode);
  const [hourText, setHourText] = useState(String(Math.floor(initial / 60)));
  const [minuteText, setMinuteText] = useState(String(initial % 60));

  const commit = () => {
    const hours = parseValue(hourText, 0, 23, 18);
    const minutes = parseValue(minuteText, 0, 59, 0);
    setHourText(String(hours));
    setMinuteText(String(minutes));
    return hours * 60 + minutes;
  };

  const apply = () => {
    const minutesOfDay = commit();
    const next: HardStop = mode === 'time' ? { mode: 'time', minutesOfDay } : { mode };
    onApply(next);
  };

  const preview =
    mode === 'time'
      ? formatClockTime(parseValue(hourText, 0, 23, 18) * 60 + parseValue(minuteText, 0, 59, 0))
      : null;

  const inputStyle = {
    width: 72,
    height: 64,
    borderRadius: 16,
    backgroundColor: t.surface,
    color: t.text,
    fontSize: 30,
    fontWeight: '500' as const,
    fontVariant: ['tabular-nums' as const],
    textAlign: 'center' as const,
  };

  return (
    <View className="gap-4 pb-2">
      {OPTIONS.map((option) => {
        const selected = mode === option.value;
        return (
          <PressableScale
            key={option.value}
            haptic
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => setMode(option.value)}
            style={{
              backgroundColor: selected ? t.accentSoft : t.surfaceSubtle,
              borderColor: selected ? t.accent : t.border,
            }}
            className="min-h-14 flex-row items-center gap-3 rounded-2xl border px-4">
            <View className="flex-1">
              <Text variant="label">{option.label}</Text>
            </View>
            {selected ? <Icon name="check" size={18} color={t.accent} /> : null}
          </PressableScale>
        );
      })}

      {mode === 'time' ? (
        <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: t.surfaceSubtle }}>
          <Text variant="micro" uppercase color={t.textSecondary}>
            Stop at
          </Text>
          <View className="flex-row items-center justify-center gap-3">
            <TextInput
              value={hourText}
              onChangeText={setHourText}
              onBlur={commit}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel="Stop hour"
              style={inputStyle}
            />
            <Text variant="heading">:</Text>
            <TextInput
              value={minuteText}
              onChangeText={setMinuteText}
              onBlur={commit}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel="Stop minute"
              style={inputStyle}
            />
          </View>
          {preview ? (
            <Text variant="meta" color={t.textSecondary} className="text-center">
              {preview}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Button label="Apply" onPress={apply} />
    </View>
  );
}
