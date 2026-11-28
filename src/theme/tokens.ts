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
  accentSoft: string;
  onAccent: string;
  accentSecondary: string;
  success: string;
  danger: string;
  scrim: string;
}

export const TOKENS: Record<ThemeName, Tokens> = {
  light: {
    name: 'light',
    isDark: false,
    background: '#F7F8F5',
    surface: '#FFFFFF',
    surfaceSubtle: '#EEF1ED',
    text: '#17201B',
    // Darkened from #69756E so secondary text also clears 4.5:1 on surfaceSubtle.
    textSecondary: '#5B675F',
    border: '#DCE3DD',
    accent: '#477B63',
    accentSoft: '#E4EEE7',
    onAccent: '#FFFFFF',
    accentSecondary: '#477B63',
    success: '#477B63',
    danger: '#B84C48',
    scrim: 'rgba(23,32,27,.40)',
  },
  dark: {
    name: 'dark',
    isDark: true,
    background: '#090C0B',
    surface: '#141A17',
    surfaceSubtle: '#1D2521',
    text: '#F1F5F1',
    textSecondary: '#A3AFA7',
    border: '#2C3831',
    accent: '#9BC7A8',
    accentSoft: '#1E3327',
    onAccent: '#0A1410',
    accentSecondary: '#9BC7A8',
    success: '#9BC7A8',
    danger: '#F08B82',
    scrim: 'rgba(0,0,0,.62)',
  },
  colorful: {
    name: 'colorful',
    isDark: false,
    background: '#F4F1FA',
    surface: '#FFFFFF',
    surfaceSubtle: '#EBE5F5',
    text: '#28243A',
    // Darkened from #77718A so secondary text clears 4.5:1 on surfaceSubtle and background.
    textSecondary: '#6A647D',
    border: '#DCD5E9',
    accent: '#7767C9',
    accentSoft: '#EAE5F8',
    onAccent: '#FFFFFF',
    accentSecondary: '#E49A78',
    success: '#53866B',
    danger: '#B84C48',
    scrim: 'rgba(40,36,58,.40)',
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
  return {
    ...t,
    textSecondary: blend(t.textSecondary, t.text, 0.75),
    border: t.textSecondary,
  };
}
