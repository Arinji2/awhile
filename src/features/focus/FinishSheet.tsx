import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface FinishSheetProps {
  onClose: () => void;
  onConfirm: () => void;
}

/** Small centred confirmation content, rendered by the root sheet host. */
export function FinishSheet({ onClose, onConfirm }: FinishSheetProps) {
  const { t } = useTheme();
  return (
    <View className="gap-4 pb-2">
      <Text variant="body" color={t.textSecondary}>
        The time you&apos;ve tracked will be kept. There&apos;s no need to finish early.
      </Text>
      <Button label="End block" variant="danger" onPress={onConfirm} />
      <Button label="Keep going" variant="secondary" onPress={onClose} />
    </View>
  );
}
