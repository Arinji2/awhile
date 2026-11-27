import { View } from 'react-native';

import { finishSession, startAnotherBlock } from '@/controller/focusController';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

export function ReadyScreen() {
  const { t } = useTheme();
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-8">
        <View className="items-center gap-2">
          <Text variant="heading" className="text-center">
            Ready when you are.
          </Text>
          <Text variant="meta" color={t.textSecondary}>
            Take your time.
          </Text>
        </View>
        <View className="w-full gap-3">
          <Button
            label="Start another block"
            variant="secondary"
            onPress={() => void startAnotherBlock()}
          />
          <Button label="Finish session" variant="secondary" onPress={() => void finishSession()} />
        </View>
      </View>
    </Screen>
  );
}
