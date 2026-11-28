import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { MAX_DURATION_MIN, MIN_DURATION_MIN } from '@/core/constants';
import { formatMinutes } from '@/core/format';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Stepper } from '@/ui/Stepper';
import { Text } from '@/ui/Text';

interface CustomDurationSheetProps {
  visible: boolean;
  value: number;
  onClose: () => void;
  onSet: (minutes: number) => void;
}

export function CustomDurationSheet({ visible, value, onClose, onSet }: CustomDurationSheetProps) {
  const { t } = useTheme();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!visible) return undefined;
    const frame = requestAnimationFrame(() => setDraft(value));
    return () => cancelAnimationFrame(frame);
  }, [visible, value]);

  const clampValue = (minutes: number) =>
    Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, minutes));

  return (
    <Sheet visible={visible} onClose={onClose} title="Custom duration">
      <View className="gap-6 pb-2">
        <View className="items-center gap-1">
          <Text variant="timer" numeric color={t.accent} adjustsFontSizeToFit>
            {formatMinutes(draft)}
          </Text>
          <Text variant="meta">
            Choose a length between {MIN_DURATION_MIN} and {MAX_DURATION_MIN} minutes.
          </Text>
        </View>
        <Stepper
          value={draft}
          onChange={setDraft}
          min={MIN_DURATION_MIN}
          max={MAX_DURATION_MIN}
          formatValue={formatMinutes}
          decreaseLabel="Decrease duration"
          increaseLabel="Increase duration"
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label="−5 min"
              variant="secondary"
              onPress={() => setDraft((current) => clampValue(current - 5))}
            />
          </View>
          <View className="flex-1">
            <Button
              label="+5 min"
              variant="secondary"
              onPress={() => setDraft((current) => clampValue(current + 5))}
            />
          </View>
        </View>
        <Button label="Set" onPress={() => onSet(draft)} />
      </View>
    </Sheet>
  );
}
