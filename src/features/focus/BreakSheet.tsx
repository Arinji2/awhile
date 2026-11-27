import { View } from 'react-native';

import { BREAK_PRESETS_MIN } from '@/core/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { Chip } from '@/ui/Chip';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

interface BreakSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (minutes: number | null) => void;
}

export function BreakSheet({ visible, onClose, onSelect }: BreakSheetProps) {
  const { t } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Take a break">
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
              onPress={() => {
                onClose();
                onSelect(minutes);
              }}
            />
          ))}
          <Chip
            label="Untimed"
            selected={false}
            onPress={() => {
              onClose();
              onSelect(null);
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}
