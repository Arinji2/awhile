import { useTheme } from './ThemeProvider';

export { useReducedMotionPref } from './ThemeProvider';

export function useTokens() {
  return useTheme().t;
}
