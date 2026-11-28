import { Pressable, StyleSheet, View } from 'react-native';

import { useBackHandler } from '@/app/useBackHandler';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface FinishSheetProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Small centred confirmation, deliberately not a bottom sheet. */
export function FinishSheet({ visible, onClose, onConfirm }: FinishSheetProps) {
  const { t } = useTheme();
  useBackHandler(visible, () => {
    onClose();
    return true;
  });

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} className="items-center justify-center px-6">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Keep going"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]}
      />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={{ backgroundColor: t.surface }}
        className="w-full max-w-sm gap-4 rounded-3xl p-5">
        <Text variant="heading">End this block now?</Text>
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
    </View>
  );
}
