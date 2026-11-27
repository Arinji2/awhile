import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export function useBackHandler(enabled: boolean, handler: () => boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', handler);
    return () => subscription.remove();
  }, [enabled, handler]);
}
