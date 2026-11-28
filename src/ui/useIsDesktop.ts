import { Platform, useWindowDimensions } from 'react-native';

/** Laptop/tablet web layout; narrow web windows keep the mobile design. */
export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 1024;
}
