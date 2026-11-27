import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  destructive = false,
  onClose,
  onConfirm,
}: ConfirmSheetProps) {
  const { t } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View className="gap-4 pb-2">
        <Text variant="body" color={t.textSecondary}>
          {message}
        </Text>
        <Button
          label={confirmLabel}
          variant={destructive ? 'danger' : 'primary'}
          onPress={() => {
            onClose();
            onConfirm();
          }}
        />
        <Button label="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}
