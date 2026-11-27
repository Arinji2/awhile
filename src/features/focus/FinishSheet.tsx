import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

interface FinishSheetProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function FinishSheet({ visible, onClose, onConfirm }: FinishSheetProps) {
  const { t } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="End this block now?">
      <View className="gap-4 pb-2">
        <Text variant="body" color={t.textSecondary}>
          The time you&apos;ve tracked will be kept. There&apos;s no need to finish early.
        </Text>
        <Button
          label="End block"
          variant="danger"
          onPress={() => {
            onClose();
            onConfirm();
          }}
        />
        <Button label="Keep going" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}
