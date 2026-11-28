import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { MAX_DURATION_MIN, MIN_DURATION_MIN, MS } from '@/core/constants';
import { formatDuration, formatMinutes } from '@/core/format';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Text } from '@/ui/Text';

interface CustomDurationSheetProps {
  value: number;
  onSet: (minutes: number) => void;
  onSetStart: (minutes: number) => void;
}

const QUICK_ADD = [5, 10, 15, 30] as const;
const QUICK_SET = [10, 20, 30, 50, 90, 120] as const;

const clampMinutes = (minutes: number): number =>
  Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, minutes));

export function CustomDurationSheet({ value, onSet, onSetStart }: CustomDurationSheetProps) {
  const { t } = useTheme();
  const [draft, setDraft] = useState(String(value));

  const parsed = Number.parseInt(draft, 10);
  const valid =
    /^\d+$/.test(draft) &&
    Number.isFinite(parsed) &&
    parsed >= MIN_DURATION_MIN &&
    parsed <= MAX_DURATION_MIN;

  const applyDraft = (minutes: number) => setDraft(String(clampMinutes(minutes)));

  const handleBlur = () => {
    const next = Number.isFinite(parsed) ? clampMinutes(parsed) : value;
    setDraft(String(next));
  };

  const preview = valid
    ? `${formatMinutes(parsed)} block`
    : formatDuration(parsed > 0 ? parsed * MS.minute : 0);

  return (
    <View className="gap-5 pb-2">
      <View
        className="items-center gap-1 rounded-3xl border p-5"
        style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onBlur={handleBlur}
          onSubmitEditing={handleBlur}
          keyboardType="number-pad"
          returnKeyType="done"
          autoFocus
          selectTextOnFocus
          maxLength={4}
          accessibilityLabel="Duration in minutes"
          placeholder="25"
          placeholderTextColor={t.outline}
          style={{
            color: t.accent,
            fontFamily: 'SplineSansMono-600',
            fontSize: 56,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            letterSpacing: -1.5,
            textAlign: 'center',
          }}
        />
        <Text variant="heading" color={t.textSecondary}>
          min
        </Text>
        <Text variant="mono" color={t.textSecondary}>
          {preview}
        </Text>
        <Text variant="micro" color={t.textSecondary}>
          Between {MIN_DURATION_MIN} and {MAX_DURATION_MIN} minutes.
        </Text>
      </View>

      <View className="gap-2">
        <Text variant="micro" uppercase color={t.accentSecondary}>
          Quick add
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {QUICK_ADD.map((minutes) => (
            <Chip
              key={`add-${minutes}`}
              label={`+${minutes}`}
              selected={false}
              onPress={() => applyDraft((Number.isFinite(parsed) ? parsed : 0) + minutes)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text variant="micro" uppercase color={t.accent}>
          Quick set
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {QUICK_SET.map((minutes) => (
            <Chip
              key={`set-${minutes}`}
              label={String(minutes)}
              selected={valid && parsed === minutes}
              onPress={() => applyDraft(minutes)}
            />
          ))}
        </View>
      </View>

      <View className="flex-row gap-3 pt-1">
        <View className="flex-1">
          <Button
            label="Set"
            variant="secondary"
            disabled={!valid}
            onPress={() => {
              if (!valid) return;
              onSet(parsed);
            }}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Set & Start"
            disabled={!valid}
            onPress={() => {
              if (!valid) return;
              onSetStart(parsed);
            }}
          />
        </View>
      </View>
    </View>
  );
}
