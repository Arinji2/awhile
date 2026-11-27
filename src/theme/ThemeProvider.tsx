import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { ThemeChoice, ThemeName } from '@/core/types';
import { TOKENS, applyHighContrast, type Tokens } from './tokens';

interface ThemeContextValue {
  t: Tokens;
  themeName: ThemeName;
  reduceMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  choice: ThemeChoice;
  highContrast?: boolean;
  reduceMotion?: boolean;
  children: ReactNode;
}

export function ThemeProvider({
  choice,
  highContrast = false,
  reduceMotion = false,
  children,
}: ThemeProviderProps) {
  const scheme = useColorScheme();
  const themeName: ThemeName =
    choice === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : choice;
  const t = useMemo(() => {
    const base = TOKENS[themeName];
    return highContrast ? applyHighContrast(base) : base;
  }, [themeName, highContrast]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(t.background).catch(() => undefined);
  }, [t.background]);

  const value = useMemo(() => ({ t, themeName, reduceMotion }), [t, themeName, reduceMotion]);

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}

export function useReducedMotionPref(): boolean {
  const systemReduced = useReducedMotion();
  const { reduceMotion } = useTheme();
  return reduceMotion || systemReduced;
}
