import './global.css';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PhaseZeroScreen } from '@/app/PhaseZeroScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <PhaseZeroScreen />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
