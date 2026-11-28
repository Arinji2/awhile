import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';

interface FinishSheetProps {
  onClose: () => void;
  onConfirm: () => void;
}

/** Small centred confirmation content, rendered by the root sheet host. */
export function FinishSheet({ onClose, onConfirm }: FinishSheetProps) {
  const { t } = useTheme();
  return (
    <View className="gap-5 pb-2">
      <View className="items-center gap-2">
        <View
          className="h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: t.errorContainer }}>
          <Icon name="alert-circle" size={22} color={t.onErrorContainer} />
        </View>
        <Text variant="heading" className="text-center">
          End this block now?
        </Text>
        <Text variant="meta" color={t.textSecondary} className="text-center">
          The time you&apos;ve tracked will be kept. There&apos;s no need to finish early.
        </Text>
      </View>
      <View className="gap-2">
        <Button label="End block" variant="danger" style={{ height: 48 }} onPress={onConfirm} />
        <Button label="Keep going" variant="secondary" style={{ height: 48 }} onPress={onClose} />
      </View>
    </View>
  );
}
