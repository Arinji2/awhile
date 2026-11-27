import { SafeAreaProvider } from 'react-native-safe-area-context';

import { usePrefs } from '@/store/selectors';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { AppGate } from './AppGate';

export function Root() {
  const prefs = usePrefs();
  return (
    <SafeAreaProvider>
      <ThemeProvider
        choice={prefs.theme}
        highContrast={prefs.highContrast}
        reduceMotion={prefs.reduceMotion}>
        <AppGate />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
