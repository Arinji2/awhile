import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { MAX_DURATION_MIN, MIN_DURATION_MIN, MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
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

  const applyDraft = (minutes: number) => {
    setDraft(String(clampMinutes(minutes)));
  };

  const handleBlur = () => {
    const next = Number.isFinite(parsed) ? clampMinutes(parsed) : value;
    setDraft(String(next));
  };

  const preview = valid ? formatDuration(parsed * MS.minute) : '—';

  return (
    <View className="gap-5 pb-2">
      <View className="items-center gap-2">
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
          placeholderTextColor={t.textSecondary}
          style={{
            backgroundColor: t.surfaceSubtle,
            color: t.text,
            fontSize: 56,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
            letterSpacing: -1,
            textAlign: 'center',
          }}
          className="h-24 w-full rounded-3xl px-4"
        />
        <Text variant="meta" color={t.textSecondary}>
          {preview}
        </Text>
        <Text variant="meta" color={t.textSecondary}>
          Between {MIN_DURATION_MIN} and {MAX_DURATION_MIN} minutes.
        </Text>
      </View>

      <View className="gap-2">
        <Text variant="micro" uppercase color={t.textSecondary}>
          Add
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
        <Text variant="micro" uppercase color={t.textSecondary}>
          Set to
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

      <View className="gap-3">
        <Button
          label="Set"
          disabled={!valid}
          onPress={() => {
            if (!valid) return;
            onSet(parsed);
          }}
        />
        <Button
          label="Set & Start"
          variant="secondary"
          disabled={!valid}
          onPress={() => {
            if (!valid) return;
            onSetStart(parsed);
          }}
        />
      </View>
    </View>
  );
}
