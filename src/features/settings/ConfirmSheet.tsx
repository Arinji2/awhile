import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface ConfirmSheetProps {
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmSheet({
  message,
  confirmLabel,
  destructive = false,
  onClose,
  onConfirm,
}: ConfirmSheetProps) {
  const { t } = useTheme();
  return (
    <View className="gap-4 pb-2">
      <Text variant="body" color={t.textSecondary}>
        {message}
      </Text>
      <Button
        label={confirmLabel}
        variant={destructive ? 'danger' : 'primary'}
        onPress={onConfirm}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}
