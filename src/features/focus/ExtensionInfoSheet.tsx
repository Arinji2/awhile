import { View } from 'react-native';

import { useFlow } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

interface ExtensionInfoSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function ExtensionInfoSheet({ visible, onClose }: ExtensionInfoSheetProps) {
  const { t } = useTheme();
  const flow = useFlow();

  const openSettings = () => {
    onClose();
    if (flow.kind === 'idle') useUiStore.getState().setTab('settings');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Surprise Extension">
      <View className="gap-4 pb-2">
        <Text variant="body">
          When Surprise Extension is on, a little extra time may be quietly added to your planned
          block. You won&apos;t know the amount, and there&apos;s no alert at the planned end.
        </Text>
        <Text variant="body" color={t.textSecondary}>
          It always has a limit, and it never runs past a hard stop. Pause, finish, change the
          intensity, or switch it off whenever you like.
        </Text>
        <Text variant="body" color={t.textSecondary}>
          Awhile doesn&apos;t monitor your activity.
        </Text>
        <Button
          label="Open settings"
          variant="text"
          icon="chevron-right"
          onPress={openSettings}
          accessibilityLabel="Open extension settings"
        />
      </View>
    </Sheet>
  );
}
