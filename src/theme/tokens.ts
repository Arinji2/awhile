import type { ThemeName } from '@/core/types';

export interface Tokens {
  name: ThemeName;
  isDark: boolean;
  background: string;
  surface: string;
  surfaceSubtle: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  primaryFill: string;
  accentSoft: string;
  onAccent: string;
  accentSecondary: string;
  success: string;
  danger: string;
  scrim: string;
  surfaceLowest: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  surfaceHighest: string;
  surfaceVariant: string;
  outline: string;
  outlineVariant: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  brandPine: string;
  brandApricot: string;
}

export const TOKENS: Record<ThemeName, Tokens> = {
  light: {
    name: 'light',
    isDark: false,
    background: '#F8FAF6',
    surface: '#FFFFFF',
    surfaceSubtle: '#F2F4F1',
    text: '#191C1A',
    textSecondary: '#3F4944',
    border: '#BFC9C3',
    accent: '#00513D',
    primaryFill: '#00513D',
    accentSoft: '#DBE5DE',
    onAccent: '#FFFFFF',
    accentSecondary: '#A14005',
    success: '#00513D',
    danger: '#BA1A1A',
    scrim: 'rgba(0,0,0,.40)',
    surfaceLowest: '#FFFFFF',
    surfaceLow: '#F2F4F1',
    surfaceContainer: '#ECEFEB',
    surfaceHigh: '#E6E9E5',
    surfaceHighest: '#E0E3E0',
    surfaceVariant: '#DBE5DE',
    outline: '#6F7974',
    outlineVariant: '#BFC9C3',
    secondary: '#A14005',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#FD844A',
    onSecondaryContainer: '#6A2600',
    tertiary: '#703530',
    tertiaryContainer: '#8D4C46',
    onTertiaryContainer: '#FFCDC7',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    inverseSurface: '#2E312F',
    inverseOnSurface: '#EFF1EE',
    inversePrimary: '#90D4B9',
    brandPine: '#246A54',
    brandApricot: '#E8743B',
  },
  dark: {
    name: 'dark',
    isDark: true,
    background: '#0B0F0D',
    surface: '#111412',
    surfaceSubtle: '#1D201E',
    text: '#E0E3E0',
    textSecondary: '#BFC9C3',
    border: '#3F4944',
    accent: '#90D4B9',
    primaryFill: '#246A54',
    accentSoft: '#272B29',
    onAccent: '#A2E7CB',
    accentSecondary: '#FFB596',
    success: '#90D4B9',
    danger: '#FFB4AB',
    scrim: 'rgba(0,0,0,.62)',
    surfaceLowest: '#111412',
    surfaceLow: '#191C1A',
    surfaceContainer: '#1D201E',
    surfaceHigh: '#272B29',
    surfaceHighest: '#323633',
    surfaceVariant: '#3F4944',
    outline: '#89938D',
    outlineVariant: '#3F4944',
    secondary: '#FFB596',
    onSecondary: '#581E00',
    secondaryContainer: '#9B3B00',
    onSecondaryContainer: '#FFC4AB',
    tertiary: '#FFB4AC',
    tertiaryContainer: '#8D4C46',
    onTertiaryContainer: '#FFCDC7',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    inverseSurface: '#E0E3E0',
    inverseOnSurface: '#2E312F',
    inversePrimary: '#246A54',
    brandPine: '#90D4B9',
    brandApricot: '#FFB596',
  },
  colorful: {
    name: 'colorful',
    isDark: false,
    background: '#FFF8F4',
    surface: '#FFFCFA',
    surfaceSubtle: '#FCE4D8',
    text: '#191C1A',
    textSecondary: '#6A2600',
    border: '#F3C5AE',
    accent: '#A14005',
    primaryFill: '#A14005',
    accentSoft: '#FCE0CF',
    onAccent: '#FFFFFF',
    accentSecondary: '#00513D',
    success: '#00513D',
    danger: '#BA1A1A',
    scrim: 'rgba(40,36,58,.40)',
    surfaceLowest: '#FFFCFA',
    surfaceLow: '#FFF1E8',
    surfaceContainer: '#FCE4D8',
    surfaceHigh: '#F8D6C4',
    surfaceHighest: '#F3C5AE',
    surfaceVariant: '#FCE0CF',
    outline: '#8D4C46',
    outlineVariant: '#F3C5AE',
    secondary: '#00513D',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#A2E7CB',
    onSecondaryContainer: '#003829',
    tertiary: '#703530',
    tertiaryContainer: '#8D4C46',
    onTertiaryContainer: '#FFCDC7',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    inverseSurface: '#2E312F',
    inverseOnSurface: '#FFF8F4',
    inversePrimary: '#246A54',
    brandPine: '#00513D',
    brandApricot: '#E8743B',
  },
};

function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function blend(from: string, to: string, amount: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const mix = (x: number, y: number): string =>
    Math.round(x + (y - x) * amount)
      .toString(16)
      .padStart(2, '0');
  return `#${mix(a.r, b.r)}${mix(a.g, b.g)}${mix(a.b, b.b)}`;
}

export function applyHighContrast(t: Tokens): Tokens {
  const stronger = blend(t.textSecondary, t.text, 0.75);
  return {
    ...t,
    textSecondary: stronger,
    border: stronger,
    outline: stronger,
    outlineVariant: stronger,
  };
}
