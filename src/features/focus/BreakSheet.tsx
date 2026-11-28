import { View } from 'react-native';

import { BREAK_PRESETS_MIN } from '@/core/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { Chip } from '@/ui/Chip';
import { Text } from '@/ui/Text';

interface BreakSheetProps {
  onSelect: (minutes: number | null) => void;
}

export function BreakSheet({ onSelect }: BreakSheetProps) {
  const { t } = useTheme();
  return (
    <View className="gap-4 pb-2">
      <Text variant="body" color={t.textSecondary}>
        Your break is separate from focus time.
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {BREAK_PRESETS_MIN.map((minutes) => (
          <Chip
            key={minutes}
            label={`${minutes} min`}
            selected={false}
            onPress={() => onSelect(minutes)}
          />
        ))}
        <Chip label="Untimed" selected={false} onPress={() => onSelect(null)} />
      </View>
    </View>
  );
}
