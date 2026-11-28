import { useCallback, useEffect, useRef } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Linking, View } from 'react-native';

import { initLifecycle } from '@/controller/lifecycle';
import { SHAKE_DEV_MODE_ENABLED } from '@/dev/flags';
import { createDefaultSnapshot } from '@/store/defaults';
import { loadAll } from '@/store/persistence';
import { useHydrated, usePrefs } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { DevOverlay } from '@/ui/DevOverlay';
import { SheetHost } from '@/ui/SheetHost';
import { Shell } from './Shell';
import { ShakeDevToggle } from './ShakeDevToggle';
import { joinSharedRoom, syncSharedRoom } from '@/shared/controller';

export function AppGate() {
  const [fontsLoaded] = useFonts({
    ...Feather.font,
    Alatsi: require('../../assets/fonts/Alatsi-Regular.ttf'),
    'InstrumentSans-400': require('../../assets/fonts/InstrumentSans-Regular.ttf'),
    'InstrumentSans-500': require('../../assets/fonts/InstrumentSans-Medium.ttf'),
    'InstrumentSans-600': require('../../assets/fonts/InstrumentSans-SemiBold.ttf'),
    'InstrumentSans-700': require('../../assets/fonts/InstrumentSans-Bold.ttf'),
    'SplineSansMono-500': require('../../assets/fonts/SplineSansMono-Medium.ttf'),
    'SplineSansMono-600': require('../../assets/fonts/SplineSansMono-SemiBold.ttf'),
  });
  const hydrated = useHydrated();
  const onboarded = usePrefs().onboarded;
  const started = useRef(false);

  useEffect(() => {
    let active = true;
    void loadAll()
      .then((snapshot) => {
        if (!active) return;
        useAppStore.getState().hydrate(snapshot);
        useUiStore.getState().initDraft(snapshot.prefs.lastDurationMin);
      })
      .catch(() => {
        if (!active) return;
        useAppStore.getState().hydrate(createDefaultSnapshot());
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!fontsLoaded || !hydrated || started.current) return;
    started.current = true;
    initLifecycle();
  }, [fontsLoaded, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const joinUrl = (url: string | null) => {
      if (active && url) void joinSharedRoom(url, 'Shared focus').catch(() => undefined);
    };
    void Linking.getInitialURL().then(joinUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => joinUrl(url));
    return () => {
      active = false;
      subscription.remove();
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const interval = setInterval(() => {
      void syncSharedRoom('Shared focus').catch(() => undefined);
    }, 3000);
    return () => clearInterval(interval);
  }, [hydrated]);

  const handleLayout = useCallback(() => {
    if (fontsLoaded && hydrated) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated) return null;

  return (
    <View className="flex-1" onLayout={handleLayout}>
      {onboarded ? <Shell /> : <OnboardingScreen />}
      <SheetHost />
      {SHAKE_DEV_MODE_ENABLED ? <ShakeDevToggle /> : null}
      <DevOverlay />
    </View>
  );
}
