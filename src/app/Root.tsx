import { useEffect } from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

function BootstrapPlaceholder() {
  const { t } = useTheme();
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  return (
    <View className="flex-1 items-center justify-center" style={{ backgroundColor: t.background }}>
      <Text variant="title">awhile</Text>
    </View>
  );
}

export function Root() {
  return (
    <SafeAreaProvider>
      <ThemeProvider choice="system">
        <BootstrapPlaceholder />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
